/**
 * Challenge history & badge ledger — the persistent player record.
 *
 * Phase 5 prep (owner-approved 2026-12-04): every finished Gym Challenge
 * is recorded as a run, and each victory adds one badge to the ledger —
 * badges STACK per gym. Beat Brock 55 times and the case reads
 * Boulderbadge ×55, noted on the badge case and in the run history.
 *
 * The backing store sits behind one small interface so Phase 5 can swap
 * localStorage for Firebase (Auth for identity, Firestore `users/{uid}`
 * plus a `runs` subcollection) without views or controllers noticing:
 *
 *   listRuns()      → Run[] newest-first, capped at HISTORY_CAP
 *   badgeCounts()   → { [gymId]: count }
 *   badgeCountFor(gymId) → number
 *   recordRun(run)  → appends a run; ledger[gymId]++ when badgeAwarded
 *   resetHistory()  → wipe the device record (tests / opt-out)
 *
 * Run shape:
 *   { id, gymId, outcome: 'won'|'lost', badgeAwarded: boolean,
 *     team: [speciesId], startedAt: string|null, endedAt: string }
 *
 * Until Firebase config lands in an uncommitted `.env` (see
 * `.env.example`), everything lives on-device in localStorage. With
 * config present and a signed-in account, the Firestore record
 * (`users/{uid}` + `users/{uid}/runs`) becomes authoritative: device
 * runs migrate up on first sign-in (deduped by run id), the device
 * ledger folds into the cloud ledger once, and later runs write
 * through to Firestore with an optimistic local cache.
 */

import { firebaseEnabled, getFirebase } from './firebase.js';
import { getSession, onSessionChange } from './session.js';

const RUNS_KEY = 'pbl.history.runs.v1';
const BADGES_KEY = 'pbl.history.badges.v1';

/** Newest runs kept on-device; older ones roll off. */
export const HISTORY_CAP = 50;

function readRuns() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RUNS_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readBadges() {
  try {
    const parsed = JSON.parse(localStorage.getItem(BADGES_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/* ---------- Cloud scope (Phase 5) ---------- */

/** @type {{ uid: string, runs: Array<object>, ledger: Record<string, number> } | null} */
let cloud = null;
let syncing = null;

/** True while a signed-in account's Firestore record is authoritative. */
export function isCloudScoped() {
  return cloud !== null;
}

/** Resolves once any in-flight sign-in sync settles (views/tests). */
export function whenSynced() {
  return syncing ?? Promise.resolve();
}

onSessionChange((session) => {
  const uid = session?.uid ?? null;
  if (uid && firebaseEnabled()) {
    syncing = syncFromCloud(uid).catch(() => {
      // Offline or misconfigured: stay on the device store, never crash.
      cloud = null;
    });
  } else {
    cloud = null;
  }
});

async function syncFromCloud(uid) {
  const { db } = await getFirebase();
  const fs = await import('firebase/firestore');
  const userRef = fs.doc(db, 'users', uid);
  const [userSnap, runsSnap] = await Promise.all([
    fs.getDoc(userRef),
    fs.getDocs(fs.collection(db, 'users', uid, 'runs')),
  ]);
  let ledger = userSnap.exists() ? { ...(userSnap.data().badges ?? {}) } : {};
  const cloudRuns = [];
  runsSnap.forEach((d) => cloudRuns.push({ id: d.id, ...d.data() }));

  // One-time migration: fold the device record into the account.
  const localRuns = readRuns();
  const localLedger = readBadges();
  const batch = fs.writeBatch(db);
  if (localRuns.length > 0 || Object.keys(localLedger).length > 0) {
    const known = new Set(cloudRuns.map((r) => r.id));
    for (const run of localRuns) {
      if (!known.has(run.id)) batch.set(fs.doc(db, 'users', uid, 'runs', run.id), run);
    }
    for (const [gymId, n] of Object.entries(localLedger)) {
      ledger[gymId] = (ledger[gymId] ?? 0) + n;
    }
    localStorage.removeItem(BADGES_KEY); // device ledger retired into the account
  }

  // Assignment req 3: keep a record of the authenticated user — the doc id
  // is the user id, plus email and login dates. Never passwords.
  const profile = {
    email: getSession()?.email ?? null,
    lastLoginAt: fs.serverTimestamp(),
  };
  if (!userSnap.exists()) profile.firstLoginAt = fs.serverTimestamp();
  if (Object.keys(ledger).length > 0) {
    profile.badges = ledger;
    profile.updatedAt = fs.serverTimestamp();
  }
  batch.set(userRef, profile, { merge: true });
  await batch.commit();

  const byId = new Map(cloudRuns.map((r) => [r.id, r]));
  for (const run of localRuns) if (!byId.has(run.id)) byId.set(run.id, run);
  const runs = [...byId.values()]
    .sort((a, b) => (b.endedAt ?? '').localeCompare(a.endedAt ?? ''))
    .slice(0, HISTORY_CAP);
  cloud = { uid, runs, ledger };
  return cloud;
}

async function persistRunToCloud(entry) {
  const { db } = await getFirebase();
  const fs = await import('firebase/firestore');
  const batch = fs.writeBatch(db);
  batch.set(fs.doc(db, 'users', cloud.uid, 'runs', entry.id), entry);
  if (entry.badgeAwarded) {
    batch.set(
      fs.doc(db, 'users', cloud.uid),
      { badges: { [entry.gymId]: fs.increment(1) }, updatedAt: fs.serverTimestamp() },
      { merge: true },
    );
  }
  await batch.commit();
}

/** @returns {Array<object>} newest-first */
export function listRuns() {
  return cloud ? cloud.runs : readRuns();
}

/** @returns {Record<string, number>} gymId → badge count */
export function badgeCounts() {
  return cloud ? cloud.ledger : readBadges();
}

/** @param {string} gymId */
export function badgeCountFor(gymId) {
  return (cloud ? cloud.ledger : readBadges())[gymId] ?? 0;
}

let idCounter = 0;

/**
 * Append a run; a badged run also increments the gym's ledger.
 * @param {object} run
 * @returns {object} the stored run
 */
export function recordRun(run) {
  const entry = {
    id: run.id ?? `run-${Date.now()}-${idCounter++}`,
    gymId: run.gymId,
    outcome: run.outcome === 'won' ? 'won' : 'lost',
    badgeAwarded: Boolean(run.badgeAwarded),
    team: Array.isArray(run.team) ? run.team : [],
    startedAt: run.startedAt ?? null,
    endedAt: run.endedAt ?? new Date().toISOString(),
  };

  const runs = readRuns();
  runs.unshift(entry);
  if (runs.length > HISTORY_CAP) runs.length = HISTORY_CAP;
  localStorage.setItem(RUNS_KEY, JSON.stringify(runs));

  if (entry.badgeAwarded && !cloud) {
    const badges = readBadges();
    badges[entry.gymId] = (badges[entry.gymId] ?? 0) + 1;
    localStorage.setItem(BADGES_KEY, JSON.stringify(badges));
  }

  // Cloud write-through with an optimistic cache update (fire-and-forget;
  // a failed persist leaves the device copy as the fallback record).
  if (cloud) {
    cloud.runs = [entry, ...cloud.runs.filter((r) => r.id !== entry.id)].slice(0, HISTORY_CAP);
    if (entry.badgeAwarded) {
      cloud.ledger[entry.gymId] = (cloud.ledger[entry.gymId] ?? 0) + 1;
    }
    persistRunToCloud(entry).catch(() => {});
  }
  return entry;
}

/**
 * Domain helper: record a finished challenge (called by the battle
 * controller the moment the challenge resolves, exactly once).
 * @param {object} challenge - the persistent challenge store object
 */
export function recordChallengeResult(challenge) {
  const won = challenge.phase === 'won';
  return recordRun({
    gymId: challenge.gymId,
    outcome: won ? 'won' : 'lost',
    badgeAwarded: won,
    team: (challenge.team ?? []).map((mon) => mon.speciesId),
    startedAt: challenge.startedAt ?? null,
    endedAt: new Date().toISOString(),
  });
}

/** Wipe the device record (used by tests and any future opt-out). */
export function resetHistory() {
  localStorage.removeItem(RUNS_KEY);
  localStorage.removeItem(BADGES_KEY);
}
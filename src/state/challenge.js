/**
 * Gym Challenge state (Phase 4, spec §2.1–§2.5).
 *
 * The persistent state of ONE Gym Challenge: the player's three Pokémon
 * (with live HP/PP/status/faint state), the recovery-item inventory, the
 * current position on the fixed trainer route, and the challenge phase.
 *
 * Persistence rules (spec §2.4):
 * - Current HP, remaining PP, status conditions and fainted state PERSIST
 *   between encounters. Fainted Pokémon stay unavailable all challenge.
 * - Temporary battle effects (stat stages, confusion, flinch) reset when an
 *   encounter begins.
 * - No automatic recovery between encounters — only items heal.
 * - A new challenge starts fresh (nothing carries over).
 *
 * In-memory only (lost on refresh, like the mock session by design).
 * Phase 5 may add Firebase-backed records; the store interface stays.
 */

import { createCombatant } from '../engine/battle.js';
import { applyItem } from '../engine/items.js';

/** Registered gym configs (data-driven, spec §2.1). Add future gyms here. */
const GYMS = new Map();

/**
 * Register a gym config object (the shape validated by tests/gym.test.js).
 * @param {object} gymConfig - e.g. the parsed pewter-gym.json
 */
export function registerGym(gymConfig) {
  GYMS.set(gymConfig.gym.id, gymConfig);
}

/** @returns {object|null} */
export function getGymConfig(gymId) {
  return GYMS.get(gymId) ?? null;
}

const listeners = new Set();

let current = null;
/* current === null  → no active challenge
 * current = {
 *   gymId, phase: 'battling' | 'won' | 'lost',
 *   team: combatant[]        (exactly 3, built by createCombatant)
 *   inventory: { slug: qty } (fixed allotment from the gym config)
 *   encounterIndex: number   (0-based into gym.encounters)
 *   results: { index, kind, won }[]
 *   opponents: combatant[]   (current encounter's opponent team, built fresh)
 * }
 */

function emit() {
  for (const fn of listeners) fn(current);
}

/** @returns the live challenge state or null */
export function getChallenge() {
  return current;
}

/**
 * Begin a new challenge: validate the team selection against the gym's
 * curated pool, build the three combatants (preconfigured levels/movesets,
 * spec §2.2), and initialize the fixed item allotment.
 *
 * @param {string} gymId
 * @param {number[]} speciesIds - exactly 3 distinct pool species
 * @throws on unknown gym, wrong count, duplicates, or species outside the pool
 */
export function startChallenge(gymId, speciesIds) {
  const gym = getGymConfig(gymId);
  if (!gym) throw new Error(`Unknown gym: ${gymId}`);
  if (!Array.isArray(speciesIds) || speciesIds.length !== 3) {
    throw new Error('A Gym Challenge team is exactly three Pokémon');
  }
  if (new Set(speciesIds).size !== 3) {
    throw new Error('Duplicate species in team selection');
  }
  const poolById = new Map(gym.playerPool.map((p) => [p.speciesId, p]));
  const team = speciesIds.map((id) => {
    const entry = poolById.get(id);
    if (!entry) {
      throw new Error(`Species ${id} is not in this gym's selection pool (spec §3.1: only validated, battle-ready Pokémon are selectable)`);
    }
    return createCombatant({ ...entry, side: 'player' });
  });

  const inventory = {};
  for (const allot of gym.itemAllotment) {
    inventory[allot.item] = (inventory[allot.item] ?? 0) + allot.quantity;
  }

  current = {
    gymId,
    phase: 'battling',
    team,
    inventory,
    encounterIndex: 0,
    results: [],
    opponents: [],
  };
  beginEncounter();
  emit();
  return current;
}

/** Abandon/clear the active challenge (Results screen → new challenge). */
export function resetChallenge() {
  current = null;
  emit();
}

/** @returns the encounter the challenge is currently on, or null when the challenge is over */
export function getCurrentEncounter() {
  if (!current || current.phase !== 'battling') return null;
  const gym = getGymConfig(current.gymId);
  return gym.encounters[current.encounterIndex] ?? null;
}

/** @returns the opponent team combatants for the current encounter */
export function getOpponents() {
  return current ? current.opponents : [];
}

/**
 * (Re)build the current encounter: fresh opponent combatants (opponents do
 * NOT persist between encounters — only the player's condition does, §2.4)
 * and reset temporary battle effects on the player's team.
 */
export function beginEncounter() {
  if (!current) throw new Error('No active challenge');
  const gym = getGymConfig(current.gymId);
  const encounter = gym.encounters[current.encounterIndex];
  if (!encounter) throw new Error('Challenge has no current encounter');

  current.opponents = encounter.team.map((mon) =>
    createCombatant({ ...mon, side: 'opponent' }),
  );

  // Temporary effects reset between encounters (spec §2.4). Statuses,
  // HP, PP and faints deliberately persist.
  for (const mon of current.team) {
    mon.statStages = { attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 };
    mon.confusionTurns = 0;
    mon.flinched = false;
  }
  return encounter;
}

/**
 * Record the outcome of the encounter that was just fought.
 * - Loss: if the whole team is fainted the challenge is 'lost'; otherwise
 *   (retreat is not a mechanic in this project) a lost battle with survivors
 *   still ends the challenge — spec §2.3 has no retry path, so any defeat
 *   ends it.
 * - Win: advance the route; clearing the Gym Leader wins the challenge.
 * @param {boolean} won
 */
export function recordEncounterResult(won) {
  if (!current) throw new Error('No active challenge');
  const gym = getGymConfig(current.gymId);
  const encounter = gym.encounters[current.encounterIndex];

  current.results.push({
    index: current.encounterIndex,
    kind: encounter.kind,
    trainer: encounter.trainer.name,
    won,
  });

  if (!won) {
    current.phase = 'lost';
    current.opponents = [];
    emit();
    return current;
  }

  const teamWiped = current.team.every((mon) => mon.fainted);
  if (teamWiped) {
    current.phase = 'lost';
    current.opponents = [];
    emit();
    return current;
  }

  if (current.encounterIndex === gym.encounters.length - 1) {
    current.phase = 'won';
    current.opponents = [];
    emit();
    return current;
  }

  current.encounterIndex += 1;
  beginEncounter();
  emit();
  return current;
}

/**
 * Reorder the party between encounters. Array order IS the deployment order:
 * the next battle seeds its lead from team[0] (first non-fainted Pokémon —
 * see the controller's startBattle). Validated loudly (spec §4.2).
 *
 * @param {number} from
 * @param {number} to
 * @throws when there is no active challenge or an index is out of range
 */
export function reorderTeam(from, to) {
  if (!current) throw new Error('No active challenge');
  const n = current.team.length;
  for (const idx of [from, to]) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= n) {
      throw new Error(`reorderTeam: index ${idx} out of range (team size ${n})`);
    }
  }
  if (from === to) return current;
  const [mon] = current.team.splice(from, 1);
  current.team.splice(to, 0, mon);
  emit();
  return current;
}

/**
 * Live bag map (slug → quantity). Pass this by reference into
 * `new Battle({ inventory })` so in-battle item use and the store share one
 * supply (§2.5: the allotment is fixed — no refills, no unlimited healing).
 */
export function getInventory() {
  return current ? current.inventory : null;
}

/**
 * Use an item on a party member OUTSIDE of battle (between encounters,
 * e.g. healing after a win). In-battle item use is handled by the engine
 * (Battle.useItem) against the same live inventory.
 *
 * @param {string} slug
 * @param {number} teamIndex - which party member to use it on
 * @param {number} [moveIndex] - required by PP-restoring items
 * @returns {{ applied: boolean, reason?: string } & object} the items-engine
 *   result; the item is consumed only when the use was applied
 * @throws when the item is not implemented (rejected, never approximated)
 */
export function useItemOutsideBattle(slug, teamIndex, moveIndex) {
  if (!current) throw new Error('No active challenge');
  const target = current.team[teamIndex];
  if (!target) throw new Error(`No party member at index ${teamIndex}`);
  if (!Object.hasOwn(current.inventory, slug)) {
    throw new Error(`Item "${slug}" is not in this challenge's allotment`);
  }
  if (current.inventory[slug] <= 0) return { applied: false, reason: 'out-of-stock' };

  const result = applyItem({ slug, target, moveIndex });
  if (result.applied) current.inventory[slug] -= 1;
  emit();
  return result;
}

/** @returns {number} remaining quantity of an item */
export function itemCount(slug) {
  return current ? (current.inventory[slug] ?? 0) : 0;
}

/** @param {(challenge: object|null) => void} fn */
export function onChallengeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
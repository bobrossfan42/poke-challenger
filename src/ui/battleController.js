/**
 * Battle controller (Phase 4.4) — the single bridge between the Gym
 * Challenge store, the battle engine, and the Battle Arena view.
 *
 * Responsibilities:
 * - Build a Battle from the current challenge state (live team combatants,
 *   freshly built opponents, the shared inventory bag).
 * - Translate every engine event into a mainline-style message via
 *   eventToMessage() and keep a capped battle log.
 * - Drive turns: the player acts fully manually; the opponent chooses moves
 *   with the deterministic rule-based AI (spec §4.3 — no generative AI in
 *   combat decisions).
 * - Enforce mainline post-faint flow: the opponent auto-sends its next
 *   Pokémon; the player must pick a replacement (or lose when the team is
 *   wiped).
 * - Record encounter outcomes into the challenge store and manage the
 *   between-encounters phase (items usable outside battle, then continue).
 *
 * No DOM in this module — unit tested headlessly (tests/controller.test.js).
 */

import {
  getChallenge,
  getCurrentEncounter,
  getOpponents,
  getInventory,
  recordEncounterResult,
  useItemOutsideBattle,
  reorderTeam as reorderChallengeTeam,
  onChallengeChange,
} from '../state/challenge.js';
import { Battle } from '../engine/battle.js';
import { chooseMove } from '../engine/ai.js';
import { eventToMessage } from './battleMessages.js';
import { eventToCue } from './battleAnimations.js';
import { recordChallengeResult } from '../state/history.js';

const MAX_LOG_LINES = 60;

/**
 * Identity guard for run recording: the challenge object whose result has
 * already landed in the history store. A resolved challenge is recorded
 * exactly once, no matter how many renders or finishBattle calls follow.
 */
let recordedChallenge = null;

/**
 * Create a controller for the active challenge.
 *
 * Phases:
 * - 'intro'          → trainer intro shown; call startBattle()
 * - 'fighting'       → a turn is awaiting the player's action
 * - 'mustSwitch'     → active player mon fainted; player picks a replacement
 * - 'intermission'   → encounter won; heal with items, then continueRoute()
 * - 'challengeOver'  → challenge won or lost; navigate to Results
 *
 * @param {object} [opts]
 * @param {number} [opts.seed] - RNG seed (tests inject fixed seeds)
 * @param {(state: object) => void} [opts.onChange] - notified after every
 *   state change (messages, phase, snapshot)
 */
export function createBattleController({ seed, onChange } = {}) {
  const challenge = getChallenge();
  if (!challenge) throw new Error('No active challenge — start one from Team Preparation');

  const listeners = new Set();
  if (onChange) listeners.add(onChange);

  const state = {
    phase: 'intro',
    messages: [],
    battle: null,
    winner: null, // last battle's winner: 'player' | 'opponent-side'
    // Presentation cues for the most recent action batch (fire-and-forget:
    // the view decorates with CSS animations; the engine never waits).
    pendingCues: [],
    // The encounter this controller's current battle belongs to. Pinned at
    // startBattle: the store's live encounter advances the MOMENT the
    // battle ends, but playback must keep showing THIS trainer's banner
    // until the KO presentation completes.
    battleEncounter: null,
  };

  function notify() {
    for (const fn of listeners) fn(getState());
  }

  function pushLines(lines) {
    for (const line of lines) {
      if (!line) continue;
      state.messages.push(line);
    }
    if (state.messages.length > MAX_LOG_LINES) {
      state.messages.splice(0, state.messages.length - MAX_LOG_LINES);
    }
  }

  /** Set while a turn resolves: each engine event captures a presentation
   * frame (messages + snapshot so far) for the view's step-by-step reveal. */
  let frameCapture = null;

  function onEvent(event) {
    const encounter = getCurrentEncounter();
    const trainerName = encounter?.trainer?.name;
    pushLines([eventToMessage(event, { trainerName })]);
    const cue = eventToCue(event);
    if (cue) state.pendingCues.push(cue);
    if (frameCapture) frameCapture(event);
  }

  /** Cues are consumed per action batch: clear before each new action.
   * `cueBatch` lets the view detect a fresh batch across re-renders. */
  function beginActionBatch() {
    state.pendingCues = [];
    state.timeline = null;
    state.cueBatch = (state.cueBatch ?? 0) + 1;
  }

  function getState() {
    const ch = getChallenge();
    const encounter = getCurrentEncounter();
    return {
      ...state,
      challenge: ch,
      encounter,
      battle: state.battle,
      timeline: state.timeline,
      snapshot: state.battle ? state.battle.snapshot() : null,
    };
  }

  /* -------------------- battle lifecycle -------------------- */

  function startBattle() {
    const ch = getChallenge();
    if (!ch) throw new Error('No active challenge');
    if (state.phase !== 'intro') throw new Error('Battle already in progress');

    const encounter = getCurrentEncounter();
    if (!encounter) throw new Error('No current encounter');

    // Pin the trainer whose battle this is: the store's encounter index
    // advances when the battle ends, and the banner must not flip to the
    // next trainer mid-KO-playback.
    state.battleEncounter = encounter;

    state.battle = new Battle({
      playerTeam: ch.team,
      opponentTeam: getOpponents(),
      inventory: getInventory(),
      seed: seed ?? Math.floor(Math.random() * 2 ** 31),
      onEvent,
    });

    // The Battle constructor seeds the lead from team[0] unconditionally,
    // but faints persist across encounters (spec §2.4): a fainted lead
    // must never deploy. Send out the first available Pokémon instead.
    if (state.battle.activePlayer.fainted) {
      const ok = state.battle.switchAfterFaint('player');
      if (!ok) {
        // Whole team fainted — the challenge should already be over; this
        // is a defensive guard, not a normal path.
        state.battle = null;
        throw new Error('No available Pokémon — the challenge cannot continue');
      }
    }

    state.phase = 'fighting';

    const t = encounter.trainer;
    beginActionBatch();
    pushLines([
      `${t.name}: "${encounter.intro}"`,
      `${t.name} sent out ${state.battle.activeOpponent.name}!`,
      `Go, ${state.battle.activePlayer.name}!`,
    ]);
    notify();
    return getState();
  }

  /* -------------------- turn actions -------------------- */

  /** Opponent AI choice: deterministic, rule-based (spec §4.3). */
  function opponentChoice() {
    const b = state.battle;
    const idx = chooseMove({
      user: b.activeOpponent,
      target: b.activePlayer,
      moves: b.activeOpponent.moves,
    });
    // -1 (all PP gone) → any index works; the engine forces Struggle.
    return { kind: 'move', index: Math.max(0, idx) };
  }

  function assertFighting() {
    if (state.phase !== 'fighting') {
      throw new Error(`Cannot act during phase "${state.phase}"`);
    }
  }

  function resolveTurn(playerChoice) {
    assertFighting();
    const b = state.battle;
    beginActionBatch();

    // Frame timeline: the engine resolves the whole turn in one call, but
    // the view reveals it exchange-by-exchange — frame 0 is the pre-turn
    // state, each later frame is the state right after one engine event.
    const frames = [
      { event: null, messages: [...state.messages], snapshot: b.snapshot() },
    ];
    frameCapture = (event) => {
      // A KO lands as two engine events (faint, then damage). Merge the
      // damage frame INTO the faint frame so the KO reads as ONE beat —
      // sprite fades, bar drains, both log lines land together — instead
      // of the fainted sprite popping back to life on a second render.
      const last = frames[frames.length - 1];
      if (
        last?.event?.type === 'faint' &&
        event.type === 'damage' &&
        last.event.side === event.side &&
        last.event.name === event.name
      ) {
        last.messages = [...state.messages];
        last.snapshot = b.snapshot();
        return;
      }
      frames.push({ event, messages: [...state.messages], snapshot: b.snapshot() });
    };
    try {
      b.takeTurn({ player: playerChoice, opponent: opponentChoice() });
      // Opponent auto-sends its next Pokémon after a faint (mainline
      // behavior) — captured as a frame too, but never when the battle
      // is already over.
      if (!b.over && b.activeOpponent.fainted) {
        b.switchAfterFaint('opponent');
      }
    } finally {
      frameCapture = null;
    }
    if (frames.length > 1) {
      state.timeline = { batch: state.cueBatch, frames };
    }

    if (b.over) {
      finishBattle();
      notify(); // BUGFIX: the view must re-render to the intermission/outcome screen
      return getState();
    }

    // Player must choose a replacement after a faint.
    if (b.activePlayer.fainted) {
      const survivors = b.playerTeam.filter((c) => !c.fainted);
      if (survivors.length === 0) {
        finishBattle(); // team wiped — engine already declared the winner
        notify();
        return getState();
      }
      state.phase = 'mustSwitch';
    }

    notify();
    return getState();
  }

  function chooseMoveAction(index) {
    return resolveTurn({ kind: 'move', index });
  }

  function chooseSwitchAction(index) {
    return resolveTurn({ kind: 'switch', index });
  }

  function useItemAction(slug, moveIndex) {
    return resolveTurn({ kind: 'item', slug, moveIndex });
  }

  /** Replacement after a faint (phase 'mustSwitch'). */
  function chooseForcedSwitch(index) {
    if (state.phase !== 'mustSwitch') {
      throw new Error('No forced switch is pending');
    }
    beginActionBatch();
    const ok = state.battle.switchAfterFaint('player', index);
    if (!ok) throw new Error('Invalid switch target');
    state.phase = 'fighting';
    notify();
    return getState();
  }

  /* -------------------- outcomes -------------------- */

  function finishBattle() {
    const b = state.battle;
    const playerWon = b.winner === 'player';
    state.winner = playerWon ? 'player' : 'opponent';
    pushLines([
      playerWon
        ? `You won the battle! (${b.turn} turns)`
        : `You lost the battle… (${b.turn} turns)`,
    ]);
    recordEncounterResult(playerWon);

    const ch = getChallenge();
    state.phase = ch.phase === 'battling' ? 'intermission' : 'challengeOver';

    // Phase 5 prep: a resolved challenge is recorded exactly once — the run
    // lands in the history store and, on a victory, the badge ledger grows
    // (badges stack per gym: Boulderbadge ×55 after 55 Brock wins).
    if (state.phase === 'challengeOver' && recordedChallenge !== ch) {
      recordedChallenge = ch;
      recordChallengeResult(ch);
    }

    if (state.phase === 'intermission') {
      const next = getCurrentEncounter();
      if (next) {
        pushLines([`Next up: ${next.trainer.name} — "${next.intro}"`]);
      }
    }
  }

  /** Between encounters: use an item on a party member (mainline bag rules). */
  function healBetweenEncounters(slug, teamIndex, moveIndex) {
    if (state.phase !== 'intermission') {
      throw new Error('Items between battles are only available in the intermission');
    }
    const result = useItemOutsideBattle(slug, teamIndex, moveIndex);
    notify();
    return result;
  }

  /**
   * Between encounters: set the deployment order for the next battle.
   * Party order is the deployment order — the first non-fainted Pokémon
   * leads (spec §2.4 faint persistence). Rejected outside the intermission
   * so a live battle's switch indices can never desync.
   */
  function reorderTeam(from, to) {
    if (state.phase !== 'intermission') {
      throw new Error('Party order can only be changed between battles');
    }
    reorderChallengeTeam(from, to);
    notify();
    return getState();
  }

  /** Advance to the next encounter (phase 'intermission' → 'intro'). */
  function continueRoute() {
    if (state.phase !== 'intermission') {
      throw new Error('Nothing to continue from');
    }
    state.battle = null;
    state.messages = [];
    state.phase = 'intro';
    notify();
    return getState();
  }

  return {
    getState,
    startBattle,
    chooseMoveAction,
    chooseSwitchAction,
    useItemAction,
    chooseForcedSwitch,
    healBetweenEncounters,
    reorderTeam,
    continueRoute,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
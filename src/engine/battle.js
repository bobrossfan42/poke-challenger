/**
 * Battle orchestration (spec §4.3): turn order, move resolution, status
 * processing, switching, fainting, PP consumption, victory/defeat.
 *
 * Pure JavaScript. No DOM, no Firebase, no network. All randomness is
 * injected. The UI (Phase 4) drives this via chooseMove()/requestSwitch();
 * automated tests drive full battles headlessly via simulateBattle().
 */

import { createRng } from './rng.js';
import { getMove } from './moveCatalog.js';
import { applyItem, isImplementedItem } from './items.js';
import { calculateDamage, recoilDamage, drainedHeal } from './damage.js';
import {
  applyStatus,
  checkStatusGate,
  checkConfusion,
  residualDamage,
  effectiveSpeed,
} from './statusEffects.js';
import { applyStageChange } from './statStages.js';
import { applySturdyCheck, resolveAbility } from './abilities.js';
import { chooseMove as aiChooseMove } from './ai.js';
import { calculateStats } from './stats.js';
import pokedex from '../data/pokedex/pokedex-151.json' with { type: 'json' };

/* ------------------------------------------------------------------ */
/* Combatant construction                                               */
/* ------------------------------------------------------------------ */

/**
 * Build a combatant from a Pokédex record.
 * Teams are preconfigured (spec §2.2): level, moves, ability given;
 * stats derive from base stats via the Gen III formula.
 *
 * @param {object} cfg
 * @param {number} cfg.speciesId - national dex number (1..151)
 * @param {number} cfg.level
 * @param {string[]} cfg.moves - up to 4 catalog move slugs
 * @param {string} [cfg.ability]
 * @param {string} [cfg.side] - 'player' | 'opponent' (label only)
 */
export function createCombatant(cfg) {
  const species = pokedex.find((p) => p.id === cfg.speciesId);
  if (!species) throw new Error(`Unknown species id: ${cfg.speciesId}`);

  const resolvedMoves = cfg.moves.map((slug) => {
    const move = getMove(slug);
    if (!move) {
      throw new Error(`Move "${slug}" is not implemented in the catalog (rejected, not approximated)`);
    }
    return { slug, pp: move.pp, maxPp: move.pp };
  });
  if (resolvedMoves.length > 4) throw new Error('A Pokémon may carry at most 4 moves');

  // Stats via Gen III formula: fixed IV 31 / EV 0 / neutral nature
  // (preconfigured teams — spec §2.2).
  const stats = calculateStats(species.baseStats, cfg.level);

  return {
    speciesId: cfg.speciesId,
    name: species.displayName,
    side: cfg.side ?? 'player',
    level: cfg.level,
    types: species.types,
    baseStats: species.baseStats,
    stats,
    maxHp: stats.hp,
    hp: stats.hp,
    ability: resolveAbility(cfg.ability ?? null),
    status: null,
    sleepTurns: 0,
    confusionTurns: 0,
    statStages: { attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 },
    moves: resolvedMoves,
    fainted: false,
  };
}

/* ------------------------------------------------------------------ */
/* Battle                                                               */
/* ------------------------------------------------------------------ */

export class Battle {
  /**
   * @param {object} opts
   * @param {object[]} opts.playerTeam - combatant configs (or built combatants)
   * @param {object[]} opts.opponentTeam
   * @param {number} [opts.seed=1] - RNG seed (tests use fixed seeds)
   * @param {(event: object) => void} [opts.onEvent] - event sink for UI/logs
   * @param {Record<string, number>} [opts.inventory] - live bag map (slug to
   *   count) shared with the challenge store; when omitted, item use is
   *   unlimited (headless simulation only)
   */
  constructor({ playerTeam, opponentTeam, seed = 1, onEvent, inventory }) {
    this.rng = createRng(seed);
    this.onEvent = onEvent ?? (() => {});
    this.inventory = inventory ?? null;
    this.turn = 0;
    this.winner = null;
    this.over = false;

    this.playerTeam = playerTeam.map((c) => (c instanceof Object && c.hp !== undefined ? c : createCombatant({ ...c, side: 'player' })));
    this.opponentTeam = opponentTeam.map((c) => (c.hp !== undefined ? c : createCombatant({ ...c, side: 'opponent' })));

    this.activePlayer = this.playerTeam[0];
    this.activeOpponent = this.opponentTeam[0];
  }

  emit(type, data = {}) {
    this.onEvent({ type, turn: this.turn, ...data });
  }

  /* -------------------- turn resolution -------------------- */

  /**
   * Resolve one turn. Both sides choose simultaneously; order is decided
   * by priority then speed (paralysis-adjusted), ties broken by RNG.
   *
   * @param {object} choices
   * @param {{ kind: 'move', index: number }
   *        | { kind: 'switch', index: number }
   *        | { kind: 'item', slug: string, moveIndex?: number }} choices.player
   *        (items only apply to the player side in single battles)
   * @param {same} choices.opponent
   */
  takeTurn(choices) {
    if (this.over) throw new Error('Battle is over');
    this.turn += 1;

    const actions = [
      { side: 'player', combatant: this.activePlayer, choice: choices.player },
      { side: 'opponent', combatant: this.activeOpponent, choice: choices.opponent },
    ];

    // Voluntary switches resolve first (Gen III: switching precedes moves).
    for (const a of actions) {
      if (a.choice?.kind === 'switch') this.performSwitch(a.side, a.choice.index);
    }

    // Recompute actors after possible switches.
    actions[0].combatant = this.activePlayer;
    actions[1].combatant = this.activeOpponent;

    // Order damaging/status actions.
    const ordered = this.orderActions(actions);

    for (const actor of ordered) {
      if (this.over) break;
      if (actor.combatant.fainted) continue;
      // A side that switched out this turn no longer acts with its old mon;
      // its action object now references the newly switched-in combatant,
      // but the switch consumed its action.
      if (actor.switchedThisTurn) continue;
      this.executeAction(actor);
      this.checkFaints();
    }

    if (!this.over) this.endOfTurn();
    this.checkVictory();
    return this.snapshot();
  }

  orderActions(actions) {
    const prio = (a) => {
      // Gen III: switching AND item use both act at +6 priority — before
      // every move (the highest move priority is +5; Pursuit's +7 only
      // punishes switches, never items). Ties (switch vs item) fall to
      // speed, then the RNG tiebreak, as in the mainline games.
      if (a.choice?.kind === 'switch' || a.choice?.kind === 'item') return 6;
      if (a.choice?.kind !== 'move') return 0;
      const move = getMove(a.combatant.moves[a.choice.index]?.slug);
      return move?.priority ?? 0;
    };

    return actions
      .map((a) => ({ ...a, _prio: prio(a), _speed: effectiveSpeed(a.combatant) }))
      .sort((x, y) => {
        if (y._prio !== x._prio) return y._prio - x._prio;
        if (y._speed !== x._speed) return y._speed - x._speed;
        return this.rng.next() - 0.5; // deterministic-per-seed tiebreak
      })
      .map((a) => {
        const orig = actions.find((o) => o.side === a.side);
        return { ...a, switchedThisTurn: orig.choice?.kind === 'switch' };
      });
  }

  executeAction(actor) {
    const { combatant, side, choice } = actor;
    if (choice?.kind === 'item') {
      this.useItem(actor);
      return;
    }
    if (choice?.kind !== 'move') return;

    // Flinch: a flinched Pokémon loses its next action (Gen III flinch —
    // flinch blocks the whole action, including using an item).
    if (combatant.flinched) {
      combatant.flinched = false;
      this.emit('cantMove', { side: combatant.side, name: combatant.name, reason: 'flinched' });
      return;
    }

    const slot = combatant.moves[choice.index];
    if (!slot) throw new Error(`Invalid move index ${choice.index}`);

    const move = getMove(slot.slug);

    // Struggle when every PP is gone.
    if (slot.pp <= 0 || combatant.moves.every((s) => s.pp <= 0)) {
      this.useStruggle(combatant);
      return;
    }

    // Status gate: sleep / paralysis / freeze.
    const gate = checkStatusGate(combatant, this.rng, move);
    if (gate.wokeUp) this.emit('statusCleared', { side: combatant.side, name: combatant.name });
    if (!gate.canMove) {
      this.emit('cantMove', { side: combatant.side, name: combatant.name, reason: gate.reason });
      return;
    }

    // Confusion: may hit self instead of the target.
    const conf = checkConfusion(combatant, this.rng, calculateDamage);
    if (conf.confused && conf.selfDamage !== undefined) {
      this.emit('confusedSelfHit', { side: combatant.side, name: combatant.name, damage: conf.selfDamage });
      this.dealDamage(combatant, conf.selfDamage, { source: 'confusion' });
      if (combatant.hp <= 0) this.handleFaint(combatant);
      return;
    }
    if (conf.confused) {
      this.emit('confused', { side: combatant.side, name: combatant.name });
      // Still acts, but confusion check already consumed its roll; proceed.
    }

    // PP consumption (Gen III: PP is spent on use).
    slot.pp -= 1;

    const target = actor.side === 'player' ? this.activeOpponent : this.activePlayer;
    this.emit('moveUsed', {
      side: combatant.side,
      name: combatant.name,
      move: move.slug,
      target: target.name,
    });

    this.executeMoveEffect(move, combatant, target);
  }

  /* -------------------- items (Phase 4.3) -------------------- */

  /**
   * Use a recovery item (player side only in single battles, per the
   * mainline rules documented in items.js). Using an item consumes the
   * action — the Pokémon does not attack. Status conditions do not block
   * items (they gate moves only); flinch does.
   */
  useItem(actor) {
    const { combatant, side, choice } = actor;

    if (side !== 'player') {
      // The v1 opponent AI never uses items; reject rather than approximate.
      throw new Error('Opponent item use is not implemented (v1 AI never uses items)');
    }
    if (!isImplementedItem(choice.slug)) {
      throw new Error(`Item "${choice.slug}" is not implemented (rejected, not approximated)`);
    }
    if (combatant.flinched) {
      combatant.flinched = false;
      this.emit('cantMove', { side, name: combatant.name, reason: 'flinched' });
      return;
    }
    if (this.inventory && (this.inventory[choice.slug] ?? 0) <= 0) {
      this.emit('itemFailed', { side, item: choice.slug, reason: 'out-of-stock' });
      return; // nothing consumed; the mainline UI cannot select empty items
    }

    const result = applyItem({
      slug: choice.slug,
      target: combatant, // single battles: items apply to the user's active
      moveIndex: choice.moveIndex,
    });

    if (!result.applied) {
      this.emit('itemFailed', { side, item: choice.slug, reason: result.reason });
      return; // invalid use (e.g. Ether without a move): not consumed
    }

    if (this.inventory) this.inventory[choice.slug] -= 1;

    this.emit('itemUsed', {
      side,
      item: choice.slug,
      name: combatant.name,
      ...result,
    });
    if (result.healed > 0) this.emit('heal', { side, name: combatant.name, amount: result.healed });
    if (result.curedStatus || result.curedConfusion) {
      this.emit('statusCleared', { side, name: combatant.name, item: choice.slug });
    }
    if (result.ppRestored > 0) this.emit('ppRestored', { side, name: combatant.name, amount: result.ppRestored });
  }

  executeMoveEffect(move, user, target) {
    const effect = move.effect ?? { kind: 'damaging' };

    // Accuracy check (no evasion-stage moves in catalog → plain roll).
    if (move.accuracy !== 'always' && typeof move.accuracy === 'number') {
      if (!this.rng.chance(move.accuracy, 100)) {
        this.emit('missed', { side: user.side, name: user.name, move: move.slug });
        return;
      }
    }

    switch (effect.kind) {
      case 'damaging':
      case 'confusion': {
        const forced = {};
        const result = calculateDamage({
          attacker: user,
          defender: target,
          move,
          rng: this.rng,
          forced: move.fixedDamage ? forced : undefined,
        });
        if (result.effectiveness === 0) {
          this.emit('noEffect', { side: user.side, move: move.slug, target: target.name });
          return;
        }
        if (result.crit) this.emit('critical', { side: user.side, move: move.slug });
        this.dealDamage(target, result.damage, { source: move.slug, attacker: user });
        this.emit('damage', {
          side: target.side,
          name: target.name,
          damage: result.damage,
          effectiveness: result.effectiveness,
        });

        // Drain / recoil.
        if (effect.drain && user.hp > 0) {
          const heal = drainedHeal(result.damage);
          user.hp = Math.min(user.maxHp, user.hp + heal);
          this.emit('heal', { side: user.side, name: user.name, amount: heal });
        }
        if (effect.recoil && user.hp > 0) {
          const recoil = recoilDamage(result.damage, effect.recoil);
          this.dealDamage(user, recoil, { source: 'recoil' });
          this.emit('recoil', { side: user.side, name: user.name, amount: recoil });
        }

        // Secondary: status / flinch / foe stat change.
        if (effect.chance && this.rng.chance(effect.chance, 100)) {
          if (effect.status) {
            const res = applyStatus(target, effect.status, this.rng);
            this.emit(res.applied ? 'statusApplied' : 'statusFailed', {
              side: target.side,
              name: target.name,
              status: effect.status,
              reason: res.reason,
            });
          }
          if (effect.flinch) {
            target.flinched = true; // consumed at the target's next action
            this.emit('flinch', { side: target.side, name: target.name });
          }
          if (effect.boosts) {
            // Secondary stat changes hit the foe by default (Bubble); a
            // 'self' target lands the boost on the USER (Metal Claw).
            const boostTarget = effect.target === 'self' ? user : target;
            for (const [stat, stages] of Object.entries(effect.boosts)) {
              const changed = applyStageChange(boostTarget, stat, stages);
              this.emit('statChange', {
                side: boostTarget.side,
                name: boostTarget.name,
                stat,
                stages: changed,
              });
            }
          }
        }

        // Confusion-applying moves (Confusion move): 10% confuse the foe.
        if (effect.kind === 'confusion' && effect.chance && this.rng.chance(effect.chance, 100)) {
          target.confusionTurns = this.rng.range(2, 6);
          this.emit('statusApplied', { side: target.side, name: target.name, status: 'confusion' });
        }
        break;
      }

      case 'status': {
        const res = applyStatus(target, effect.status, this.rng);
        this.emit(res.applied ? 'statusApplied' : 'statusFailed', {
          side: target.side,
          name: target.name,
          status: effect.status,
          reason: res.reason,
        });
        break;
      }

      case 'statChange': {
        const subject = effect.target === 'self' ? user : target;
        const changed = applyStageChange(subject, effect.stat, effect.stages);
        this.emit('statChange', {
          side: subject.side,
          name: subject.name,
          stat: effect.stat,
          stages: changed,
        });
        break;
      }

      default:
        throw new Error(`Unimplemented effect kind: ${effect.kind}`);
    }
  }

  useStruggle(combatant) {
    const struggle = getMove('struggle');
    const target = combatant.side === 'player' ? this.activeOpponent : this.activePlayer;
    this.emit('moveUsed', { side: combatant.side, name: combatant.name, move: 'struggle', target: target.name });
    const result = calculateDamage({ attacker: combatant, defender: target, move: struggle, rng: this.rng });
    this.dealDamage(target, result.damage, { source: 'struggle', attacker: combatant });
    const recoil = recoilDamage(result.damage, 0.25);
    this.dealDamage(combatant, recoil, { source: 'struggle-recoil' });
    this.emit('recoil', { side: combatant.side, name: combatant.name, amount: recoil });
  }

  /* -------------------- damage / faint -------------------- */

  dealDamage(combatant, amount, meta = {}) {
    if (applySturdyCheck(combatant, amount)) {
      this.emit('sturdy', { side: combatant.side, name: combatant.name });
      return;
    }
    combatant.hp = Math.max(0, combatant.hp - amount);
    if (combatant.hp === 0) this.handleFaint(combatant);
  }

  handleFaint(combatant) {
    if (combatant.fainted) return;
    combatant.fainted = true;
    combatant.status = null;
    combatant.confusionTurns = 0;
    this.emit('faint', { side: combatant.side, name: combatant.name });
  }

  checkFaints() {
    for (const c of [this.activePlayer, this.activeOpponent]) {
      if (c.hp <= 0 && !c.fainted) this.handleFaint(c);
    }
  }

  /* -------------------- switching -------------------- */

  performSwitch(side, index) {
    const team = side === 'player' ? this.playerTeam : this.opponentTeam;
    const target = team[index];
    if (!target) throw new Error(`Invalid switch index ${index}`);
    if (target.fainted) throw new Error('Cannot switch to a fainted Pokémon');

    const current = side === 'player' ? this.activePlayer : this.activeOpponent;
    if (current === target) return;

    // Stat stages and confusion are per-encounter temporaries: reset on switch.
    target.statStages = { attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 };
    target.confusionTurns = 0;

    if (side === 'player') this.activePlayer = target;
    else this.activeOpponent = target;

    this.emit('switch', { side, name: target.name });
  }

  /**
   * After a faint, the owning side must send the next Pokémon.
   * Player side: Phase 4 UI calls switchAfterFaint(); tests use first alive.
   */
  switchAfterFaint(side, index) {
    const team = side === 'player' ? this.playerTeam : this.opponentTeam;
    const idx = index ?? team.findIndex((c) => !c.fainted);
    if (idx === -1 || idx === undefined) return false;
    this.performSwitch(side, idx);
    return true;
  }

  /* -------------------- end of turn / victory -------------------- */

  endOfTurn() {
    for (const c of [this.activePlayer, this.activeOpponent]) {
      if (c.fainted) continue;
      const residual = residualDamage(c);
      if (residual.psn) {
        this.dealDamage(c, residual.psn, { source: 'poison' });
        this.emit('residual', { side: c.side, name: c.name, kind: 'psn', amount: residual.psn });
      }
      if (residual.brn) {
        this.dealDamage(c, residual.brn, { source: 'burn' });
        this.emit('residual', { side: c.side, name: c.name, kind: 'brn', amount: residual.brn });
      }
    }
  }

  checkVictory() {
    const playerAlive = this.playerTeam.some((c) => !c.fainted);
    const opponentAlive = this.opponentTeam.some((c) => !c.fainted);
    if (!playerAlive || !opponentAlive) {
      this.over = true;
      this.winner = playerAlive ? 'player' : 'opponent';
      this.emit('battleEnd', { winner: this.winner, turns: this.turn });
    }
  }

  /* -------------------- helpers for UI/tests -------------------- */

  snapshot() {
    const fmt = (c) => ({
      name: c.name,
      side: c.side,
      speciesId: c.speciesId,
      level: c.level,
      types: c.types,
      hp: c.hp,
      maxHp: c.maxHp,
      status: c.status,
      fainted: c.fainted,
      statStages: { ...c.statStages },
      moves: c.moves.map((m) => ({ ...m })),
    });
    return {
      turn: this.turn,
      winner: this.winner,
      over: this.over,
      player: fmt(this.activePlayer),
      opponent: fmt(this.activeOpponent),
      playerTeamAlive: this.playerTeam.filter((c) => !c.fainted).length,
      opponentTeamAlive: this.opponentTeam.filter((c) => !c.fainted).length,
      // Classic party indicators: name + faint state of every opponent
      // Pokémon (the view renders pokeball pips from this).
      opponentParty: this.opponentTeam.map((c) => ({
        name: c.name,
        fainted: c.fainted,
      })),
    };
  }

  /** Moves currently usable by the player's active Pokémon (for UI). */
  availableMoves() {
    return this.activePlayer.moves.map((slot, index) => {
      const move = getMove(slot.slug);
      return { index, slug: slot.slug, name: move.name, pp: slot.pp, maxPp: slot.maxPp, type: move.type };
    });
  }
}

/* ------------------------------------------------------------------ */
/* Headless simulation helper (tests, balancing)                        */
/* ------------------------------------------------------------------ */

/**
 * Run a complete battle headlessly with both sides AI-driven.
 * @param {object} opts - { playerTeam, opponentTeam, seed, maxTurns }
 */
export function simulateBattle({ playerTeam, opponentTeam, seed = 1, maxTurns = 200, onEvent }) {
  const battle = new Battle({ playerTeam, opponentTeam, seed, onEvent });
  const events = [];

  while (!battle.over && battle.turn < maxTurns) {
    const playerChoice = aiTurn(battle, 'player');
    const opponentChoice = aiTurn(battle, 'opponent');
    const snap = battle.takeTurn({ player: playerChoice, opponent: opponentChoice });
    events.push(snap);

    // Handle faints → forced switches.
    if (!battle.over) {
      if (battle.activePlayer.fainted) battle.switchAfterFaint('player');
      if (battle.activeOpponent.fainted) battle.switchAfterFaint('opponent');
    }
  }

  return {
    winner: battle.winner,
    turns: battle.turn,
    over: battle.over,
    events,
    final: battle.snapshot(),
  };
}

function aiTurn(battle, side) {
  const user = side === 'player' ? battle.activePlayer : battle.activeOpponent;
  const target = side === 'player' ? battle.activeOpponent : battle.activePlayer;
  const index = aiChooseMove({ user, target, moves: user.moves });
  return { kind: 'move', index: Math.max(0, index) };
}
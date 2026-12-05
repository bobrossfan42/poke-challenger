/**
 * Battle message feed (Phase 4.4).
 *
 * Pure translation of engine events into mainline-style battle messages.
 * No DOM — unit tested headlessly (tests/battleMessages.test.js). The
 * controller (src/ui/battleController.js) feeds engine onEvent output here
 * and appends the returned lines to the on-screen message box.
 */

import { getMove } from '../engine/moveCatalog.js';
import { ITEM_CATALOG } from '../engine/items.js';

const STATUS_LABELS = {
  psn: 'poisoned',
  brn: 'burned',
  par: 'paralyzed',
  slp: 'asleep',
  frz: 'frozen solid',
  confusion: 'confused',
};

const CANT_MOVE_MESSAGES = {
  flinched: (n) => `${n} flinched and couldn't move!`,
  asleep: (n) => `${n} is fast asleep!`,
  paralyzed: (n) => `${n} is paralyzed — it can't move!`,
  frozen: (n) => `${n} is frozen solid!`,
};

const STAT_LABELS = {
  attack: 'Attack',
  defense: 'Defense',
  specialAttack: 'Sp. Atk',
  specialDefense: 'Sp. Def',
  speed: 'Speed',
};

/** Display name for a move slug (falls back to the slug itself). */
export function moveName(slug) {
  return getMove(slug)?.name ?? slug;
}

/** Article helper: "an Ether", "a Potion". */
function article(noun) {
  return /^[aeiou]/i.test(noun) ? `an ${noun}` : `a ${noun}`;
}

/**
 * Translate one engine event into a battle-log line.
 * @param {object} event - engine event (type + payload)
 * @param {object} [ctx] - { trainerName } for opponent switch lines
 * @returns {string|null} null when the event has no message
 */
export function eventToMessage(event, ctx = {}) {
  switch (event.type) {
    case 'moveUsed':
      return `${event.name} used ${moveName(event.move)}!`;

    case 'damage': {
      // Every hit reports the post-calculation HP loss alongside the
      // effectiveness call.
      const took = `${event.name} took ${event.damage} HP.`;
      const eff = event.effectiveness;
      if (eff >= 2) return `It's super effective! ${took}`;
      if (eff > 0 && eff < 1) return `It's not very effective… ${took}`;
      return took;
    }

    case 'critical':
      return 'A critical hit!';

    case 'missed':
      return `${event.name}'s attack missed!`;

    case 'noEffect':
      return `It doesn't affect ${event.target}…`;

    case 'cantMove': {
      const make = CANT_MOVE_MESSAGES[event.reason];
      return make ? make(event.name) : `${event.name} can't move!`;
    }

    case 'statusApplied': {
      const label = STATUS_LABELS[event.status];
      return label ? `${event.name} is ${label}!` : null;
    }

    case 'statusFailed':
      return 'But it failed!';

    case 'statusCleared':
      if (event.item) {
        const itemName = ITEM_CATALOG[event.item]?.name ?? event.item;
        return `${event.name} was cured by ${article(itemName)}!`;
      }
      return `${event.name} woke up!`;

    case 'confusedSelfHit':
      return `${event.name} is confused — it hurt itself!`;

    case 'confused':
      return null; // silence: the confusion check already resolved

    case 'itemUsed': {
      const itemName = ITEM_CATALOG[event.item]?.name ?? event.item;
      return `You used ${article(itemName)}!`;
    }

    case 'itemFailed':
      if (event.reason === 'out-of-stock') {
        const itemName = ITEM_CATALOG[event.item]?.name ?? event.item;
        return `There are no ${itemName}s left in the bag!`;
      }
      if (event.reason === 'move-required') {
        return 'Choose a move for the Ether first!';
      }
      return "It won't have any effect…";

    case 'heal':
      return `${event.name} recovered ${event.amount} HP.`;

    case 'ppRestored':
      return `${event.name}'s move recovered ${event.amount} PP.`;

    case 'faint':
      return `${event.name} fainted!`;

    case 'switch':
      if (event.side === 'player') return `Go, ${event.name}!`;
      return ctx.trainerName
        ? `${ctx.trainerName} sent out ${event.name}!`
        : `The opponent sent out ${event.name}!`;

    case 'sturdy':
      return `${event.name} hangs on using its Sturdy Ability!`;

    case 'residual':
      return event.kind === 'brn'
        ? `${event.name} is hurt by its burn!`
        : `${event.name} is hurt by its poison!`;

    case 'statChange': {
      if (!event.stages) return null;
      const label = STAT_LABELS[event.stat] ?? event.stat;
      const verb = event.stages > 0 ? 'rose' : 'fell';
      return `${event.name}'s ${label} ${verb}!`;
    }

    case 'recoil':
      return `${event.name} took ${event.amount} HP from recoil!`;

    case 'flinch':
      return `${event.name} flinched!`;

    default:
      return null;
  }
}
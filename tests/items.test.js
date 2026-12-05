/**
 * Recovery item engine (Phase 4.3, spec §2.5) — Gen III effects verified
 * against Bulbapedia/Serebii/Pokémon Database, plus in-combat usage rules
 * (item use consumes the turn at +6 priority — same bracket as switching,
 * before every move; status conditions don't block items; flinch does).
 */

import { describe, it, expect } from 'vitest';
import {
  createCombatant,
  Battle,
  applyItem,
  isImplementedItem,
  itemSlugs,
} from '../src/engine/index.js';

/** A small, known moveset for deterministic tests. */
function makeMon(overrides = {}) {
  return createCombatant({
    speciesId: 25, // Pikachu
    nickname: 'Pikachu',
    level: 15,
    side: 'player',
    moves: ['thunder', 'thundershock', 'tailwhip', 'growl'],
    ...overrides,
  });
}

describe('item catalog (Gen III values)', () => {
  it('implements exactly the four recovery items of the challenge allotments', () => {
    expect(itemSlugs().sort()).toEqual(['ether', 'fullheal', 'potion', 'superpotion']);
    expect(isImplementedItem('potion')).toBe(true);
    expect(isImplementedItem('revive')).toBe(false); // no revival mechanics without approval
    expect(isImplementedItem('x-attack')).toBe(false);
  });

  it('applies Gen III restoration amounts', () => {
    const mon = makeMon();
    mon.hp = 1;
    expect(applyItem({ slug: 'potion', target: mon }).healed).toBe(20);
    expect(mon.hp).toBe(21);
    mon.hp = mon.maxHp - 5;
    expect(applyItem({ slug: 'superpotion', target: mon }).healed).toBe(5); // capped at maxHp
    expect(mon.hp).toBe(mon.maxHp);
  });

  it('Full Heal cures status conditions AND confusion (Gen III behavior)', () => {
    const mon = makeMon();
    mon.status = 'brn';
    mon.confusionTurns = 4;
    const result = applyItem({ slug: 'fullheal', target: mon });
    expect(result.curedStatus).toBe('brn');
    expect(result.curedConfusion).toBe(true);
    expect(mon.status).toBeNull();
    expect(mon.confusionTurns).toBe(0);
  });

  it('Ether restores 10 PP to the selected move only, capped at max', () => {
    const mon = makeMon();
    mon.moves[1].pp -= 4;
    mon.moves[2].pp -= 12;
    const result = applyItem({ slug: 'ether', target: mon, moveIndex: 1 });
    expect(result.ppRestored).toBe(4); // only 4 missing
    expect(mon.moves[1].pp).toBe(mon.moves[1].maxPp);
    expect(mon.moves[2].pp).toBe(mon.moves[2].maxPp - 12); // untouched
    // Ether without a move selection is an invalid use, not consumed
    expect(applyItem({ slug: 'ether', target: mon })).toEqual({ applied: false, reason: 'move-required' });
  });

  it('refuses to apply anything to a fainted Pokémon (no revival mechanics)', () => {
    const mon = makeMon();
    mon.hp = 0;
    mon.fainted = true;
    for (const slug of ['potion', 'superpotion', 'fullheal', 'ether']) {
      expect(applyItem({ slug, target: mon, moveIndex: 0 })).toEqual({ applied: false, reason: 'invalid-target' });
    }
  });

  it('rejects unimplemented items loudly rather than approximating them', () => {
    const mon = makeMon();
    expect(() => applyItem({ slug: 'revive', target: mon })).toThrow(/not implemented/);
    expect(() => applyItem({ slug: 'lava-cookie', target: mon })).toThrow(/not implemented/);
  });
});

describe('in-combat item use (mainline rules)', () => {
  function makeBattle({ inventory } = {}) {
    const player = makeMon();
    const opponent = createCombatant({
      speciesId: 74, // Geodude
      nickname: 'Geodude',
      level: 12,
      side: 'opponent',
      moves: ['tackle'],
    });
    const events = [];
    const battle = new Battle({
      playerTeam: [player],
      opponentTeam: [opponent],
      seed: 11,
      onEvent: (e) => events.push(e),
      ...(inventory ? { inventory } : {}),
    });
    return { battle, player, opponent, events };
  }

  it('using an item consumes the turn — the Pokémon does not attack', () => {
    const { battle, player, opponent, events } = makeBattle();
    player.hp = 10;
    const opponentHpBefore = opponent.hp;
    battle.takeTurn({
      player: { kind: 'item', slug: 'potion' },
      opponent: { kind: 'move', index: 0 },
    });
    // Player healed instead of attacking; the opponent attacked normally.
    // (The opponent's tackle may land before or after the heal depending on
    // speed, so assert on the heal amount from the event, not raw HP.)
    const used = events.find((e) => e.type === 'itemUsed' && e.item === 'potion');
    expect(used).toBeDefined();
    expect(used.healed).toBe(20);
    expect(events.some((e) => e.type === 'moveUsed' && e.side === 'player')).toBe(false);
    // The opponent still got its turn (it attacked the healing Pikachu).
    expect(events.some((e) => e.type === 'damage' && e.side === 'player')).toBe(true);
    expect(opponent.hp).toBe(opponentHpBefore); // opponent was never attacked
  });

  it('item use acts at +6 priority — before the opponent\'s move even when SLOWER (Gen III)', () => {
    const { battle, player, opponent, events } = makeBattle();
    player.hp = 10;
    // Deliberately make Pikachu SLOWER than Geodude: under the old
    // speed-ordered rule the tackle would land first. Gen III item
    // priority (+6, verified against Bulbapedia/Serebii) heals first —
    // no move in Gen III can outrank an item.
    player.stats.speed = 1;
    battle.takeTurn({
      player: { kind: 'item', slug: 'potion' },
      opponent: { kind: 'move', index: 0 },
    });
    const types = events.map((e) => e.type);
    expect(types.indexOf('itemUsed')).toBeGreaterThanOrEqual(0);
    expect(types.indexOf('damage')).toBeGreaterThanOrEqual(0);
    expect(
      types.indexOf('itemUsed') >= 0 && types.indexOf('itemUsed') < types.indexOf('damage'),
      `heal must resolve before the hit; events: ${types.join(', ')}`,
    ).toBe(true);
    // And the heal actually protected the Pokémon: it took the tackle AFTER
    // being healed, so its HP reflects potion + tackle.
    const used = events.find((e) => e.type === 'itemUsed');
    expect(used.healed).toBe(20);
  });

  it('status conditions do NOT block item use (they gate moves only)', () => {
    const { battle, player, events } = makeBattle();
    player.status = 'par';
    player.hp = 5;
    battle.takeTurn({
      player: { kind: 'item', slug: 'potion' },
      opponent: { kind: 'move', index: 0 },
    });
    const used = events.find((e) => e.type === 'itemUsed');
    expect(used).toBeDefined(); // paralysis did not block the item
    expect(used.healed).toBe(20);
    expect(player.status).toBe('par'); // Full Heal wasn't used; paralysis persists
  });

  it('depletes a live shared inventory and refuses empty selections', () => {
    const inventory = { potion: 1 };
    const { battle, player, events } = makeBattle({ inventory });
    player.hp = 10;

    battle.takeTurn({
      player: { kind: 'item', slug: 'potion' },
      opponent: { kind: 'move', index: 0 },
    });
    expect(inventory.potion).toBe(0);
    expect(events.some((e) => e.type === 'itemUsed' && e.healed === 20)).toBe(true);

    events.length = 0;
    player.hp = 5;
    battle.takeTurn({
      player: { kind: 'item', slug: 'potion' }, // out of stock now
      opponent: { kind: 'move', index: 0 },
    });
    expect(events.some((e) => e.type === 'itemFailed' && e.reason === 'out-of-stock')).toBe(true);
    expect(events.some((e) => e.type === 'itemUsed')).toBe(false); // no heal happened
  });

  it('Full Heal in battle clears an active status mid-fight', () => {
    const { battle, player, events } = makeBattle();
    player.status = 'psn';
    battle.takeTurn({
      player: { kind: 'item', slug: 'fullheal' },
      opponent: { kind: 'move', index: 0 },
    });
    expect(player.status).toBeNull();
    expect(events.some((e) => e.type === 'statusCleared' && e.item === 'fullheal')).toBe(true);
  });

  it('Ether in battle restores PP on the chosen move', () => {
    const { battle, player } = makeBattle();
    player.moves[0].pp -= 6;
    battle.takeTurn({
      player: { kind: 'item', slug: 'ether', moveIndex: 0 },
      opponent: { kind: 'move', index: 0 },
    });
    expect(player.moves[0].pp).toBe(player.moves[0].maxPp);
  });

  it('flinch consumes the item action', () => {
    const { battle, player, events } = makeBattle();
    player.flinched = true;
    player.hp = 10;
    battle.takeTurn({
      player: { kind: 'item', slug: 'potion' },
      opponent: { kind: 'move', index: 0 },
    });
    expect(events.some((e) => e.type === 'itemUsed')).toBe(false); // flinch ate the action
    expect(events.some((e) => e.type === 'cantMove' && e.reason === 'flinched')).toBe(true);
  });

  it('rejects unimplemented items at the battle layer', () => {
    const { battle, player } = makeBattle();
    expect(() =>
      battle.takeTurn({
        player: { kind: 'item', slug: 'revive' },
        opponent: { kind: 'move', index: 0 },
      }),
    ).toThrow(/not implemented/);
    // sanity: the player action was rejected, battle state unchanged
    expect(player.hp).toBe(player.maxHp);
  });
});
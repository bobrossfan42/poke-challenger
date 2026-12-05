/**
 * Battle message feed (Phase 4.4) — pure event → mainline-style line tests.
 */

import { describe, it, expect } from 'vitest';
import { eventToMessage, moveName } from '../src/ui/battleMessages.js';

describe('eventToMessage', () => {
  it('formats move usage with catalog display names', () => {
    expect(eventToMessage({ type: 'moveUsed', name: 'Pikachu', move: 'thundershock' }))
      .toBe('Pikachu used Thunder Shock!');
  });

  it('formats type-effectiveness feedback', () => {
    expect(
      eventToMessage({ type: 'damage', name: 'Geodude', damage: 23, effectiveness: 2 }),
    ).toBe("It's super effective! Geodude took 23 HP.");
    expect(
      eventToMessage({ type: 'damage', name: 'Geodude', damage: 40, effectiveness: 4 }),
    ).toBe("It's super effective! Geodude took 40 HP.");
    expect(
      eventToMessage({ type: 'damage', name: 'Geodude', damage: 7, effectiveness: 0.5 }),
    ).toBe("It's not very effective… Geodude took 7 HP.");
    // Neutral hits now report the damage number too.
    expect(
      eventToMessage({ type: 'damage', name: 'Geodude', damage: 12, effectiveness: 1 }),
    ).toBe('Geodude took 12 HP.');
  });

  it('formats status conditions with mainline labels', () => {
    expect(eventToMessage({ type: 'statusApplied', name: 'Geodude', status: 'psn' }))
      .toBe('Geodude is poisoned!');
    expect(eventToMessage({ type: 'statusApplied', name: 'Geodude', status: 'slp' }))
      .toBe('Geodude is asleep!');
    expect(eventToMessage({ type: 'statusApplied', name: 'Geodude', status: 'confusion' }))
      .toBe('Geodude is confused!');
  });

  it('formats cantMove reasons', () => {
    expect(eventToMessage({ type: 'cantMove', name: 'Pikachu', reason: 'asleep' }))
      .toBe('Pikachu is fast asleep!');
    expect(eventToMessage({ type: 'cantMove', name: 'Pikachu', reason: 'paralyzed' }))
      .toBe("Pikachu is paralyzed — it can't move!");
    expect(eventToMessage({ type: 'cantMove', name: 'Pikachu', reason: 'flinched' }))
      .toBe("Pikachu flinched and couldn't move!");
  });

  it('formats item usage lines with article correctness', () => {
    expect(eventToMessage({ type: 'itemUsed', item: 'potion' })).toBe('You used a Potion!');
    expect(eventToMessage({ type: 'itemUsed', item: 'ether' })).toBe('You used an Ether!');
    expect(
      eventToMessage({ type: 'statusCleared', name: 'Pikachu', item: 'fullheal' }),
    ).toBe('Pikachu was cured by a Full Heal!');
    expect(eventToMessage({ type: 'itemFailed', item: 'potion', reason: 'out-of-stock' }))
      .toBe('There are no Potions left in the bag!');
  });

  it('formats switch lines with trainer context', () => {
    expect(eventToMessage({ type: 'switch', side: 'player', name: 'Bulbasaur' }))
      .toBe('Go, Bulbasaur!');
    expect(eventToMessage({ type: 'switch', side: 'opponent', name: 'Onix' }, { trainerName: 'Brock' }))
      .toBe('Brock sent out Onix!');
  });

  it('formats faint, sturdy, residual and stat lines', () => {
    expect(eventToMessage({ type: 'faint', name: 'Rattata' })).toBe('Rattata fainted!');
    expect(eventToMessage({ type: 'sturdy', name: 'Geodude' }))
      .toBe('Geodude hangs on using its Sturdy Ability!');
    expect(eventToMessage({ type: 'residual', name: 'Pikachu', kind: 'psn' }))
      .toBe('Pikachu is hurt by its poison!');
    expect(eventToMessage({ type: 'statChange', name: 'Pikachu', stat: 'speed', stages: -1 }))
      .toBe("Pikachu's Speed fell!");
    expect(eventToMessage({ type: 'statChange', name: 'Pikachu', stat: 'speed', stages: 0 }))
      .toBeNull();
  });

  it('silences events without a message', () => {
    expect(eventToMessage({ type: 'battleEnd', winner: 'player' })).toBeNull();
    expect(eventToMessage({ type: 'unknownEvent' })).toBeNull();
  });
});

describe('moveName', () => {
  it('resolves catalog display names', () => {
    expect(moveName('rockslide')).toBe('Rock Slide');
    expect(moveName('sleeppowder')).toBe('Sleep Powder');
  });

  it('falls back to the slug for unknown moves', () => {
    expect(moveName('not-a-move')).toBe('not-a-move');
  });
});
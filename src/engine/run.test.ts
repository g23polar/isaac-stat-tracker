import { describe, expect, it } from 'vitest';
import { replay, trinketSlots } from './run';
import type { RunEvent } from './types';

const stateOf = (...events: RunEvent[]) => replay({ seed: null, character: 0, events });
const item = (id: number): RunEvent => ({ type: 'item', id, source: 'manual' });

describe('health', () => {
  it('starts Isaac with 3 full red hearts and 1 bomb', () => {
    const s = stateOf();
    expect(s.health).toEqual({ containers: 3, red: 6, spirit: [], spiritHalves: 0, soul: 0, black: 0, eternal: 0 });
    expect(s.bombs).toBe(1);
  });

  it('fills new containers by default, leaves Old Bandage empty, Bucket of Lard half', () => {
    expect(stateOf(item(22)).health).toMatchObject({ containers: 4, red: 8 });
    expect(stateOf(item(219)).health).toMatchObject({ containers: 4, red: 6 });
    expect(stateOf(item(129)).health).toMatchObject({ containers: 5, red: 7 });
  });

  it('full heals on <3', () => {
    expect(stateOf({ type: 'damage', halves: 4 }, item(15)).health.red).toBe(8);
  });

  it('takes damage from soul and black hearts before red', () => {
    const s = stateOf(item(72), item(260), { type: 'damage', halves: 9 });
    expect(s.health).toMatchObject({ red: 5, soul: 0, black: 0 });
  });

  it('caps containers at 12 and soul hearts by remaining room', () => {
    const s = stateOf(item(334), item(334), item(334), item(334), item(72));
    expect(s.health.containers).toBe(12);
    expect(s.health.soul).toBe(0);
  });

  it('Abaddon removes red containers and gives 6 black hearts', () => {
    expect(stateOf(item(230)).health).toMatchObject({ containers: 0, red: 0, black: 12 });
  });

  it('Dead Cat sets containers to 1', () => {
    expect(stateOf(item(81)).health).toMatchObject({ containers: 1, red: 2 });
  });

  it('two eternal hearts become a filled container', () => {
    const s = stateOf({ type: 'heart', kind: 'eternal', halves: 1 }, item(179));
    expect(s.health).toMatchObject({ containers: 4, eternal: 0 });
  });

  it('devil deals remove containers and clamp red', () => {
    expect(stateOf({ type: 'container', delta: -2 }).health).toMatchObject({ containers: 1, red: 2 });
  });
});

describe('items', () => {
  it('keeps one active, replacing on pickup', () => {
    const s = stateOf(item(105), item(34));
    expect(s.active).toBe(34);
    expect(s.collected).toEqual([105, 34]);
  });

  it('records unknown ids instead of dropping them', () => {
    expect(stateOf({ type: 'item', id: 999, name: 'Mystery', source: 'log' }).unknownItems).toEqual([
      { id: 999, name: 'Mystery' },
    ]);
  });

  it('grants consumables and caps at 99', () => {
    const s = stateOf(item(18), item(74));
    expect(s.coins).toBe(99);
  });
});

describe('trinkets', () => {
  it('holds one trinket, two with Mom\'s Purse', () => {
    expect(stateOf({ type: 'trinket', id: 1 }, { type: 'trinket', id: 2 }).trinkets).toEqual([2]);
    const purse = stateOf(item(139), { type: 'trinket', id: 1 }, { type: 'trinket', id: 2 });
    expect(trinketSlots(purse)).toBe(2);
    expect(purse.trinkets).toEqual([1, 2]);
  });

  it('can be dropped', () => {
    expect(stateOf({ type: 'trinket', id: 1 }, { type: 'dropTrinket', id: 1 }).trinkets).toEqual([]);
  });
});

describe('pills', () => {
  it('Health Down removes a container, or acts as Health Up at ≤ 1', () => {
    expect(stateOf({ type: 'pill', id: 'healthDown' }).health.containers).toBe(2);
    expect(stateOf(item(81), { type: 'pill', id: 'healthDown' }).health.containers).toBe(2);
  });

  it('Bad Trip hurts a full heart, or full heals when at ≤ 1 heart', () => {
    expect(stateOf({ type: 'pill', id: 'badTrip' }).health.red).toBe(4);
    const low = stateOf({ type: 'damage', halves: 4 }, { type: 'pill', id: 'badTrip' });
    expect(low.health.red).toBe(6);
  });

  it('PhD and Virgo convert bad pills', () => {
    const s = stateOf(item(75), { type: 'pill', id: 'tearsDown' }, { type: 'pill', id: 'badTrip' });
    expect(s.pills).toEqual(['tearsUp', 'ballsOfSteel']);
    expect(s.health.soul).toBe(4);
    expect(stateOf(item(303), { type: 'pill', id: 'amnesia' }).pills).toEqual(['iCanSeeForever']);
  });

  it('Bombs Are Key swaps bombs and keys', () => {
    const s = stateOf({ type: 'consumable', kind: 'keys', delta: 3 }, { type: 'pill', id: 'bombsAreKey' });
    expect([s.bombs, s.keys]).toEqual([3, 1]);
  });

  it('Hematemesis drops red hearts to one', () => {
    expect(stateOf({ type: 'pill', id: 'hematemesis' }).health.red).toBe(2);
  });
});

describe('consumables', () => {
  it('never go below 0', () => {
    expect(stateOf({ type: 'consumable', kind: 'bombs', delta: -5 }).bombs).toBe(0);
  });
});

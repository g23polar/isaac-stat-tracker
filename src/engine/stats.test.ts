import { describe, expect, it } from 'vitest';
import { ISAAC_START, replay } from './run';
import { baseDamage, baseTearDelay, computeStats, transformations } from './stats';
import type { RunEvent } from './types';

const items = (...ids: number[]): RunEvent[] => ids.map((id) => ({ type: 'item', id, source: 'manual' }));
const stateOf = (...events: RunEvent[]) => replay({ seed: null, character: 0, events });
const statsOf = (...events: RunEvent[]) => computeStats(stateOf(...events));

describe('base Isaac', () => {
  it('matches Rebirth starting stats', () => {
    const s = computeStats(ISAAC_START);
    expect(s.damage).toBe(3.5);
    expect(s.tearDelay).toBe(10);
    expect(s.tearsPerSecond).toBeCloseTo(2.73, 2);
    expect(s.range).toBe(23.75);
    expect(s.shotSpeed).toBe(1);
    expect(s.speed).toBe(1);
    expect(s.luck).toBe(0);
    expect(s.flight).toBe(false);
  });
});

describe('damage formula', () => {
  it('matches the wiki example: one Pentagram → 5.19, two → 6.45', () => {
    expect(statsOf(...items(51)).damage).toBeCloseTo(5.19, 2);
    expect(statsOf(...items(51, 51)).damage).toBeCloseTo(6.45, 2);
  });

  it('clamps heavily negative damage ups to zero rather than NaN', () => {
    expect(baseDamage(-5)).toBe(0);
  });

  it('applies the 1.5x group only once (Cricket\'s Head + Magic Mushroom)', () => {
    const both = statsOf(...items(4, 12)).damage;
    expect(both).toBeCloseTo(baseDamage(0.8) * 1.5, 5);
  });

  it('gives Blood of the Martyr 1.5x only when Book of Belial is used', () => {
    const s = stateOf(...items(7, 34));
    expect(computeStats(s).damage).toBeCloseTo(baseDamage(1), 5);
    expect(computeStats(s, { useActive: true }).damage).toBeCloseTo(baseDamage(3) * 1.5, 5);
  });

  it('stacks plain multipliers (Eve\'s Mascara x2, Soy Milk x0.2)', () => {
    expect(statsOf(...items(310)).damage).toBeCloseTo(7, 5);
    expect(statsOf(...items(330)).damage).toBeCloseTo(0.7, 5);
  });

  it('applies Polyphemus as (d + 4) * 2 and flat damage last', () => {
    expect(statsOf(...items(169)).damage).toBeCloseTo(15, 5);
    expect(statsOf(...items(149)).damage).toBeCloseTo(43.5, 5); // Ipecac +40 flat
  });

  it('adds Curved Horn as flat damage', () => {
    expect(statsOf({ type: 'trinket', id: trinketId('Curved Horn') }).damage).toBeCloseTo(5.5, 5);
  });

  it('scales Money = Power with coins', () => {
    const s = statsOf(...items(109), { type: 'consumable', kind: 'coins', delta: 50 });
    expect(s.damage).toBeCloseTo(5.5, 5);
  });
});

describe('tear delay formula', () => {
  it('matches the wiki: Sad Onion → 7.7 floored to 7', () => {
    expect(baseTearDelay(0.7)).toBeCloseTo(7.71, 2);
    expect(statsOf(...items(1)).tearDelay).toBe(7);
  });

  it('caps tears ups at delay 5', () => {
    expect(statsOf(...items(1, 1, 1, 1, 1)).tearDelay).toBe(5);
  });

  it('lets flat modifiers pass the cap, down to 1', () => {
    const cancer = { type: 'trinket', id: trinketId('Cancer') } as const;
    expect(statsOf(...items(1, 1, 1, 222), cancer).tearDelay).toBe(1);
    expect(statsOf(...items(1, 1, 1, 222, 228, 309, 224), cancer).tearDelay).toBe(1);
  });

  it('is continuous across the negative tears branches', () => {
    expect(baseTearDelay(-0.7699)).toBeCloseTo(baseTearDelay(-0.7701), 1);
    expect(statsOf(...items(237)).tearDelay).toBe(Math.floor(baseTearDelay(-0.3)));
  });

  it('does not stack Inner Eye / Mutant Spider / Polyphemus delay penalties', () => {
    expect(statsOf(...items(2)).tearDelay).toBe(24); // 10 * 2.1 + 3
    expect(statsOf(...items(2, 153, 169)).tearDelay).toBe(24);
  });

  it('applies Ipecac and Brimstone multipliers', () => {
    expect(statsOf(...items(149)).tearDelay).toBe(30);
    expect(statsOf(...items(118)).tearDelay).toBe(30);
  });
});

describe('speed, shot speed, range, luck', () => {
  it('caps speed at 2.0 and floors at 0.1', () => {
    expect(statsOf(...items(14, 14, 70)).speed).toBe(2);
    expect(statsOf(...items(314, 314, 314)).speed).toBe(0.1);
  });

  it('raises speed to 1.5 while holding A Pony', () => {
    expect(statsOf(...items(130)).speed).toBe(1.5);
    expect(statsOf(...items(130)).flight).toBe(true);
  });

  it('floors shot speed at 0.6', () => {
    expect(statsOf(...items(310, 336)).shotSpeed).toBe(0.6);
  });

  it('adds range and luck', () => {
    expect(statsOf(...items(6)).range).toBeCloseTo(7.97, 2);
    expect(statsOf(...items(46, 253), { type: 'pill', id: 'luckDown' }).luck).toBe(1);
  });

  it('counts permanent stat pills', () => {
    const s = statsOf({ type: 'pill', id: 'speedUp' }, { type: 'pill', id: 'rangeUp' });
    expect(s.speed).toBeCloseTo(1.15, 5);
    expect(s.range).toBeCloseTo(26.25, 5);
  });
});

describe('Whore of Babylon', () => {
  it('activates at ≤ half a red heart', () => {
    const healthy = statsOf(...items(122));
    expect(healthy.damage).toBe(3.5);
    const hurt = statsOf(...items(122), { type: 'damage', halves: 5 });
    expect(hurt.damage).toBeCloseTo(baseDamage(1.5), 5);
    expect(hurt.speed).toBeCloseTo(1.3, 5);
  });
});

describe('active item use panel', () => {
  it('applies The Nail only when used', () => {
    const s = stateOf(...items(83));
    expect(computeStats(s).damage).toBe(3.5);
    const used = computeStats(s, { useActive: true });
    expect(used.damage).toBeCloseTo(baseDamage(0.7), 5);
    expect(used.speed).toBeCloseTo(0.82, 5);
  });

  it('is a no-op for actives without stat effects', () => {
    const s = stateOf(...items(105));
    expect(computeStats(s, { useActive: true })).toEqual(computeStats(s));
  });
});

describe('transformations', () => {
  it('needs 3 distinct set items, counting swapped-out actives', () => {
    const s = stateOf(...items(133, 145, 105, 81));
    const guppy = transformations(s).find((t) => t.name === 'Guppy')!;
    expect(guppy).toMatchObject({ have: 3, done: true });
    expect(computeStats(s).flight).toBe(true);
  });

  it('does not count duplicates', () => {
    const guppy = transformations(stateOf(...items(81, 81, 81))).find((t) => t.name === 'Guppy')!;
    expect(guppy.done).toBe(false);
  });
});

import { TRINKETS } from './catalog';
function trinketId(name: string) {
  const t = TRINKETS.find((x) => x.name === name);
  if (!t) throw new Error(`no trinket ${name}`);
  return t.id;
}

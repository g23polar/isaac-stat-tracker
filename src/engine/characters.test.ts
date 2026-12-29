import { describe, expect, it } from 'vitest';
import { CHARACTER_BASE } from '../data/characterStats';
import { parseLines } from './logParser';
import { replay } from './run';
import { applyLog, emptySnapshot } from './runStore';
import { baseDamage, computeStats, whoreActive } from './stats';
import type { RunEvent } from './types';

const item = (id: number): RunEvent => ({ type: 'item', id, source: 'log' });
const stateOf = (character: number, ...events: RunEvent[]) => replay({ seed: null, character, events });
const statsOf = (character: number, ...events: RunEvent[]) => computeStats(stateOf(character, ...events));
const fold = (text: string) => parseLines(text).reduce(applyLog, emptySnapshot());

const WHORE = 122;
const DEAD_BIRD = 117;
const LUNCH = 22; // +1 heart container

describe('starting state per character', () => {
  it.each([
    [1, 'Magdalene', { containers: 4, red: 8, soul: 0, black: 0 }, [0, 0, 0]],
    [2, 'Cain', { containers: 2, red: 4, soul: 0, black: 0 }, [0, 0, 1]],
    [3, 'Judas', { containers: 1, red: 2, soul: 0, black: 0 }, [3, 0, 0]],
    [4, '???', { containers: 0, red: 0, soul: 6, black: 0 }, [0, 0, 0]],
    [5, 'Eve', { containers: 2, red: 4, soul: 0, black: 0 }, [0, 0, 0]],
    [6, 'Samson', { containers: 3, red: 6, soul: 0, black: 0 }, [0, 0, 0]],
    [7, 'Azazel', { containers: 0, red: 0, soul: 0, black: 6 }, [0, 0, 0]],
    [8, 'Lazarus', { containers: 3, red: 6, soul: 0, black: 0 }, [0, 0, 0]],
    [10, 'The Lost', { containers: 0, red: 0, soul: 0, black: 0 }, [1, 0, 0]],
  ] as const)('subtype %i is %s', (subtype, name, health, [coins, bombs, keys]) => {
    const s = stateOf(subtype);
    expect(CHARACTER_BASE[subtype].name).toBe(name);
    expect(s.health).toMatchObject(health);
    expect([s.coins, s.bombs, s.keys]).toEqual([coins, bombs, keys]);
  });

  it('keeps Isaac as the fallback for an unknown subtype', () => {
    expect(stateOf(99).health).toMatchObject({ containers: 3, red: 6 });
    expect(statsOf(99).damage).toBe(3.5);
  });
});

describe('base stats per character', () => {
  it.each([
    [1, { damage: 3.5, speed: 0.85, range: 23.75, luck: 0 }],
    [2, { damage: 3.5 * 1.2, speed: 1.3, range: 17.75, luck: 0 }],
    [3, { damage: 3.5 * 1.35, speed: 1, range: 23.75, luck: 0 }],
    [4, { damage: 3.5 * 1.05, speed: 1.1, range: 23.75, luck: 0 }],
    [6, { damage: 3.5, speed: 1.1, range: 18.75, shotSpeed: 1.31, luck: 0 }],
    [7, { damage: 3.5 * 1.5, speed: 1.25, range: 17.75, flight: true }],
    [8, { damage: 3.5, speed: 1, range: 17.75, luck: -1 }],
    [10, { damage: 3.5, speed: 1, flight: true }],
  ] as const)('subtype %i', (subtype, want) => {
    const got = statsOf(subtype);
    for (const [k, v] of Object.entries(want)) {
      if (typeof v === 'number') expect(got[k as keyof typeof got]).toBeCloseTo(v, 5);
      else expect(got[k as keyof typeof got]).toBe(v);
    }
  });

  it('applies the character multiplier on top of damage ups', () => {
    // Cain + Pentagram (+1 damage up)
    expect(statsOf(2, item(51)).damage).toBeCloseTo(baseDamage(1) * 1.2, 5);
  });

  it("gives Samson -0.05 tears: same delay as Isaac at base, one tick slower after a tears up", () => {
    expect(statsOf(6).tearDelay).toBe(10);
    // Sad Onion (+0.7 tears): Isaac 16 - 6√1.91 = 7.71 → 7; Samson 16 - 6√1.845 = 7.85 → 7
    expect(statsOf(6, item(1)).tearDelay).toBe(statsOf(0, item(1)).tearDelay);
    // With a Tears Down pill the offset can only make Samson slower, never faster.
    expect(statsOf(6, { type: 'pill', id: 'tearsDown' }).tearDelay).toBeGreaterThanOrEqual(statsOf(0, { type: 'pill', id: 'tearsDown' }).tearDelay);
  });
});

describe('Eve and Whore of Babylon', () => {
  const start = [item(WHORE), item(DEAD_BIRD)];

  it('is inactive at 2 full hearts: 0.75x damage', () => {
    const s = stateOf(5, ...start);
    expect(whoreActive(s)).toBe(false);
    expect(computeStats(s).damage).toBeCloseTo(3.5 * 0.75, 5);
    expect(computeStats(s).speed).toBeCloseTo(1.23, 5);
  });

  it('activates at one full heart and lifts the 0.75x penalty', () => {
    const s = stateOf(5, ...start, { type: 'damage', halves: 2 });
    expect(whoreActive(s)).toBe(true);
    expect(computeStats(s).damage).toBeCloseTo(baseDamage(1.5), 5);
    expect(computeStats(s).speed).toBeCloseTo(1.53, 5);
  });

  it('still needs half a heart for other characters', () => {
    expect(whoreActive(stateOf(0, item(WHORE), { type: 'damage', halves: 4 }))).toBe(false);
    expect(whoreActive(stateOf(0, item(WHORE), { type: 'damage', halves: 5 }))).toBe(true);
  });
});

describe('health rules', () => {
  it('turns heart containers into soul hearts for ???', () => {
    const s = stateOf(4, item(LUNCH));
    expect(s.health).toMatchObject({ containers: 0, red: 0, soul: 8 });
  });

  it('ignores red heart pickups for ???', () => {
    expect(stateOf(4, { type: 'heart', kind: 'red', halves: 2 }).health).toMatchObject({ red: 0, soul: 6 });
  });

  it('keeps The Lost at no health whatever is picked up', () => {
    const s = stateOf(10, item(LUNCH), { type: 'heart', kind: 'soul', halves: 2 }, { type: 'heart', kind: 'eternal', halves: 1 });
    expect(s.health).toEqual({ containers: 0, red: 0, spirit: [], spiritHalves: 0, soul: 0, black: 0, eternal: 0 });
  });
});

describe('mid-run character changes', () => {
  it('revives Lazarus as Lazarus II with one heart and 1.2x damage', () => {
    const s = stateOf(8, item(LUNCH), { type: 'character', subtype: 11 });
    expect(s.character).toBe(11);
    expect(s.health).toMatchObject({ containers: 1, red: 2 });
    expect(s.passives).toEqual([LUNCH]);
    expect(computeStats(s).damage).toBeCloseTo(3.5 * 1.2, 5);
    expect(computeStats(s).luck).toBe(0);
  });

  it('revives as Black Judas with 2 black hearts and 2x damage', () => {
    const s = stateOf(3, { type: 'character', subtype: 12 });
    expect(s.health).toMatchObject({ containers: 0, red: 0, black: 4 });
    expect(computeStats(s).damage).toBeCloseTo(7, 5);
  });

  it('ignores a repeat of the current character', () => {
    const s = stateOf(5, { type: 'damage', halves: 1 }, { type: 'character', subtype: 5 });
    expect(s.health.red).toBe(3);
  });
});

describe('log detection', () => {
  const START = 'RNG Start Seed: KMBR 0ZHY (1160610985)\nInitialized player with Variant 0 and Subtype 5\n';

  it('takes the starting character from the line after the seed', () => {
    const snap = fold(START + 'Level::Init m_Stage 1, m_AltStage 1 Seed 1\nAdding collectible 122 (Whore of Babylon)\n');
    expect(snap.run.character).toBe(5);
    expect(replay(snap.run).character).toBe(5);
    expect(replay(snap.run).health).toMatchObject({ containers: 2, red: 4 });
  });

  it('records a later player line as a mid-run change', () => {
    const snap = fold(
      'RNG Start Seed: KMBR 0ZHY (1)\nInitialized player with Variant 0 and Subtype 8\nLevel::Init m_Stage 1, m_AltStage 0 Seed 1\n' +
        'Initialized player with Variant 0 and Subtype 11\n',
    );
    expect(snap.run.character).toBe(8);
    expect(replay(snap.run).character).toBe(11);
  });

  it('resets to the new character on the next run', () => {
    const snap = fold(START + 'RNG Start Seed: AAAA BBBB (2)\nInitialized player with Variant 0 and Subtype 2\n');
    expect(snap.run.character).toBe(2);
    expect(replay(snap.run).keys).toBe(1);
  });
});

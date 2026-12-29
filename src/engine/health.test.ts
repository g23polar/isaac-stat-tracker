import { describe, expect, it } from 'vitest';
import { addSpirit, makeHealth, takeDamage } from './health';
import { replay } from './run';
import { applyLog, applyManual, emptySnapshot, lastManual, undoManual, type Snapshot } from './runStore';
import type { RunEvent } from './types';

const stateOf = (character: number, ...events: RunEvent[]) => replay({ seed: null, character, events });
const item = (id: number): RunEvent => ({ type: 'item', id, source: 'log' });
const pick = (kind: 'red' | 'soul' | 'black' | 'eternal', halves = 2): RunEvent => ({ type: 'heart', kind, halves });
const hit = (halves: number): RunEvent => ({ type: 'damage', halves });
const floor = (stage: number, alt = 0): RunEvent => ({ type: 'floor', stage, alt });

describe('soul and black heart order', () => {
  it('keeps hearts in pickup order', () => {
    const h = stateOf(0, pick('soul'), pick('black'), pick('soul')).health;
    expect(h.spirit).toEqual(['soul', 'black', 'soul']);
    expect(h).toMatchObject({ soul: 4, black: 2, spiritHalves: 6 });
  });

  it('damage removes the rightmost heart, whatever its colour', () => {
    // black picked up first, soul last: the soul heart goes first
    const a = stateOf(0, pick('black'), pick('soul'), hit(2)).health;
    expect(a.spirit).toEqual(['black']);
    // soul first, black last: the black heart goes first
    const b = stateOf(0, pick('soul'), pick('black'), hit(2)).health;
    expect(b.spirit).toEqual(['soul']);
  });

  it('half a heart of damage leaves the last heart half full', () => {
    const h = stateOf(0, pick('soul'), pick('black'), hit(1)).health;
    expect(h.spirit).toEqual(['soul', 'black']);
    expect(h).toMatchObject({ soul: 2, black: 1, spiritHalves: 3 });
  });

  it('a soul heart tops up a trailing half heart, which keeps its colour', () => {
    const h = stateOf(0, pick('black'), hit(1), pick('soul')).health;
    expect(h.spirit).toEqual(['black', 'soul']);
    expect(h).toMatchObject({ black: 2, soul: 1 });
  });

  it('a black heart turns a trailing half soul heart black', () => {
    const h = stateOf(0, pick('soul'), pick('soul'), hit(1), pick('black')).health;
    expect(h.spirit).toEqual(['soul', 'black', 'black']);
    expect(h).toMatchObject({ soul: 2, black: 3 });
  });

  it('drops hearts past the 12-heart cap from the right', () => {
    const h = addSpirit(makeHealth(10), 'soul', 8);
    expect(h.spirit).toEqual(['soul', 'soul']);
    expect(addSpirit(h, 'black', 2).spirit).toEqual(['soul', 'soul']);
  });

  it('a new container pushes the last soul heart out when at the cap', () => {
    // 3 containers + Rosary x3 = 9 soul hearts (cap 12), then Lunch
    const h = stateOf(0, item(72), item(72), item(72), item(22)).health;
    expect(h).toMatchObject({ containers: 4, soul: 16 });
  });

  it('spills damage from soul hearts into red hearts', () => {
    expect(stateOf(0, pick('soul'), hit(3)).health).toMatchObject({ spiritHalves: 0, red: 5 });
  });
});

describe('eternal hearts', () => {
  it('soul hearts are lost before the eternal heart', () => {
    const h = stateOf(0, pick('eternal', 1), pick('soul'), hit(1)).health;
    expect(h).toMatchObject({ eternal: 1, soul: 1, red: 6 });
  });

  it('is lost before red hearts once soul hearts are gone', () => {
    expect(takeDamage(makeHealth(3, 6, [], false, 1), 1)).toMatchObject({ eternal: 0, red: 6 });
    expect(takeDamage(makeHealth(3, 6, ['soul'], false, 1), 4)).toMatchObject({ eternal: 0, soul: 0, red: 5 });
  });

  it('becomes a filled container on the next floor', () => {
    const h = stateOf(0, floor(1), hit(2), pick('eternal', 1), floor(2)).health;
    expect(h).toMatchObject({ containers: 4, red: 6, eternal: 0 });
  });

  it('stays put when the same floor is initialised again (continued run)', () => {
    expect(stateOf(0, floor(1), pick('eternal', 1), floor(1)).health).toMatchObject({ containers: 3, eternal: 1 });
  });

  it('becomes a soul heart for ???', () => {
    const h = stateOf(4, floor(1), pick('eternal', 1), floor(2)).health;
    expect(h).toMatchObject({ containers: 0, soul: 8, eternal: 0 });
  });
});

describe('red heart pickups', () => {
  it('a double heart heals two hearts, capped at the containers', () => {
    expect(stateOf(0, hit(5), pick('red', 4)).health.red).toBe(5);
    expect(stateOf(0, hit(2), pick('red', 4)).health.red).toBe(6);
  });
});

describe('devil deals', () => {
  it('take red heart containers when there are any', () => {
    expect(stateOf(0, { type: 'deal', hearts: 2 }).health).toMatchObject({ containers: 1, red: 2 });
    expect(stateOf(0, pick('soul'), { type: 'deal', hearts: 1 }).health).toMatchObject({ containers: 2, soul: 2 });
  });

  it('take 3 soul/black hearts when there are no containers, at either price', () => {
    expect(stateOf(7, pick('soul'), { type: 'deal', hearts: 1 }).health.spirit).toEqual(['black']);
    expect(stateOf(4, pick('soul'), { type: 'deal', hearts: 2 }).health).toMatchObject({ soul: 2 });
  });
});

describe('undo', () => {
  const start = (): Snapshot =>
    [
      { kind: 'newRun', seed: 'AAAA BBBB' } as const,
      { kind: 'character', subtype: 0 } as const,
      { kind: 'floor', stage: 1, alt: 0 } as const,
    ].reduce(applyLog, emptySnapshot());

  it('removes the last manual entry and leaves log entries alone', () => {
    let s = applyManual(start(), pick('soul'));
    s = applyLog(s, { kind: 'item', id: 22, name: 'Lunch' });
    expect(lastManual(s)).toEqual(pick('soul'));
    s = undoManual(s);
    expect(s.run.events.map((e) => e.type)).toEqual(['floor', 'item']);
    expect(replay(s.run).health).toMatchObject({ containers: 4, soul: 0 });
  });

  it('undoes entries newest first', () => {
    let s = [pick('soul'), hit(1), pick('black')].reduce(applyManual, start());
    s = undoManual(s);
    expect(replay(s.run).health).toMatchObject({ soul: 1, black: 0 });
    s = undoManual(s);
    expect(replay(s.run).health).toMatchObject({ soul: 2 });
  });

  it('does nothing when only log entries remain', () => {
    const s = applyLog(start(), { kind: 'item', id: 22, name: 'Lunch' });
    expect(lastManual(s)).toBeUndefined();
    expect(undoManual(s)).toBe(s);
  });

  it('can undo a manually added item but not one the log saw', () => {
    let s = applyLog(start(), { kind: 'item', id: 22, name: 'Lunch' });
    s = applyManual(s, { type: 'item', id: 23, source: 'manual' });
    s = undoManual(undoManual(s));
    expect(replay(s.run).passives).toEqual([22]);
  });

  it('puts the pill prompt back when an identified pill is undone', () => {
    let s = applyLog(start(), { kind: 'pillOrCard' });
    s = applyManual(s, { type: 'pill', id: 'tearsUp' });
    expect(s.pendingPillCards).toBe(0);
    s = undoManual(s);
    expect(s.pendingPillCards).toBe(1);
    expect(replay(s.run).pills).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { replay } from './run';
import { parseRunSave, type RunSave } from './runSave';
import { applyLog, applyManual, applySave, emptySnapshot, lastManual, type Snapshot } from './runStore';

interface Block { subtype: number; maxRed: number; red: number; soul: number; mask: number; eternal?: number; coins?: number; keys?: number; bombs?: number; lead?: number }

/** A synthetic save: magic, filler, one player block in the layout seen in real saves, filler, seed text. */
function fakeSave(blocks: Block[], seed = 'KMBR 0ZHY', padding = 301): Uint8Array {
  const buf = new Uint8Array(64 + padding + blocks.length * 200 + 120).fill(0xff);
  const view = new DataView(buf.buffer);
  buf.set(new TextEncoder().encode('ISAACNG_GSR0018\0'), 0);
  blocks.forEach((b, n) => {
    let o = 64 + padding + n * 200; // odd padding: the block is not 4-byte aligned in real files either
    const w = (v: number) => { view.setInt32(o, v, true); o += 4; };
    const f = (v: number) => { view.setFloat32(o, v, true); o += 4; };
    w(84); f(320); f(280); w(84); w(b.lead ?? -1); w(b.subtype); w(b.subtype);
    w(b.maxRed); w(b.red); w(b.soul); w(b.mask); w(b.eternal ?? 0); w(0); w(b.coins ?? 0); w(b.keys ?? 0); w(b.bombs ?? 0);
  });
  buf.set(new TextEncoder().encode(`${seed}3`), buf.length - 101);
  return buf;
}

describe('parseRunSave', () => {
  it("reads Eve's run start: 2 red hearts, nothing else", () => {
    expect(parseRunSave(fakeSave([{ subtype: 5, maxRed: 4, red: 4, soul: 0, mask: 0 }]))).toEqual({
      seed: 'KMBR 0ZHY', character: 5, containers: 2, red: 4, spirit: [], spiritHalves: 0, eternal: 0, coins: 0, keys: 0, bombs: 0,
    });
  });

  it('reads the mid-run save the player confirmed: 5 soul then 5 black hearts, 43 coins, 12 keys, 10 bombs', () => {
    const s = parseRunSave(fakeSave([{ subtype: 5, maxRed: 4, red: 4, soul: 20, mask: 0b1111100000, coins: 43, keys: 12, bombs: 10 }]))!;
    expect(s.spirit).toEqual(['soul', 'soul', 'soul', 'soul', 'soul', 'black', 'black', 'black', 'black', 'black']);
    expect(s).toMatchObject({ containers: 2, red: 4, spiritHalves: 20, coins: 43, keys: 12, bombs: 10 });
  });

  it("reads Isaac's start, where the word before the subtype is not -1 and the third counter is his bomb", () => {
    const s = parseRunSave(fakeSave([{ subtype: 0, maxRed: 6, red: 6, soul: 0, mask: 0, bombs: 1, lead: 1 }], '1W0N 4403'))!;
    expect(s).toMatchObject({ seed: '1W0N 4403', character: 0, containers: 3, red: 6, coins: 0, keys: 0, bombs: 1 });
  });

  it('keeps a half heart on the last soul slot and mixed colours in order', () => {
    const s = parseRunSave(fakeSave([{ subtype: 4, maxRed: 0, red: 0, soul: 5, mask: 0b010 }]))!;
    expect(s.spirit).toEqual(['soul', 'black', 'soul']);
    expect(s.spiritHalves).toBe(5);
  });

  it('does not trust an eternal field that is not 0 or 1', () => {
    expect(parseRunSave(fakeSave([{ subtype: 0, maxRed: 6, red: 6, soul: 0, mask: 0, eternal: 1 }]))!.eternal).toBe(1);
    expect(parseRunSave(fakeSave([{ subtype: 0, maxRed: 6, red: 6, soul: 0, mask: 0, eternal: 7 }]))!.eternal).toBeNull();
  });

  it('returns null for another file type, no block, an impossible block, or two blocks', () => {
    const good = { subtype: 5, maxRed: 4, red: 4, soul: 0, mask: 0 };
    expect(parseRunSave(new TextEncoder().encode('ISAACNGSAVE06R  not a run save'))).toBeNull();
    expect(parseRunSave(fakeSave([]))).toBeNull();
    expect(parseRunSave(fakeSave([{ ...good, red: 6 }]))).toBeNull(); // more red than containers
    expect(parseRunSave(fakeSave([{ ...good, soul: 22 }]))).toBeNull(); // past the 12-heart cap
    expect(parseRunSave(fakeSave([{ ...good, coins: 2000 }]))).toBeNull();
    expect(parseRunSave(fakeSave([good, good]))).toBeNull();
  });

  it('is not fooled by runs of 1.0 floats and zeros, which real saves contain', () => {
    const buf = fakeSave([{ subtype: 5, maxRed: 4, red: 4, soul: 0, mask: 0 }], 'KMBR 0ZHY', 601);
    const view = new DataView(buf.buffer);
    // 1.0, 1.0, 1.0, 1.0 followed by zeros: fits the block's shape if the lead-in and position are not bounded
    for (let k = 0; k < 4; k++) view.setFloat32(100 + k * 4, 1, true);
    buf.fill(0, 116, 116 + 60);
    expect(parseRunSave(buf)).toMatchObject({ character: 5, containers: 2 });
  });
});

describe('applySave', () => {
  const start = (subtype = 5): Snapshot =>
    [
      { kind: 'newRun', seed: 'KMBR 0ZHY' } as const,
      { kind: 'character', subtype } as const,
      { kind: 'floor', stage: 1, alt: 0 } as const,
    ].reduce(applyLog, emptySnapshot());
  const save = (over: Partial<RunSave> = {}): RunSave => ({
    seed: 'KMBR 0ZHY', character: 5, containers: 2, red: 4, spirit: ['soul', 'black'], spiritHalves: 3, eternal: 0,
    coins: 7, keys: 2, bombs: 1, ...over,
  });

  it('sets health and pickups to the save, replacing whatever was tracked', () => {
    let s = applyManual(start(), { type: 'damage', halves: 3 });
    s = applyManual(s, { type: 'consumable', kind: 'coins', delta: 5 });
    const state = replay(applySave(s, save(), 111).run);
    expect(state.health).toMatchObject({ containers: 2, red: 4, spirit: ['soul', 'black'], soul: 2, black: 1 });
    expect([state.coins, state.keys, state.bombs]).toEqual([7, 2, 1]);
    expect(state.syncedFloor).toEqual({ stage: 1, alt: 0 });
  });

  it('this is the reported case: hearts picked up in game turn Whore of Babylon off at the next floor', () => {
    let s = applyLog(start(), { kind: 'item', id: 122, name: 'Whore of Babylon' });
    s = applyManual(s, { type: 'damage', halves: 2 }); // tracker: one heart, Whore on
    expect(replay(s.run).health.red).toBe(2);
    s = applyLog(s, { kind: 'floor', stage: 2, alt: 0 });
    expect(replay(applySave(s, save({ spirit: [], spiritHalves: 0 }), 222).run).health.red).toBe(4);
  });

  it('later manual entries apply on top of the sync', () => {
    const s = applyManual(applySave(start(), save(), 111), { type: 'damage', halves: 1 });
    expect(replay(s.run).health).toMatchObject({ spiritHalves: 2, red: 4 });
  });

  it('ignores a save from another run, or one with no seed', () => {
    const s = start();
    expect(applySave(s, save({ seed: 'AAAA BBBB' }), 111)).toBe(s);
    expect(applySave(s, save({ seed: null }), 111)).toBe(s);
  });

  it('applies the same save only once (server restart)', () => {
    const once = applySave(start(), save(), 111);
    const later = applyManual(once, { type: 'damage', halves: 3 });
    expect(applySave(later, save(), 111)).toBe(later);
    expect(applySave(later, save(), 222)).not.toBe(later); // a newer write is a new reading
  });

  it('keeps the tracked eternal heart when the save does not give one', () => {
    const s = applyManual(start(), { type: 'heart', kind: 'eternal', halves: 1 });
    expect(replay(applySave(s, save({ eternal: null }), 111).run).health.eternal).toBe(1);
    expect(replay(applySave(s, save({ eternal: 0 }), 111).run).health.eternal).toBe(0);
  });

  it('picks up a mid-run character change from the save', () => {
    const s = applySave(start(8), save({ character: 11, containers: 1, red: 2, spirit: [], spiritHalves: 0 }), 111);
    const state = replay(s.run);
    expect(state.character).toBe(11);
    expect(state.health).toMatchObject({ containers: 1, red: 2 });
  });

  it('is not something Undo removes', () => {
    expect(lastManual(applySave(start(), save(), 111))).toBeUndefined();
  });

  it('still obeys character health rules (The Lost has none)', () => {
    const s = applySave(start(10), save({ character: 10 }), 111);
    expect(replay(s.run).health).toMatchObject({ containers: 0, red: 0, spiritHalves: 0 });
  });
});

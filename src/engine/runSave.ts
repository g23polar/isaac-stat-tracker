import type { SpiritKind } from './types';

/**
 * In-progress run save (gamestateN.dat, magic ISAACNG_GSR0018). The game rewrites it once per floor, when the
 * floor starts, so it gives an exact health/pickup reading at that moment (not per room).
 *
 * Only the player block is read. It has no fixed offset (the file's size changes with the floor), so it is found
 * by shape, as little-endian i32/f32 words:
 *   A, x, y, A, ?, subtype, subtype, maxRed, red, soul, blackMask, eternal?, ?, coins, keys, bombs
 * where A is the same value twice (84 in every save seen), x/y is the player position, heart values are in
 * halves, `soul` counts soul and black hearts together and bit i of `blackMask` marks slot i of that row as black.
 * Seen in 23 saves: Eve (22, one mid-run with 5 soul + 5 black hearts, confirmed by the player) and Isaac (1).
 * The word read as `eternal` was 0 in all of them: that reading is a guess and is only trusted when it is 0 or 1.
 * The seed is the "XXXX XXXX" text near the end of the file.
 */
export interface RunSave {
  seed: string | null;
  character: number;
  containers: number; // whole red heart containers
  red: number; // halves
  spirit: SpiritKind[]; // soul/black hearts, left to right
  spiritHalves: number;
  eternal: number | null; // null when the field doesn't look like an eternal heart count
  coins: number;
  keys: number;
  bombs: number;
}

const MAGIC = 'ISAACNG_GSR';
const MAX_HALVES = 24;
const inRange = (v: number, lo: number, hi: number) => Number.isInteger(v) && v >= lo && v <= hi;
/** Room coordinates. The lower bound also rejects runs of 1.0 floats elsewhere in the file that otherwise fit. */
const isPosition = (v: number) => Number.isFinite(v) && v >= 20 && v <= 5000;
/** Upper bound for the repeated lead-in word (84 in every save seen): a small integer, not a float's bit pattern. */
const MAX_LEAD = 100_000;

/** Returns null unless exactly one player block is found: a wrong reading is worse than none. */
export function parseRunSave(buf: Uint8Array): RunSave | null {
  const latin1 = new TextDecoder('latin1');
  if (latin1.decode(buf.subarray(0, MAGIC.length)) !== MAGIC) return null;
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const i32 = (o: number) => view.getInt32(o, true);

  let found: RunSave | null = null;
  // `o` is the offset of the first subtype word; 16 bytes of lead-in before it, 40 bytes of fields after.
  for (let o = 20; o + 44 <= buf.length; o++) {
    const subtype = i32(o);
    if (!inRange(subtype, 0, 12) || i32(o + 4) !== subtype) continue;
    const a = i32(o - 20);
    if (a <= 0 || a > MAX_LEAD || i32(o - 8) !== a) continue;
    if (!isPosition(view.getFloat32(o - 16, true)) || !isPosition(view.getFloat32(o - 12, true))) continue;
    const [maxRed, red, soul, mask, eternal, , coins, keys, bombs] = Array.from({ length: 9 }, (_, k) => i32(o + 8 + k * 4));
    if (!inRange(maxRed, 0, MAX_HALVES) || maxRed % 2 || !inRange(red, 0, maxRed)) continue;
    if (!inRange(soul, 0, MAX_HALVES - maxRed) || mask < 0 || mask >= 1 << Math.ceil(soul / 2)) continue;
    if (![coins, keys, bombs].every((v) => inRange(v, 0, 99))) continue;
    if (found) return null; // ambiguous
    found = {
      seed: null,
      character: subtype,
      containers: maxRed / 2,
      red,
      spirit: Array.from({ length: Math.ceil(soul / 2) }, (_, slot) => ((mask >> slot) & 1 ? 'black' : 'soul')),
      spiritHalves: soul,
      eternal: eternal === 0 || eternal === 1 ? eternal : null,
      coins,
      keys,
      bombs,
    };
  }
  if (!found) return null;
  const tail = latin1.decode(buf.subarray(Math.max(0, buf.length - 400)));
  const seeds = tail.match(/[A-Z0-9]{4} [A-Z0-9]{4}/g);
  return { ...found, seed: seeds ? seeds[seeds.length - 1] : null };
}

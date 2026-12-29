import { describe, expect, it } from 'vitest';
import { parseAchievements, parseCollection } from './saveFile';

function chunk(type: number, size: number, count: number, data: number[]) {
  const head = new Uint8Array(12);
  const v = new DataView(head.buffer);
  v.setUint32(0, type, true);
  v.setUint32(4, size, true);
  v.setUint32(8, count, true);
  return [...head, ...data];
}

/** Mirrors the real layout: chunks 1–3 sized by `size`, chunk 4 one byte per id despite size = 4 × count. */
function save(flags: number[], achievements = [0, 1, 0]) {
  const magic = [...new TextEncoder().encode('ISAACNGSAVE06R  '), 0, 0, 0, 0];
  return new Uint8Array([
    ...magic,
    ...chunk(1, achievements.length, achievements.length, achievements),
    ...chunk(2, 8, 2, [5, 0, 0, 0, 7, 0, 0, 0]),
    ...chunk(3, 4, 1, [9, 0, 0, 0]),
    ...chunk(4, flags.length * 4, flags.length, flags),
    ...chunk(5, 4, 1, [0, 0, 0, 0]),
  ]);
}

describe('parseCollection', () => {
  it('returns collected item ids, skipping id 0', () => {
    expect(parseCollection(save([1, 1, 0, 1, 0]))).toEqual([1, 3]);
  });

  it('rejects files that are not Rebirth saves', () => {
    expect(() => parseCollection(new Uint8Array(64))).toThrow('not a Rebirth save');
  });

  it('rejects a truncated collectibles chunk', () => {
    // Drop chunk 5 (16 bytes) and the last 2 flag bytes of chunk 4.
    expect(() => parseCollection(save([0, 1, 1, 1]).subarray(0, -18))).toThrow('truncated');
  });
});

describe('parseAchievements', () => {
  it('reads chunk 1 flags as achievement ids', () => {
    expect(parseAchievements(save([0, 1], [0, 1, 0, 1, 1]))).toEqual([1, 3, 4]);
  });

  it('still finds the collection after a differently sized achievements chunk', () => {
    expect(parseCollection(save([0, 0, 1], [0, 1, 1, 1, 1, 1, 1]))).toEqual([2]);
  });
});

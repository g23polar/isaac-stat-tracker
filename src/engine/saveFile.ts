/**
 * Rebirth persistent save (persistentgamedataN.dat): 16-byte magic, 4-byte checksum, then chunks of
 * [type u32][size u32][count u32][data].
 *   chunk 1: achievements, one byte per id (0 unused)
 *   chunk 4: collected items, one byte per item id (0 unused). Its size field claims 4 bytes per entry,
 *            but the data is 1 byte each, so flag chunks are read by count.
 */
const MAGIC = 'ISAACNGSAVE06R';
const ACHIEVEMENTS = 1;
const COLLECTIBLES = 4;
const NAMES: Record<number, string> = { [ACHIEVEMENTS]: 'achievements', [COLLECTIBLES]: 'collectibles' };

function flagChunk(buf: Uint8Array, wanted: number): number[] {
  const text = new TextDecoder('latin1').decode(buf.subarray(0, MAGIC.length));
  if (text !== MAGIC) throw new Error('not a Rebirth save file');
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let o = 0x14;
  while (o + 12 <= buf.length) {
    const type = view.getUint32(o, true);
    const size = view.getUint32(o + 4, true);
    const count = view.getUint32(o + 8, true);
    if (type === wanted) {
      if (o + 12 + count > buf.length) throw new Error(`truncated ${NAMES[wanted]} chunk`);
      const flags = buf.subarray(o + 12, o + 12 + count);
      const ids: number[] = [];
      for (let id = 1; id < count; id++) if (flags[id]) ids.push(id);
      return ids;
    }
    if (type === 0 || type > COLLECTIBLES) break;
    o += 12 + size;
  }
  throw new Error(`${NAMES[wanted]} chunk not found`);
}

export const parseCollection = (buf: Uint8Array) => flagChunk(buf, COLLECTIBLES);
export const parseAchievements = (buf: Uint8Array) => flagChunk(buf, ACHIEVEMENTS);

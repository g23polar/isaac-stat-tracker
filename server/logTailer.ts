import { closeSync, openSync, readSync, statSync } from 'node:fs';

/**
 * Where we are in a log file. `tail` is the bytes just before `offset`: the game rewrites log.txt on
 * every launch, and its first lines are identical each time, so the head can't identify a session.
 */
export interface TailCursor {
  offset: number;
  tail: string;
}

const FINGERPRINT_BYTES = 128;

function readRange(path: string, start: number, end: number): Buffer {
  const fd = openSync(path, 'r');
  try {
    const buf = Buffer.alloc(end - start);
    readSync(fd, buf, 0, buf.length, start);
    return buf;
  } finally {
    closeSync(fd);
  }
}

const fingerprint = (path: string, offset: number) =>
  readRange(path, Math.max(0, offset - FINGERPRINT_BYTES), offset).toString('latin1');

/**
 * Read complete new lines since `cursor`. Restarts from 0 when the file was replaced or truncated.
 * A trailing partial line is left unread until its newline arrives.
 */
export function readNewLines(path: string, cursor: TailCursor | null): { lines: string[]; cursor: TailCursor } | null {
  let size: number;
  try {
    size = statSync(path).size;
  } catch {
    return null; // game never launched / log missing
  }
  const sameFile = cursor !== null && size >= cursor.offset && fingerprint(path, cursor.offset) === cursor.tail;
  const start = sameFile ? cursor.offset : 0;
  const unchanged = { lines: [], cursor: { offset: start, tail: fingerprint(path, start) } };
  if (size === start) return unchanged;

  const chunk = readRange(path, start, size);
  const lastNewline = chunk.lastIndexOf(0x0a);
  if (lastNewline < 0) return unchanged;
  const offset = start + lastNewline + 1;
  return {
    lines: chunk.subarray(0, lastNewline).toString('utf8').split(/\r?\n/),
    cursor: { offset, tail: fingerprint(path, offset) },
  };
}

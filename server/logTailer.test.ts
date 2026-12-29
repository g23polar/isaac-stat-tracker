import { appendFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readNewLines } from './logTailer';

const tmpLog = () => join(mkdtempSync(join(tmpdir(), 'isaac-')), 'log.txt');

describe('readNewLines', () => {
  it('returns null when the log does not exist', () => {
    expect(readNewLines('/nonexistent/log.txt', null)).toBeNull();
  });

  it('reads complete lines and resumes from the cursor', () => {
    const p = tmpLog();
    writeFileSync(p, 'a\nb\n');
    const first = readNewLines(p, null)!;
    expect(first.lines).toEqual(['a', 'b']);
    appendFileSync(p, 'c\n');
    expect(readNewLines(p, first.cursor)!.lines).toEqual(['c']);
  });

  it('holds back a partial trailing line until it completes', () => {
    const p = tmpLog();
    writeFileSync(p, 'a\npar');
    const r1 = readNewLines(p, null)!;
    expect(r1.lines).toEqual(['a']);
    appendFileSync(p, 'tial\n');
    expect(readNewLines(p, r1.cursor)!.lines).toEqual(['partial']);
  });

  it('starts over when the game rewrites the log', () => {
    const p = tmpLog();
    writeFileSync(p, 'old session line one\nold two\n');
    const r1 = readNewLines(p, null)!;
    writeFileSync(p, 'new session\n');
    expect(readNewLines(p, r1.cursor)!.lines).toEqual(['new session']);
  });

  it('starts over when a new log is longer than the old offset', () => {
    const p = tmpLog();
    writeFileSync(p, 'AAAA\n');
    const r1 = readNewLines(p, null)!;
    writeFileSync(p, 'BBBB\nCCCC\n');
    expect(readNewLines(p, r1.cursor)!.lines).toEqual(['BBBB', 'CCCC']);
  });
});

describe('readNewLines with identical session headers', () => {
  it('detects a new session even when it shares the old header and outgrows the old offset', () => {
    const p = tmpLog();
    const header = 'OpenGL version 2.1\nBinding of Isaac: Rebirth v1.05\n';
    writeFileSync(p, header + 'old run\n');
    const r1 = readNewLines(p, null)!;
    writeFileSync(p, header + 'brand new session, longer\nmore\n');
    expect(readNewLines(p, r1.cursor)!.lines).toEqual([
      'OpenGL version 2.1', 'Binding of Isaac: Rebirth v1.05', 'brand new session, longer', 'more',
    ]);
  });
});

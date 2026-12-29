import { describe, expect, it } from 'vitest';
import { parseLines } from './logParser';
import { applyLog, applyManual, emptySnapshot, type Snapshot } from './runStore';

// Excerpt of a real Rebirth v1.05 log.txt
const LOG = `Binding of Isaac: Rebirth v1.05
RNG Start Seed: CKWE BN91 (495664974)
Initialized player with Variant 0 and Subtype 0
Level::Init m_Stage 1, m_AltStage 0 Seed 2358055895
Room 1.2(Start Room)
Adding collectible 40 (Kamikaze!)
Adding costume for 40 (Kamikaze!) which was added before and never removed.
RNG Start Seed: KJVL ZJ8J (1171903838)
Initialized player with Variant 0 and Subtype 0
Level::Init m_Stage 1, m_AltStage 0 Seed 2359210525
Adding collectible 210 (Gnawed Leaf)
Action PillCard Triggered
Adding collectible 14 (Roid Rage)
Level::Init m_Stage 2, m_AltStage 0 Seed 2987222023`;

const fold = (text: string, s: Snapshot = emptySnapshot()) => parseLines(text).reduce(applyLog, s);

describe('parseLines', () => {
  it('extracts only relevant events', () => {
    const ev = parseLines(LOG);
    expect(ev.map((e) => e.kind)).toEqual([
      'newRun', 'character', 'floor', 'item',
      'newRun', 'character', 'floor', 'item', 'pillOrCard', 'item', 'floor',
    ]);
    expect(ev[3]).toEqual({ kind: 'item', id: 40, name: 'Kamikaze!' });
    expect(ev[0]).toEqual({ kind: 'newRun', seed: 'CKWE BN91' });
  });

  it('handles CRLF and names with parentheses', () => {
    expect(parseLines('Adding collectible 245 (20/20)\r\nAdding collectible 1 (A (b))')).toEqual([
      { kind: 'item', id: 245, name: '20/20' },
      { kind: 'item', id: 1, name: 'A (b)' },
    ]);
  });
});

describe('run store', () => {
  it('keeps only the latest run', () => {
    const s = fold(LOG);
    expect(s.run.seed).toBe('KJVL ZJ8J');
    expect(s.run.events.filter((e) => e.type === 'item').map((e) => e.type === 'item' && e.id)).toEqual([210, 14]);
    expect(s.pendingPillCards).toBe(1);
  });

  it('appends items from a fresh log without a seed line (continued run)', () => {
    const s = fold('Adding collectible 1 (The Sad Onion)', fold(LOG));
    expect(s.run.seed).toBe('KJVL ZJ8J');
    expect(s.run.events.at(-1)).toMatchObject({ type: 'item', id: 1 });
  });

  it('identifying a pill clears a pending prompt, never below 0', () => {
    let s = fold(LOG);
    s = applyManual(s, { type: 'pill', id: 'tearsUp' });
    expect(s.pendingPillCards).toBe(0);
    s = applyManual(s, { type: 'card', id: 1 });
    expect(s.pendingPillCards).toBe(0);
    expect(s.run.events.at(-1)).toEqual({ type: 'card', id: 1 });
  });
});

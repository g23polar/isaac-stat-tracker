import type { LogEvent } from './logParser';
import { replay } from './run';
import type { RunSave } from './runSave';
import type { Run, RunEvent } from './types';

/** Everything the server persists and broadcasts. The client derives all stats from `run`. */
export interface Snapshot {
  run: Run;
  /** Pills/cards the log saw used that the player hasn't identified yet. */
  pendingPillCards: number;
}

export const emptySnapshot = (seed: string | null = null): Snapshot => ({
  run: { seed, character: 0, events: [] },
  pendingPillCards: 0,
});

/** Fold a log event into the snapshot. Items seen before any seed line (continued run) append to the current run. */
export function applyLog(s: Snapshot, e: LogEvent): Snapshot {
  switch (e.kind) {
    case 'newRun':
      return emptySnapshot(e.seed);
    case 'character':
      // The first line after the seed names the starting character; a later one is a mid-run change.
      if (s.run.events.length === 0) return { ...s, run: { ...s.run, character: e.subtype } };
      return push(s, { type: 'character', subtype: e.subtype });
    case 'item':
      return push(s, { type: 'item', id: e.id, name: e.name, source: 'log' });
    case 'floor':
      return push(s, { type: 'floor', stage: e.stage, alt: e.alt });
    case 'pillOrCard':
      return { ...s, pendingPillCards: s.pendingPillCards + 1 };
  }
}

/** Fold a manually entered event. Identifying a pill/card clears one pending prompt. */
export function applyManual(s: Snapshot, e: RunEvent): Snapshot {
  const next = push(s, e);
  if (e.type === 'pill' || e.type === 'card')
    return { ...next, pendingPillCards: Math.max(0, next.pendingPillCards - 1) };
  return next;
}

/**
 * Fold a reading of the game's run save. It is ignored unless it belongs to this run (same seed) and has not been applied before (`at` is the save's mtime, so a server restart does not replay it over
 * later manual entries).
 */
export function applySave(s: Snapshot, save: RunSave, at: number): Snapshot {
  if (!save.seed || save.seed !== s.run.seed) return s;
  if (s.run.events.some((e) => e.type === 'sync' && e.at === at)) return s;
  const { seed: _seed, character, ...values } = save;
  // The save also reveals a mid-run character change (Lazarus II, Black Judas) the log may not report.
  const changed = character !== replay(s.run).character;
  const next = changed ? push(s, { type: 'character', subtype: character }) : s;
  return push(next, { type: 'sync', at, ...values });
}

/** Entries the player made by hand; the log's own lines (items it saw, floors, character) are not undoable. */
export const isManual = (e: RunEvent) =>
  e.type === 'item' ? e.source === 'manual' : e.type !== 'floor' && e.type !== 'character' && e.type !== 'sync';

const lastManualIndex = (s: Snapshot) => {
  for (let i = s.run.events.length - 1; i >= 0; i--) if (isManual(s.run.events[i])) return i;
  return -1;
};

export const lastManual = (s: Snapshot): RunEvent | undefined => s.run.events[lastManualIndex(s)];

/** Remove the most recent manual entry. Undoing a pill/card puts its "which one?" prompt back. */
export function undoManual(s: Snapshot): Snapshot {
  const i = lastManualIndex(s);
  if (i < 0) return s;
  const e = s.run.events[i];
  return {
    run: { ...s.run, events: s.run.events.filter((_, j) => j !== i) },
    pendingPillCards: s.pendingPillCards + (e.type === 'pill' || e.type === 'card' ? 1 : 0),
  };
}

const push = (s: Snapshot, e: RunEvent): Snapshot => ({
  ...s,
  run: { ...s.run, events: [...s.run.events, e] },
});

import type { Stats } from '../engine/types';
import { ROWS } from './render';

/** How long a stat change stays on screen. */
export const DELTA_MS = 3000;

export type StatKey = (typeof ROWS)[number]['key'];
/** Recent change per stat: the amount and when it stops being shown. */
export type Deltas = Partial<Record<StatKey, { amount: number; until: number }>>;

const SHORT: Partial<Record<StatKey, string>> = {
  damage: 'DMG', tearsPerSecond: 'TEARS', range: 'RANGE', shotSpeed: 'SHOT', speed: 'SPEED', luck: 'LUCK',
};
const EPS = 1e-9;
const signed = (n: number) => `${n > 0 ? '+' : '−'}${Math.abs(n).toFixed(2)}`;

/** Merge the changes between two stat sets into `deltas`. A second change inside the window adds up. */
export function trackDeltas(deltas: Deltas, prev: Stats | null, next: Stats, now: number): Deltas {
  const out: Deltas = {};
  for (const r of ROWS) {
    const live = deltas[r.key] && deltas[r.key]!.until > now ? deltas[r.key]! : undefined;
    const change = prev ? r.num(next) - r.num(prev) : 0;
    if (Math.abs(change) > EPS) {
      const amount = (live?.amount ?? 0) + change;
      if (Math.abs(amount) > EPS) out[r.key] = { amount, until: now + DELTA_MS };
    } else if (live) out[r.key] = live;
  }
  return out;
}

export interface OverlayView {
  stats: Stats;
  deltas: Deltas;
  now: number;
  whore: boolean;
  live: boolean;
}

export function renderOverlay({ stats, deltas, now, whore, live }: OverlayView): string {
  const rows = ROWS.map((r) => {
    const d = deltas[r.key];
    const delta = d && d.until > now ? `<span class="delta ${d.amount > 0 ? 'up' : 'down'}">${signed(d.amount)}</span>` : '';
    return `<div class="row" data-stat="${r.key}"><span class="label">${SHORT[r.key] ?? r.label}</span><span class="value">${r.value(stats)}</span>${delta}</div>`;
  }).join('');
  const tags = [
    stats.flight ? '<span class="tag">Flight</span>' : '',
    whore ? '<span class="tag hot">Whore of Babylon</span>' : '',
    live ? '' : '<span class="tag off">disconnected</span>',
  ].join('');
  return `${rows}<div class="tags">${tags}</div>`;
}

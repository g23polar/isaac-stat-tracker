import { describe, expect, it } from 'vitest';
import { ISAAC_START } from '../engine/run';
import { computeStats } from '../engine/stats';
import type { Stats } from '../engine/types';
import { DELTA_MS, renderOverlay, trackDeltas } from './overlay';

const base = computeStats(ISAAC_START);
const view = (over: Partial<Parameters<typeof renderOverlay>[0]> = {}) =>
  renderOverlay({ stats: base, deltas: {}, now: 1000, whore: false, live: true, ...over });
const rowOf = (html: string, key: string) => html.match(new RegExp(`<div class="row" data-stat="${key}">.*?</div>`))![0];

describe('renderOverlay', () => {
  it('shows the six stats in order with the main page formatting', () => {
    const html = view();
    expect([...html.matchAll(/data-stat="(\w+)"/g)].map((m) => m[1])).toEqual([
      'damage', 'tearsPerSecond', 'range', 'shotSpeed', 'speed', 'luck',
    ]);
    expect(rowOf(html, 'damage')).toContain('>3.50<');
    expect(rowOf(html, 'tearsPerSecond')).toContain('>2.73<');
    expect(rowOf(html, 'range')).toContain('>23.75<');
    expect(rowOf(html, 'luck')).toContain('>0<');
  });

  it('shows no deltas or tags by default', () => {
    const html = view();
    expect(html).not.toContain('class="delta');
    expect(html).not.toContain('<span class="tag');
  });

  it('shows a delta only on the stat that changed, coloured by direction', () => {
    const html = view({ deltas: { damage: { amount: 1.69, until: 2000 }, speed: { amount: -0.2, until: 2000 } } });
    expect(rowOf(html, 'damage')).toContain('<span class="delta up">+1.69</span>');
    expect(rowOf(html, 'speed')).toContain('<span class="delta down">−0.20</span>');
    expect(rowOf(html, 'range')).not.toContain('delta');
  });

  it('hides a delta once it has expired', () => {
    expect(view({ deltas: { damage: { amount: 1, until: 999 } } })).not.toContain('class="delta');
  });

  it('tags flight, Whore of Babylon and a dropped connection', () => {
    expect(view({ stats: { ...base, flight: true } })).toContain('<span class="tag">Flight</span>');
    expect(view({ whore: true })).toContain('Whore of Babylon');
    expect(view({ live: false })).toContain('disconnected');
  });
});

describe('trackDeltas', () => {
  const with_ = (over: Partial<Stats>): Stats => ({ ...base, ...over });

  it('records nothing on the first message', () => {
    expect(trackDeltas({}, null, base, 0)).toEqual({});
  });

  it('records each changed stat with an expiry', () => {
    const d = trackDeltas({}, base, with_({ damage: 5, speed: 0.8 }), 100);
    expect(d.damage).toEqual({ amount: 1.5, until: 100 + DELTA_MS });
    expect(d.speed!.amount).toBeCloseTo(-0.2, 9);
    expect(d.range).toBeUndefined();
  });

  it('adds a second change inside the window to the first', () => {
    const a = trackDeltas({}, base, with_({ damage: 5 }), 100);
    const b = trackDeltas(a, with_({ damage: 5 }), with_({ damage: 6 }), 500);
    expect(b.damage).toEqual({ amount: 2.5, until: 500 + DELTA_MS });
  });

  it('keeps a live delta when another stat changes, and drops an expired one', () => {
    const a = trackDeltas({}, base, with_({ damage: 5 }), 100);
    const later = trackDeltas(a, with_({ damage: 5 }), with_({ damage: 5, luck: 1 }), 600);
    expect(later.damage).toEqual(a.damage);
    expect(later.luck!.amount).toBe(1);
    const expired = trackDeltas(a, with_({ damage: 5 }), with_({ damage: 5, luck: 1 }), 100 + DELTA_MS + 1);
    expect(expired.damage).toBeUndefined();
  });

  it('cancels out when a change is reverted inside the window (undo)', () => {
    const a = trackDeltas({}, base, with_({ damage: 5 }), 100);
    expect(trackDeltas(a, with_({ damage: 5 }), base, 200).damage).toBeUndefined();
  });
});

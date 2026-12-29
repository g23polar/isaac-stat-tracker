import { CARDS, ITEMS, PILLS, TRINKETS } from '../engine/catalog';
import type { RunEvent } from '../engine/types';

export type Kind = 'item' | 'pill' | 'card' | 'trinket';

export interface Entry {
  kind: Kind;
  name: string;
  sub: string;
  hay: string;
  event: RunEvent;
}

const ENTRIES: Entry[] = [
  ...ITEMS.map((i): Entry => ({
    kind: 'item',
    name: i.name,
    sub: `#${i.id} · ${i.kind} · ${i.pickup}`,
    hay: `${i.name} ${i.id}`.toLowerCase(),
    event: { type: 'item', id: i.id, name: i.name, source: 'manual' },
  })),
  ...PILLS.map((p): Entry => ({
    kind: 'pill',
    name: p.name,
    sub: 'pill',
    hay: p.name.toLowerCase(),
    event: { type: 'pill', id: p.id },
  })),
  ...CARDS.map((c): Entry => ({
    kind: 'card',
    name: c.name,
    sub: c.pickup || 'card',
    hay: c.name.toLowerCase(),
    event: { type: 'card', id: c.id },
  })),
  ...TRINKETS.map((t): Entry => ({
    kind: 'trinket',
    name: t.name,
    sub: `trinket · ${t.pickup}`,
    hay: t.name.toLowerCase(),
    event: { type: 'trinket', id: t.id },
  })),
];

/** Prefix matches first, then word-prefix, then substring; exact item number wins outright. */
export function search(query: string, filter: Kind | 'all', limit = 12): Entry[] {
  const q = query.trim().toLowerCase().replace(/^#/, '');
  const pool = filter === 'all' ? ENTRIES : ENTRIES.filter((e) => e.kind === filter);
  if (!q) return [];
  const score = (e: Entry) => {
    if (e.kind === 'item' && /^\d+$/.test(q)) return e.event.type === 'item' && e.event.id === +q ? 0 : 9;
    const n = e.name.toLowerCase();
    if (n === q) return 0;
    if (n.startsWith(q) || n.replace(/^the /, '').startsWith(q)) return 1;
    if (n.split(/[\s\-']/).some((w) => w.startsWith(q))) return 2;
    if (e.hay.includes(q)) return 3;
    return 9;
  };
  return pool
    .map((e) => ({ e, s: score(e) }))
    .filter((x) => x.s < 9)
    .sort((a, b) => a.s - b.s || a.e.name.localeCompare(b.e.name))
    .slice(0, limit)
    .map((x) => x.e);
}

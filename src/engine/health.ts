import type { Health, SpiritKind } from './types';

export const MAX_HEARTS = 12;
/** Soul hearts a devil deal costs when there are no red heart containers to pay with. */
export const DEAL_SOUL_PRICE = 6; // halves

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Halves held by slot `i` of the soul/black row: every heart is full except possibly the last. */
const slotHalves = (h: Pick<Health, 'spirit' | 'spiritHalves'>, i: number) =>
  i === h.spirit.length - 1 && h.spiritHalves % 2 === 1 ? 1 : 2;

/** Build a health value. `spirit` lists soul/black hearts left to right; `half` makes the last one a half heart. */
export function makeHealth(containers: number, red = containers * 2, spirit: SpiritKind[] = [], half = false, eternal = 0): Health {
  return normalize({ containers, red, spirit, spiritHalves: spirit.length * 2 - (half && spirit.length ? 1 : 0), soul: 0, black: 0, eternal });
}

/**
 * Enforce game invariants: ≤ 12 containers, red ≤ containers, total hearts ≤ 12 (soul/black hearts past the cap
 * are dropped from the right). Also recomputes the derived `soul` / `black` totals.
 */
export function normalize(h: Health): Health {
  const containers = clamp(h.containers, 0, MAX_HEARTS);
  const red = clamp(h.red, 0, containers * 2);
  const spiritHalves = clamp(h.spiritHalves, 0, (MAX_HEARTS - containers) * 2);
  const spirit = h.spirit.slice(0, Math.ceil(spiritHalves / 2));
  const row = { spirit, spiritHalves };
  let soul = 0;
  let black = 0;
  spirit.forEach((kind, i) => (kind === 'black' ? (black += slotHalves(row, i)) : (soul += slotHalves(row, i))));
  return { containers, red, spirit, spiritHalves, soul, black, eternal: clamp(h.eternal, 0, 1) };
}

/**
 * Pick up soul or black hearts. They go on the right-hand end of the row. A soul heart first tops up a trailing
 * half heart, which keeps its colour. A black heart turns every heart it touches black, including a trailing half
 * soul heart (the game stores black hearts as a mask over the soul-heart row).
 */
export function addSpirit(h: Health, kind: SpiritKind, halves: number): Health {
  const total = clamp(h.spiritHalves + halves, 0, (MAX_HEARTS - h.containers) * 2);
  const spirit = [...h.spirit];
  const slots = Math.ceil(total / 2);
  if (kind === 'black') for (let i = Math.floor(h.spiritHalves / 2); i < slots; i++) spirit[i] = 'black';
  while (spirit.length < slots) spirit.push(kind);
  return normalize({ ...h, spirit, spiritHalves: total });
}

/** Remove soul/black halves from the right-hand end. */
export const loseSpirit = (h: Health, halves: number): Health =>
  normalize({ ...h, spiritHalves: Math.max(0, h.spiritHalves - halves) });

/** Two eternal hearts merge into a filled container. */
export function addEternal(h: Health, n: number): Health {
  const total = h.eternal + n;
  if (total >= 2) return normalize({ ...h, eternal: total - 2, containers: h.containers + 1, red: h.red + 2 });
  return normalize({ ...h, eternal: total });
}

/** A held eternal heart becomes a filled container when a new floor starts. */
export const settleEternal = (h: Health): Health =>
  h.eternal ? normalize({ ...h, eternal: 0, containers: h.containers + 1, red: h.red + 2 }) : h;

/** Damage takes soul/black hearts first (rightmost first), then the eternal heart, then red hearts. */
export function takeDamage(h: Health, halves: number): Health {
  let left = halves;
  const fromSpirit = Math.min(h.spiritHalves, left);
  left -= fromSpirit;
  let eternal = h.eternal;
  if (eternal && left > 0) {
    eternal = 0;
    left--;
  }
  return normalize({ ...h, spiritHalves: h.spiritHalves - fromSpirit, eternal, red: Math.max(0, h.red - left) });
}

/** Devil deal: pay red heart containers, or 3 soul/black hearts when there are no containers. */
export function payDeal(h: Health, hearts: number): Health {
  if (h.containers > 0) return normalize({ ...h, containers: h.containers - hearts });
  return loseSpirit(h, DEAL_SOUL_PRICE);
}

export const EMPTY_HEALTH: Health = makeHealth(0);

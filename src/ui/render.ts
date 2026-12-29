import { characterBase, isKnownCharacter } from '../data/characterStats';
import { ACTIVE_USE_EFFECTS } from '../data/effects';
import { PILL_BY_ID } from '../data/pills';
import { CARD_BY_ID, ITEM_BY_ID, TRINKET_BY_ID, itemEffect, trinketEffect } from '../engine/catalog';
import { trinketSlots } from '../engine/run';
import type { Snapshot } from '../engine/runStore';
import { computeStats, transformations, whoreActive } from '../engine/stats';
import type { Health, RunEvent, RunState, Stats } from '../engine/types';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ev = (e: RunEvent) => `data-ev='${esc(JSON.stringify(e))}'`;
const f2 = (n: number) => n.toFixed(2);

const STAGES = ['', 'Basement 1', 'Basement 2', 'Caves 1', 'Caves 2', 'Depths 1', 'Depths 2', 'Womb 1', 'Womb 2', 'Blue Womb', 'Sheol', 'Dark Room'];
const ALT_STAGES: Record<number, string> = { 1: 'Cellar 1', 2: 'Cellar 2', 3: 'Catacombs 1', 4: 'Catacombs 2', 5: 'Necropolis 1', 6: 'Necropolis 2', 7: 'Utero 1', 8: 'Utero 2', 10: 'Cathedral', 11: 'The Chest' };
export const floorName = (f: RunState['floor']) => (f ? (f.alt && ALT_STAGES[f.stage]) || STAGES[f.stage] || `Stage ${f.stage}` : '—');

export interface StatRow {
  key: keyof Stats;
  label: string;
  value: (s: Stats) => string;
  sub?: (s: Stats) => string;
  /** Lower is better for this stat (tear delay). */
  invert?: boolean;
  num: (s: Stats) => number;
}

export const ROWS: StatRow[] = [
  { key: 'damage', label: 'Damage', value: (s) => f2(s.damage), num: (s) => s.damage },
  { key: 'tearsPerSecond', label: 'Tears', value: (s) => f2(s.tearsPerSecond), sub: (s) => `/s · delay ${s.tearDelay}`, num: (s) => s.tearsPerSecond },
  { key: 'range', label: 'Range', value: (s) => f2(s.range), num: (s) => s.range },
  { key: 'shotSpeed', label: 'Shot speed', value: (s) => f2(s.shotSpeed), num: (s) => s.shotSpeed },
  { key: 'speed', label: 'Speed', value: (s) => f2(s.speed), num: (s) => s.speed },
  { key: 'luck', label: 'Luck', value: (s) => `${s.luck}`, num: (s) => s.luck },
];

function statTable(s: Stats, compare: Stats | null, flash: Set<string>) {
  return ROWS.map((r) => {
    const d = compare ? r.num(s) - r.num(compare) : 0;
    const delta = Math.abs(d) > 1e-9 ? `<span class="delta ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${f2(d)}</span>` : '';
    return `<div class="stat ${flash.has(r.key) ? 'flash' : ''}">
      <span class="label">${r.label}</span>
      <span class="value">${r.value(s)}${r.sub ? `<small>${r.sub(s)}</small>` : ''}</span>${delta}
    </div>`;
  }).join('');
}

export function renderStats(state: RunState, flash: Set<string>): string {
  const base = computeStats(state);
  const active = state.active !== null ? ITEM_BY_ID.get(state.active) : undefined;
  const useFx = state.active !== null ? ACTIVE_USE_EFFECTS[state.active] : undefined;
  const used = useFx ? computeStats(state, { useActive: true }) : null;

  const usePanel = !active
    ? `<p class="muted">No active item.</p>`
    : !used
      ? `<p class="muted"><b>${esc(active.name)}</b> has no stat effect on use.</p>`
      : `<div class="stats">${statTable(used, base, new Set())}</div>
         ${used.flight && !base.flight ? '<p class="tag">+ flight</p>' : ''}`;

  return `
    <div class="panel">
      <h2>Stats</h2>
      <div class="stats">${statTable(base, null, flash)}</div>
      <div class="flags">
        ${base.flight ? '<span class="tag">Flight</span>' : ''}
        ${whoreActive(state) ? '<span class="tag hot">Whore of Babylon active</span>' : ''}
      </div>
    </div>
    <div class="panel use">
      <h2>If you use ${active ? `<em>${esc(active.name)}</em>` : 'your active'}</h2>
      ${usePanel}
    </div>`;
}

function hearts(h: Health, none = 'no hearts'): string {
  const out: string[] = [];
  for (let i = 0; i < h.containers; i++) {
    const fill = Math.min(2, Math.max(0, h.red - i * 2));
    out.push(`<i class="heart red f${fill}"></i>`);
  }
  // Same order as the game's HUD: red containers, the eternal heart, then soul/black hearts as picked up.
  if (h.eternal) out.push('<i class="heart eternal f1"></i>');
  h.spirit.forEach((kind, i) => {
    const half = i === h.spirit.length - 1 && h.spiritHalves % 2 === 1;
    out.push(`<i class="heart ${kind} f${half ? 1 : 2}"></i>`);
  });
  return out.join('') || `<span class="muted">${none}</span>`;
}

const counter = (kind: 'coins' | 'bombs' | 'keys', label: string, value: number) => `
  <div class="counter">
    <span class="label">${label}</span>
    <button ${ev({ type: 'consumable', kind, delta: -1 })}>−</button>
    <span class="value">${String(value).padStart(2, '0')}</span>
    <button ${ev({ type: 'consumable', kind, delta: 1 })}>+</button>
    <button class="small" ${ev({ type: 'consumable', kind, delta: 5 })}>+5</button>
  </div>`;

export function renderHealth(state: RunState): string {
  const h = state.health;
  const dealTitle = h.containers > 0 ? 'Takes red heart containers' : 'No red containers: takes 3 soul/black hearts';
  return `
    <div class="panel">
      <h2>Health &amp; pickups</h2>
      <div class="hearts">${hearts(h, characterBase(state.character).hearts === 'none' ? 'no health: any hit kills' : undefined)}</div>
      <div class="btnrow">
        <span class="label">Pick up</span>
        <button ${ev({ type: 'heart', kind: 'red', halves: 1 })}>½ red</button>
        <button ${ev({ type: 'heart', kind: 'red', halves: 2 })}>red</button>
        <button ${ev({ type: 'heart', kind: 'red', halves: 4 })} title="Double heart: heals two red hearts">2× red</button>
        <button class="soul" ${ev({ type: 'heart', kind: 'soul', halves: 2 })}>soul</button>
        <button class="black" ${ev({ type: 'heart', kind: 'black', halves: 2 })}>black</button>
        <button class="eternal" ${ev({ type: 'heart', kind: 'eternal', halves: 1 })}>eternal</button>
      </div>
      <div class="btnrow">
        <span class="label">Lose</span>
        <button class="hurt" ${ev({ type: 'damage', halves: 1 })}>hit ½</button>
        <button class="hurt" ${ev({ type: 'damage', halves: 2 })}>hit 1</button>
        <button class="hurt" ${ev({ type: 'container', delta: -1 })}>−1 container</button>
        <button ${ev({ type: 'container', delta: 1 })}>+1 container</button>
      </div>
      <div class="btnrow">
        <span class="label">Devil deal</span>
        <button class="hurt" ${ev({ type: 'deal', hearts: 1 })} title="${dealTitle}">1 heart</button>
        <button class="hurt" ${ev({ type: 'deal', hearts: 2 })} title="${dealTitle}">2 hearts</button>
      </div>
      <p class="muted sync">${state.syncedFloor ? `Set from the game's save at the start of ${floorName(state.syncedFloor)}. Changes since then are yours to enter.` : 'Not yet set from the game\'s save (it is read at the start of each floor).'}</p>
      <div class="counters">
        ${counter('coins', 'Coins', state.coins)}
        ${counter('bombs', 'Bombs', state.bombs)}
        ${counter('keys', 'Keys', state.keys)}
      </div>
    </div>`;
}

const tip = (name: string, pickup: string, desc: string[], note?: string) =>
  esc([name, pickup && `"${pickup}"`, ...desc, note && `⚠ ${note}`].filter(Boolean).join('\n'));

function itemChip(id: number, count: number) {
  const i = ITEM_BY_ID.get(id)!;
  const note = itemEffect(id).note;
  return `<li class="chip ${note ? 'noted' : ''}" title="${tip(i.name, i.pickup, i.desc, note)}">
    <span class="id">${id}</span>${esc(i.name)}${count > 1 ? `<b>×${count}</b>` : ''}</li>`;
}

export function renderInventory(state: RunState): string {
  const counts = new Map<number, number>();
  for (const id of state.passives) counts.set(id, (counts.get(id) ?? 0) + 1);
  const active = state.active !== null ? ITEM_BY_ID.get(state.active) : undefined;
  const notes = [...new Set([...state.passives, ...(state.active !== null ? [state.active] : [])])]
    .map((id) => ({ id, note: itemEffect(id).note }))
    .filter((x) => x.note);
  const pillCounts = new Map<string, number>();
  for (const p of state.pills) pillCounts.set(p, (pillCounts.get(p) ?? 0) + 1);

  return `
    <div class="panel">
      <h2>Active</h2>
      ${active
        ? `<div class="active-item" title="${tip(active.name, active.pickup, active.desc)}"><span class="id">${active.id}</span>${esc(active.name)}<small>${esc(active.pickup)}</small></div>`
        : '<p class="muted">None</p>'}
      <h2>Passives <span class="count">${state.passives.length}</span></h2>
      <ul class="chips">${[...counts].map(([id, n]) => itemChip(id, n)).join('') || '<li class="muted">None yet</li>'}</ul>
      ${state.unknownItems.length ? `<p class="warn">Unknown item ids: ${state.unknownItems.map((u) => `${u.id} ${esc(u.name ?? '')}`).join(', ')}</p>` : ''}

      <h2>Trinkets <span class="count">${state.trinkets.length}/${trinketSlots(state)}</span></h2>
      <ul class="chips">${state.trinkets.map((id) => {
        const t = TRINKET_BY_ID.get(id)!;
        return `<li class="chip trinket" title="${tip(t.name, t.pickup, t.desc, trinketEffect(id).note)}">${esc(t.name)}
          <button class="x" ${ev({ type: 'dropTrinket', id })} title="Drop">×</button></li>`;
      }).join('') || '<li class="muted">None</li>'}</ul>

      <h2>Transformations</h2>
      <ul class="transforms">${transformations(state).map((t) => `
        <li class="${t.done ? 'done' : ''}" title="${esc(t.effect)}">
          <span>${t.name}</span><span class="pips">${'●'.repeat(Math.min(t.have, 3))}${'○'.repeat(Math.max(0, 3 - t.have))}</span>
        </li>`).join('')}</ul>

      <div class="two">
        <div><h2>Pills</h2><ul class="plain">${[...pillCounts].map(([p, n]) => `<li>${esc(PILL_BY_ID.get(p)?.name ?? p)}${n > 1 ? ` ×${n}` : ''}</li>`).join('') || '<li class="muted">None</li>'}</ul></div>
        <div><h2>Cards</h2><ul class="plain">${state.cards.map((c) => `<li>${esc(CARD_BY_ID.get(c)?.name ?? `#${c}`)}</li>`).join('') || '<li class="muted">None</li>'}</ul></div>
      </div>

      ${notes.length ? `<h2>Not fully modelled</h2><ul class="plain notes">${notes.map((n) => `<li><b>${esc(ITEM_BY_ID.get(n.id)!.name)}</b>: ${esc(n.note!)}</li>`).join('')}</ul>` : ''}
    </div>`;
}

export function renderRunInfo(snap: Snapshot, state: RunState, conn: { live: boolean; logFound: boolean; logPath: string }) {
  const char = characterBase(state.character);
  const charWarn = !isKnownCharacter(state.character)
    ? `<span class="warn">Unknown character ${state.character}: stats assume Isaac</span>`
    : char.note ? `<span class="warn">${esc(char.note)}</span>` : '';
  return `
    <span><b>Character</b> ${esc(isKnownCharacter(state.character) ? char.name : 'Isaac?')}</span>
    <span><b>Seed</b> ${esc(snap.run.seed ?? 'manual run')}</span>
    <span><b>Floor</b> ${floorName(state.floor)}</span>
    ${charWarn}
    <span class="conn ${conn.live ? (conn.logFound ? 'ok' : 'nolog') : 'off'}" title="${esc(conn.logPath)}">
      ${conn.live ? (conn.logFound ? 'watching log' : 'log not found: manual only') : 'disconnected'}
    </span>`;
}

/** Short name for an entry, used on the Undo button. */
export function describeEvent(e: RunEvent): string {
  switch (e.type) {
    case 'item': return ITEM_BY_ID.get(e.id)?.name ?? e.name ?? `item #${e.id}`;
    case 'trinket': return `trinket ${TRINKET_BY_ID.get(e.id)?.name ?? `#${e.id}`}`;
    case 'dropTrinket': return `dropping ${TRINKET_BY_ID.get(e.id)?.name ?? `trinket #${e.id}`}`;
    case 'pill': return `pill ${PILL_BY_ID.get(e.id)?.name ?? e.id}`;
    case 'card': return CARD_BY_ID.get(e.id)?.name ?? `card #${e.id}`;
    case 'heart': return e.kind === 'red' ? `${e.halves / 2} red heart pickup` : `${e.kind} heart pickup`;
    case 'damage': return `${e.halves / 2} heart of damage`;
    case 'container': return `${e.delta > 0 ? '+' : '−'}${Math.abs(e.delta)} container`;
    case 'deal': return `${e.hearts}-heart devil deal`;
    case 'consumable': return `${e.delta > 0 ? '+' : '−'}${Math.abs(e.delta)} ${e.kind}`;
    case 'floor': return 'floor change';
    case 'character': return 'character change';
    case 'sync': return 'sync from the game save';
  }
}

export function renderBanner(snap: Snapshot) {
  if (!snap.pendingPillCards) return '';
  const n = snap.pendingPillCards;
  return `<div class="banner">
    You used ${n > 1 ? `${n} pills/cards` : 'a pill or card'}. Which one? <em>Pick it below</em>
    <button class="ghost" data-action="dismiss">Dismiss</button>
  </div>`;
}

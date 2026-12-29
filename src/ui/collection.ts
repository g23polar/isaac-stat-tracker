import unlocksJson from '../data/unlocks.json';
import { CHARACTERS, GODHEAD_ACHIEVEMENT, MARKS } from '../data/characters';
import { ITEMS } from '../engine/catalog';
import type { Collection } from '../../server/plugin';

const UNLOCKS = unlocksJson as Record<string, { pool: string; unlock: string }>;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type CollectionTab = 'missing' | 'collected';

export function renderCollection(c: Collection, tab: CollectionTab): string {
  if (!c.found)
    return `<div class="panel"><h2>Collection</h2><p class="muted">${
      c.error ? `Couldn't read save file: ${esc(c.error)}` : 'Save file not found (Steam Cloud slot 1).'
    }</p></div>`;

  const have = new Set(c.ids);
  const missing = ITEMS.filter((i) => !have.has(i.id));
  const collected = ITEMS.filter((i) => have.has(i.id));
  const pct = Math.round((collected.length / ITEMS.length) * 100);

  const body =
    tab === 'missing'
      ? missing.length
        ? `<table class="coll-table">
            <thead><tr><th>#</th><th>Item</th><th>Type</th><th>Pool</th><th>How to unlock</th></tr></thead>
            <tbody>${missing.map((i) => {
              const u = UNLOCKS[i.id] ?? { pool: '', unlock: '' };
              return `<tr><td class="id">${i.id}</td><td>${esc(i.name)}<small>${esc(i.pickup)}</small></td>
                <td>${i.kind}</td><td>${esc(u.pool)}</td><td>${u.unlock ? esc(u.unlock) : '<span class="muted">available from the start</span>'}</td></tr>`;
            }).join('')}</tbody></table>`
        : '<p class="muted">Every item collected.</p>'
      : `<ul class="chips coll-chips">${collected
          .map((i) => `<li class="chip" title="${esc(`${i.name}\n"${i.pickup}"\n${UNLOCKS[i.id]?.pool ?? ''}`)}"><span class="id">${i.id}</span>${esc(i.name)}</li>`)
          .join('')}</ul>`;

  return `<div class="panel">
    <div class="coll-head">
      <h2>Collection <span class="count">${collected.length}/${ITEMS.length} · ${pct}%</span></h2>
      <div class="filters">
        <button data-coll-tab="missing" class="${tab === 'missing' ? 'on' : ''}">Missing (${missing.length})</button>
        <button data-coll-tab="collected" class="${tab === 'collected' ? 'on' : ''}">Collected (${collected.length})</button>
      </div>
    </div>
    <div class="coll-bar"><i style="width:${pct}%"></i></div>
    ${body}
    <p class="muted coll-src">From your save file; it refreshes whenever the game saves.</p>
  </div>`;
}

export function renderCharacters(c: Collection): string {
  if (!c.found) return '';
  const got = new Set(c.achievements);
  const unlocked = CHARACTERS.filter((ch) => !ch.unlock || got.has(ch.unlock.id));
  const marksDone = CHARACTERS.flatMap((ch) => ch.marks).filter(([id]) => got.has(id)).length;
  const marksTotal = CHARACTERS.length * MARKS.length;

  const rows = CHARACTERS.map((ch) => {
    const locked = ch.unlock !== null && !got.has(ch.unlock.id);
    const done = ch.marks.filter(([id]) => got.has(id)).length;
    const cells = ch.marks
      .map(([id, reward], i) => {
        const has = got.has(id);
        return `<td class="mark ${has ? 'done' : ''}" title="${esc(`${MARKS[i]} with ${ch.name} → ${reward}${has ? ' (done)' : ''}`)}">
          <span class="tick">${has ? '✓' : ''}</span><small>${esc(reward)}</small></td>`;
      })
      .join('');
    return `<tr class="${locked ? 'locked' : ''}">
      <th>${esc(ch.name)}<small>${locked ? `🔒 ${esc(ch.unlock!.how)}` : `${done}/${MARKS.length} marks`}</small></th>${cells}</tr>`;
  }).join('');

  return `<div class="panel">
    <div class="coll-head">
      <h2>Characters <span class="count">${unlocked.length}/${CHARACTERS.length} unlocked · ${marksDone}/${marksTotal} marks</span></h2>
    </div>
    <div class="coll-bar"><i style="width:${Math.round((marksDone / marksTotal) * 100)}%"></i></div>
    <div class="char-scroll"><table class="char-table">
      <thead><tr><th></th>${MARKS.map((m) => `<th>${esc(m)}</th>`).join('')}</tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <p class="muted coll-src">Each cell shows what that mark unlocks. GodHead (all hard-mode marks with The Lost): ${got.has(GODHEAD_ACHIEVEMENT) ? 'unlocked' : 'locked'}.</p>
  </div>`;
}

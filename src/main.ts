import { replay } from './engine/run';
import { lastManual, type Snapshot } from './engine/runStore';
import { computeStats } from './engine/stats';
import type { RunEvent, Stats } from './engine/types';
import type { ServerMessage } from '../server/plugin';
import { describeEvent, renderBanner, renderHealth, renderInventory, renderRunInfo, renderStats } from './ui/render';
import { search, type Entry, type Kind } from './ui/search';
import { renderCharacters, renderCollection, type CollectionTab } from './ui/collection';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const els = {
  runinfo: $('runinfo'),
  banner: $('banner'),
  stats: $('stats'),
  health: $('health'),
  inventory: $('inventory'),
  search: $<HTMLInputElement>('search'),
  results: $<HTMLUListElement>('results'),
  filters: $('filters'),
  collection: $('collection'),
  undo: $<HTMLButtonElement>('undo'),
};

let snapshot: Snapshot | null = null;
let log = { found: false, path: '' };
let collection: ServerMessage['collection'] | null = null;
let collectionTab: CollectionTab = 'missing';
let live = false;
let prevStats: Stats | null = null;
let prevPending = 0;

// --- server I/O ---

const post = (path: string, body: unknown = {}) =>
  fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const send = (e: RunEvent) => post('/api/event', e);

function connect() {
  const es = new EventSource('/api/stream');
  es.onopen = () => {
    live = true;
    render();
  };
  es.onmessage = (m) => {
    const msg: ServerMessage = JSON.parse(m.data);
    snapshot = msg.snapshot;
    log = msg.log;
    collection = msg.collection;
    live = true;
    render();
  };
  es.onerror = () => {
    live = false;
    render(); // EventSource retries on its own
  };
}

// --- rendering ---

function render() {
  if (!snapshot) return;
  const state = replay(snapshot.run);
  const stats = computeStats(state);
  const flash = new Set<string>();
  if (prevStats)
    for (const k of Object.keys(stats) as (keyof Stats)[]) if (stats[k] !== prevStats[k]) flash.add(k);
  prevStats = stats;

  els.runinfo.innerHTML = renderRunInfo(snapshot, state, { live, logFound: log.found, logPath: log.path });
  els.banner.innerHTML = renderBanner(snapshot);
  const last = lastManual(snapshot);
  els.undo.disabled = !last;
  els.undo.title = last ? `Undo: ${describeEvent(last)}` : 'Nothing entered by hand to undo';
  els.stats.innerHTML = renderStats(state, flash);
  els.health.innerHTML = renderHealth(state);
  els.inventory.innerHTML = renderInventory(state);
  // A fresh pill/card use jumps the search to pills, once.
  if (snapshot.pendingPillCards > prevPending) {
    setFilter('pill');
    els.search.focus();
  }
  prevPending = snapshot.pendingPillCards;
  if (collection) els.collection.innerHTML = renderCharacters(collection) + renderCollection(collection, collectionTab);
}

// --- search ---

let filter: Kind | 'all' = 'all';
let results: Entry[] = [];
let selected = 0;

function setFilter(f: Kind | 'all') {
  filter = f;
  for (const b of els.filters.querySelectorAll<HTMLButtonElement>('button'))
    b.classList.toggle('on', b.dataset.filter === f);
  updateResults();
}

function updateResults() {
  results = search(els.search.value, filter);
  selected = Math.min(selected, Math.max(0, results.length - 1));
  els.results.innerHTML = results
    .map((r, i) => `<li class="${i === selected ? 'sel' : ''}" data-i="${i}">
        <span class="kind ${r.kind}">${r.kind}</span><span class="name">${r.name.replace(/</g, '&lt;')}</span>
        <small>${r.sub.replace(/</g, '&lt;')}</small></li>`)
    .join('');
}

function choose(i: number) {
  const r = results[i];
  if (!r) return;
  send(r.event);
  els.search.value = '';
  selected = 0;
  updateResults();
  els.search.focus();
}

els.search.addEventListener('input', () => {
  selected = 0;
  updateResults();
});
els.search.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') selected = Math.min(results.length - 1, selected + 1);
  else if (e.key === 'ArrowUp') selected = Math.max(0, selected - 1);
  else if (e.key === 'Enter') return choose(selected);
  else if (e.key === 'Escape') {
    els.search.value = '';
    els.search.blur();
  } else if (e.key === 'Tab') {
    e.preventDefault();
    const order: (Kind | 'all')[] = ['all', 'item', 'pill', 'card', 'trinket'];
    setFilter(order[(order.indexOf(filter) + (e.shiftKey ? order.length - 1 : 1)) % order.length]);
    return;
  } else return;
  e.preventDefault();
  updateResults();
});
els.results.addEventListener('click', (e) => {
  const li = (e.target as HTMLElement).closest<HTMLElement>('li[data-i]');
  if (li) choose(+li.dataset.i!);
});
els.filters.addEventListener('click', (e) => {
  const f = (e.target as HTMLElement).dataset.filter as Kind | 'all' | undefined;
  if (f) setFilter(f);
  els.search.focus();
});

document.addEventListener('keydown', (e) => {
  if (e.key === '/' && document.activeElement !== els.search) {
    e.preventDefault();
    els.search.focus();
  }
});

// --- buttons rendered into panels ---

document.body.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-ev],[data-action],[data-coll-tab]');
  if (!t) return;
  if (t.dataset.ev) send(JSON.parse(t.dataset.ev));
  if (t.dataset.action === 'dismiss') post('/api/dismiss-pending');
  if (t.dataset.collTab) {
    collectionTab = t.dataset.collTab as CollectionTab;
    render();
  }
});
els.undo.addEventListener('click', () => post('/api/undo'));
$('newrun').addEventListener('click', () => {
  if (confirm('Start a new manual run? Current run data will be cleared.')) post('/api/new-run');
});

connect();

import { replay } from './engine/run';
import { computeStats, whoreActive } from './engine/stats';
import type { Stats } from './engine/types';
import type { ServerMessage } from '../server/plugin';
import { DELTA_MS, renderOverlay, trackDeltas, type Deltas } from './ui/overlay';

/** In-game overlay page: the six stats only, fed by the same SSE stream as the main page. */
const root = document.getElementById('overlay')!;

let stats: Stats | null = null;
let whore = false;
let live = false;
let seed: string | null | undefined;
let deltas: Deltas = {};
let clear: ReturnType<typeof setTimeout> | undefined;

function render() {
  if (!stats) return;
  root.innerHTML = renderOverlay({ stats, deltas, now: Date.now(), whore, live });
}

const es = new EventSource('/api/stream');
es.onmessage = (m) => {
  const msg: ServerMessage = JSON.parse(m.data);
  const state = replay(msg.snapshot.run);
  const next = computeStats(state);
  // A new run is a fresh baseline, not a stat change.
  const sameRun = msg.snapshot.run.seed === seed;
  deltas = sameRun ? trackDeltas(deltas, stats, next, Date.now()) : {};
  seed = msg.snapshot.run.seed;
  stats = next;
  whore = whoreActive(state);
  live = true;
  render();
  clearTimeout(clear);
  clear = setTimeout(render, DELTA_MS + 50); // drop expired deltas
};
es.onerror = () => {
  live = false;
  render(); // EventSource retries on its own
};

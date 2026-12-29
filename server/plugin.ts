import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';
import { parseLine } from '../src/engine/logParser';
import { parseRunSave, type RunSave } from '../src/engine/runSave';
import { applyLog, applyManual, applySave, emptySnapshot, undoManual, type Snapshot } from '../src/engine/runStore';
import { parseAchievements, parseCollection } from '../src/engine/saveFile';
import type { RunEvent } from '../src/engine/types';
import { readNewLines, type TailCursor } from './logTailer';
import { startOverlay } from './overlayProcess';

const DEFAULT_LOG = join(homedir(), 'Library/Application Support/Binding of Isaac Rebirth/log.txt');
const POLL_MS = 500;
const SAVE_POLL_MS = 5000;
const RUN_SAVE_POLL_MS = 1000;
const STEAM_USERDATA = join(homedir(), 'Library/Application Support/Steam/userdata');

/** Steam Cloud save for slot 1: userdata/<steam id>/250900/remote/persistentgamedata1.dat. */
function findSave(): string | null {
  if (process.env.ISAAC_SAVE) return process.env.ISAAC_SAVE;
  try {
    for (const user of readdirSync(STEAM_USERDATA)) {
      const p = join(STEAM_USERDATA, user, '250900/remote/persistentgamedata1.dat');
      try {
        statSync(p);
        return p;
      } catch {}
    }
  } catch {}
  return null;
}

export interface Collection {
  found: boolean;
  path: string | null;
  ids: number[];
  achievements: number[];
  error?: string;
}

interface Persisted {
  snapshot: Snapshot;
  cursor: TailCursor | null;
}

export interface ServerMessage {
  snapshot: Snapshot;
  log: { path: string; found: boolean };
  collection: Collection;
}

const EVENT_TYPES = new Set<RunEvent['type']>([
  'item', 'trinket', 'dropTrinket', 'pill', 'card', 'heart', 'damage', 'container', 'deal', 'consumable', 'floor',
]);

function load(file: string): Persisted {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return { snapshot: emptySnapshot(), cursor: null };
  }
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}

/** Tails Isaac's log.txt, merges in manual entries, persists the run and streams it to the page over SSE. */
export function isaacTracker({ logPath = process.env.ISAAC_LOG ?? DEFAULT_LOG, stateFile = '.data/state.json' } = {}): Plugin {
  let state = load(stateFile);
  let logFound = false;
  let collection: Collection = { found: false, path: null, ids: [], achievements: [] };
  let saveMtime = 0;
  /** Latest reading of the in-progress run save, kept until it has been applied or replaced. */
  let runSave: { mtime: number; save: RunSave | null; done: boolean } | null = null;
  const clients = new Set<ServerResponse>();

  const message = (): ServerMessage => ({ snapshot: state.snapshot, log: { path: logPath, found: logFound }, collection });
  const broadcast = () => {
    const payload = `data: ${JSON.stringify(message())}\n\n`;
    for (const c of clients) c.write(payload);
  };
  const commit = (next: Persisted) => {
    state = next;
    mkdirSync(dirname(stateFile), { recursive: true });
    writeFileSync(stateFile, JSON.stringify(state));
    broadcast();
  };

  const poll = () => {
    const result = readNewLines(logPath, state.cursor);
    if (logFound !== !!result) {
      logFound = !!result;
      broadcast();
    }
    if (!result) return;
    const events = result.lines.flatMap((l) => parseLine(l) ?? []);
    const cursorMoved = result.cursor.offset !== state.cursor?.offset || result.cursor.tail !== state.cursor?.tail;
    if (!events.length && !cursorMoved) return;
    commit({ snapshot: events.reduce(applyLog, state.snapshot), cursor: result.cursor });
  };

  /** Re-read the save only when the game has written it (it saves on room/floor changes and exit). */
  const pollSave = () => {
    const path = findSave();
    if (!path) {
      if (collection.found) {
        collection = { found: false, path: null, ids: [], achievements: [] };
        broadcast();
      }
      return;
    }
    try {
      const mtime = statSync(path).mtimeMs;
      if (mtime === saveMtime && collection.path === path) return;
      saveMtime = mtime;
      const buf = readFileSync(path);
      collection = { found: true, path, ids: parseCollection(buf), achievements: parseAchievements(buf) };
    } catch (e) {
      collection = { found: false, path, ids: [], achievements: [], error: (e as Error).message };
    }
    broadcast();
  };

  /**
   * The game rewrites gamestateN.dat when a floor starts. Read it on each new mtime and set health and pickups
   * from it. The log is polled first so the floor (or new run) the save belongs to is already in the snapshot;
   * a reading whose seed doesn't match yet is retried on the next tick.
   */
  const pollRunSave = () => {
    const persistent = findSave();
    if (!persistent) return;
    const path = process.env.ISAAC_RUN_SAVE ?? persistent.replace(/persistentgamedata(\d)\.dat$/, 'gamestate$1.dat');
    if (path === persistent) return;
    try {
      const mtime = statSync(path).mtimeMs;
      if (runSave?.mtime !== mtime) runSave = { mtime, save: parseRunSave(readFileSync(path)), done: false };
    } catch {
      return; // no run in progress
    }
    if (runSave.done || !runSave.save) return;
    poll();
    const next = applySave(state.snapshot, runSave.save, runSave.mtime);
    if (next === state.snapshot) {
      // Already applied (server restart), or the log hasn't caught up with this run yet.
      runSave.done = state.snapshot.run.events.some((e) => e.type === 'sync' && e.at === runSave!.mtime);
      return;
    }
    runSave.done = true;
    commit({ ...state, snapshot: next });
  };

  const json = (res: ServerResponse, code: number, body: unknown) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(body));
  };

  return {
    name: 'isaac-tracker',
    configureServer(server) {
      poll();
      const timer = setInterval(poll, POLL_MS).unref();
      pollSave();
      const saveTimer = setInterval(pollSave, SAVE_POLL_MS).unref();
      pollRunSave();
      const runSaveTimer = setInterval(pollRunSave, RUN_SAVE_POLL_MS).unref();
      // The overlay always runs with the tracker: start it once the server is listening, stop it with the server.
      let stopOverlay = () => {};
      server.httpServer?.once('listening', () => {
        const port = server.config.server.port ?? 5174;
        stopOverlay = startOverlay(`http://localhost:${port}/overlay.html`, (m) => server.config.logger.info(`  [isaac] ${m}`));
      });
      server.httpServer?.on('close', () => {
        stopOverlay();
        clearInterval(timer);
        clearInterval(saveTimer);
        clearInterval(runSaveTimer);
      });

      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0];
        if (url === '/api/stream' && req.method === 'GET') {
          res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
          res.write(`data: ${JSON.stringify(message())}\n\n`);
          clients.add(res);
          req.on('close', () => clients.delete(res));
          return;
        }
        if (req.method !== 'POST' || !url?.startsWith('/api/')) return next();

        try {
          const body = (await readBody(req)) as Partial<RunEvent>;
          switch (url) {
            case '/api/event':
              if (!body.type || !EVENT_TYPES.has(body.type)) return json(res, 400, { error: 'unknown event type' });
              commit({ ...state, snapshot: applyManual(state.snapshot, body as RunEvent) });
              return json(res, 200, { ok: true });
            case '/api/undo':
              commit({ ...state, snapshot: undoManual(state.snapshot) });
              return json(res, 200, { ok: true });
            case '/api/new-run':
              // Manual reset for runs the log can't see; the next seed line in the log also resets.
              commit({ ...state, snapshot: emptySnapshot() });
              return json(res, 200, { ok: true });
            case '/api/dismiss-pending':
              commit({ ...state, snapshot: { ...state.snapshot, pendingPillCards: 0 } });
              return json(res, 200, { ok: true });
          }
          return json(res, 404, { error: 'not found' });
        } catch {
          return json(res, 400, { error: 'invalid JSON' });
        }
      });
    },
  };
}

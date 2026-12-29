import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const SOURCE = resolve('overlay/main.swift');
const BINARY = resolve('.data/overlay');

const stale = () => !existsSync(BINARY) || statSync(BINARY).mtimeMs < statSync(SOURCE).mtimeMs;

/** Compile the Swift panel when it is missing or older than its source. Resolves false if it can't be built. */
function build(log: (msg: string) => void): Promise<boolean> {
  if (!stale()) return Promise.resolve(true);
  log('building the overlay…');
  mkdirSync(dirname(BINARY), { recursive: true });
  return new Promise((done) => {
    const cc = spawn('swiftc', ['-O', SOURCE, '-o', BINARY], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    cc.stderr.on('data', (d) => (err += d));
    cc.on('error', (e) => {
      log(`overlay not started: swiftc could not run (${e.message})`);
      done(false);
    });
    cc.on('close', (code) => {
      if (code !== 0) log(`overlay not started: build failed\n${err.trim()}`);
      done(code === 0);
    });
  });
}

/**
 * Start the in-game overlay next to the dev server and return a function that stops it.
 * macOS only; set ISAAC_OVERLAY=0 to run the tracker without it. Any overlay already running from this
 * checkout (an earlier `npm run overlay`) is stopped first so two columns never stack.
 */
export function startOverlay(url: string, log: (msg: string) => void): () => void {
  if (process.platform !== 'darwin' || process.env.ISAAC_OVERLAY === '0' || !existsSync(SOURCE)) return () => {};
  let child: ChildProcess | null = null;
  let stopped = false;
  const stop = () => {
    stopped = true;
    child?.kill();
    child = null;
  };
  void build(log).then((ok) => {
    if (!ok || stopped) return;
    spawnSync('pkill', ['-f', `^${BINARY}`]); // exits 1 when there is nothing to stop
    // --follow-parent: the panel quits by itself if this process dies without running the stop below (Ctrl-C, crash).
    child = spawn(BINARY, ['--url', url, '--follow-parent', '1'], { stdio: 'ignore' });
    child.on('error', (e) => log(`overlay failed to start: ${e.message}`));
    log('overlay started (ISAAC_OVERLAY=0 to turn it off)');
  });
  process.once('exit', stop);
  return stop;
}

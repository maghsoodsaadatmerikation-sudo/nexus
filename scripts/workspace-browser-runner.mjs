#!/usr/bin/env node
// Drive only the browser process/profile started here, never an existing session.
import {spawn} from 'node:child_process';
import {mkdir, readFile} from 'node:fs/promises';
import path from 'node:path';

const [browser, page, profile, dimensions, witnessDeadline, startupDeadline] = process.argv.slice(2);
// The default remains fail-fast; exceptionally heavy offline crypto tests may
// request a bounded longer report deadline without relaxing other controls.
const reportDeadline = witnessDeadline === undefined ? 15000 : Number(witnessDeadline);
// Keep the default hard cap. Only an explicit local heavy-witness opt-in raises it.
const reportCap = process.env.NEXUS_HEAVY_BROWSER_WITNESS_MS === '120000' ? 120000 : 60000;
// Separate the browser's DevTools startup grace from report evaluation.
// Startup grace is independent of the report budget. Default callers are unchanged.
// A heavy real-audio witness may explicitly request up to 120s; a missing report still fails.
// Neither budget can convert a missing witness or a failed report to PASS.
const portStartupDeadline = startupDeadline === undefined
  ? (process.env.NEXUS_CHROME_STARTUP_GRACE_MS === '30000' ? 30000 : 10000)
  : Number(startupDeadline);
if (!browser || !page || !profile || !/^\d+,\d+$/.test(dimensions || '') ||
    process.argv.length > 8 || typeof WebSocket === 'undefined' ||
    !Number.isInteger(reportDeadline) || reportDeadline < 15000 || reportDeadline > reportCap ||
    !Number.isInteger(portStartupDeadline) || portStartupDeadline < 10000 ||
    portStartupDeadline > 30000)
  throw new Error('browser runner requires Node 22 and bounded private inputs');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
// Refuse every pre-existing profile rather than attaching to a user's session.
await mkdir(profile, {mode: 0o700});
const child = spawn(browser, ['--headless','--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-background-networking', '--disable-extensions', '--no-first-run',
  '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
  '--user-data-dir=' + profile, '--window-size=' + dimensions, page],
  {stdio: ['ignore', 'ignore', 'pipe']});
const started = Date.now();
let stage = 'launch';
let launchError;
child.on('error', error => {launchError = error});
const exited = new Promise(resolve => child.once('close', resolve));
// Fixed, non-authoritative startup indicators; never emit raw Chrome stderr.
const startupSignals = new Set();
let stderrTail = '';
child.stderr.on('data', chunk => {
  const window = stderrTail + chunk.toString('utf8');
  if (/DevTools listening on ws:\/\//i.test(window)) startupSignals.add('debugger-listening-reported');
  if (/Failed to create.*ProcessSingleton|profile appears to be in use/i.test(window)) startupSignals.add('profile-lock-reported');
  if (/error while loading shared libraries/i.test(window)) startupSignals.add('missing-library-reported');
  stderrTail = window.slice(-256);
});
let malformedPortObserved = false;
let socket;
let serial = 0;
const pending = new Map();
function rpc(method, params = {}) {
  const id = ++serial;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error('private browser command timed out'));
    }, 5000);
    pending.set(id, {
      resolve: value => {clearTimeout(timer); resolve(value)},
      reject: error => {clearTimeout(timer); reject(error)},
    });
    socket.send(JSON.stringify({id, method, params}));
  });
}
async function waitFor(action, milliseconds) {
  const until = Date.now() + milliseconds;
  while (Date.now() < until) {
    if (launchError || child.exitCode !== null || child.signalCode !== null)
      throw new Error('private browser process exited before witness completion');
    const result = await action();
    if (result) return result;
    await delay(20);
  }
  throw new Error('real browser witness timed out');
}
try {
  stage = 'devtools-port';
  const port = await waitFor(async () => {
    try {
      const value = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0];
      if (/^[1-9]\d{0,4}$/.test(value) && Number(value) <= 65535) return value;
      malformedPortObserved = true;
      return null;
    } catch {return null}
  }, portStartupDeadline);
  stage = 'page-target';
  const target = await waitFor(async () => {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`, {signal: AbortSignal.timeout(2000)});
      if (!response.ok) throw new Error('private browser target endpoint rejected observation');
      return (await response.json()).find(item => item.type === 'page' && item.url === page);
    } catch (error) {
      // DevToolsActivePort can appear before its HTTP target endpoint responds.
      // Retry only transient observation failures within the startup deadline.
      // Never retry page actions or turn a missing/failed report into a PASS.
      if (error.name === 'TimeoutError' || error instanceof TypeError) return null;
      throw error;
    }
  }, 15000);
  stage = 'debugger-address';
  const address = new URL(target.webSocketDebuggerUrl);
  if (address.hostname !== '127.0.0.1' || address.port !== port)
    throw new Error('unexpected private browser debugger address');
  stage = 'debugger-connect';
  socket = new WebSocket(address);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('private browser connection timed out')), 5000);
    socket.addEventListener('open', () => {clearTimeout(timer); resolve()}, {once: true});
    socket.addEventListener('error', error => {clearTimeout(timer); reject(error)}, {once: true});
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  socket.addEventListener('close', () => {
    for (const request of pending.values()) request.reject(new Error('private browser connection closed'));
    pending.clear();
  });
  stage = 'completed-report';
  const report = await waitFor(async () => {
    const response = await rpc('Runtime.evaluate', {
      expression: "document.getElementById('nexus-browser-result')?.textContent || ''",
      returnByValue: true,
    });
    if (response.exceptionDetails) throw new Error('browser report evaluation failed');
    return response.result.value || null;
  }, reportDeadline);
  process.stdout.write(report + '\n');
} catch (error) {
  // Fixed labels and process state only: never dump page content, URLs, stderr,
  // profile paths or exception messages into diagnostic evidence.
  process.stderr.write(JSON.stringify({event: 'browser-witness-failure', stage,
    elapsed_ms: Date.now() - started, process_exited: child.exitCode !== null || child.signalCode !== null,
    launch_failed: Boolean(launchError), startup_signals: [...startupSignals].sort(),
    malformed_port_observed: malformedPortObserved, authority: 'none', production_verified: false}) + '\n');
  throw error;
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    await Promise.race([rpc('Browser.close').catch(() => {}), delay(1000)]);
    socket.close();
  }
  if (child.pid !== undefined && child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  await Promise.race([exited, delay(3000)]);
  if (child.pid !== undefined && child.exitCode === null && child.signalCode === null) {
    child.kill('SIGKILL');
    await exited;
  }
}

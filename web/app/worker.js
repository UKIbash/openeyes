// Sees and thinks. Pictures come in from the page and never go anywhere else.
import { download } from './download.js';
import * as ort from '../vendor/ort/ort.wasm.min.mjs';
import { Engine, Lang, NEEDS, parseCommand } from '../core/engine.js';
import { makePyramid, sample } from '../core/sample.js';

const base = new URL('../', import.meta.url);
ort.env.wasm.wasmPaths = new URL('vendor/ort/', base).href;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) >> (navigator.hardwareConcurrency > 4 ? 1 : 0))) : 1;
ort.env.logLevel = 'error';

let manifest, engine, running = false, paused = true, pyr = null, ctxNow = {}, frameWait = null, busy = false;
const ready = {}, sessions = {}, got = {}; const timing = {}, loads = {}, early = {}; let incomplete = false, later = [], spoke = false, looks = 0;
const post = (m) => self.postMessage(m);

function bytes(name) {
  const m = manifest[name];
  got[name] = 0;
  return download(new URL(`models/${m.file}?v=${m.sha}`, base), m.bytes, (n) => { got[name] = n; report(); });
}
let want = [], lastP = -1;
function report() {
  const t = want.reduce((s, n) => s + manifest[n].bytes, 0), g = want.reduce((s, n) => s + (got[n] || 0), 0), p = t ? Math.floor(g / t * 100) : 100;
  if (p !== lastP) { lastP = p; post({ type: 'progress', p }); }
}
function model(name) {
  return sessions[name] ||= (async () => {
    if (!manifest[name]) throw new Error('no model ' + name);
    const t = performance.now(), b = await (early[name] || bytes(name)), t2 = performance.now(), s = await ort.InferenceSession.create(b, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); delete early[name]; ready[name] = true; loads[name] = { fetch: Math.round(t2 - t), create: Math.round(performance.now() - t2) }; return s;
  })().catch((e) => { delete sessions[name]; delete early[name]; throw e; });
}
// Models run without a pause on this thread. Let a tap on another button in before each one.
const gate = new MessageChannel(); let open = null; gate.port1.onmessage = () => { const f = open; open = null; if (f) f(); };
const breathe = () => new Promise((r) => { open = r; gate.port2.postMessage(0); });
const host = {
  has: (n) => !!ready[n],
  async infer(name, quad, w, h, stale) {
    const s = await model(name); await breathe(); if (stale()) throw new Error('stale'); const t = performance.now(), x = sample(pyr, quad, w, h), r = await s.run({ input: new ort.Tensor('float32', x, [1, 3, h, w]) });
    const d = performance.now() - t; const q = timing[name] || (timing[name] = { n: 0, ms: 0 }); q.n++; q.ms += d;
    return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.data]));
  },
  async pixels(quad, w, h) { return sample(pyr, quad, w, h, true); },
  emit(e) { if (e.type === 'say') spoke = true; post({ ...e, type: 'event', kind: e.type }); },
};
const grab = () => new Promise((res) => { frameWait = res; post({ type: 'need', full: ['text', 'product'].includes(engine.mode) }); });

async function loop() {
  if (busy) return; busy = true;
  while (running && !paused) {
    let wait = 200;
    try {
      const f = await grab(); if (!f) { await sleep(150); continue; }
      pyr = makePyramid({ data: new Uint8ClampedArray(f.buf), w: f.w, h: f.h }); ctxNow = { frame: { w: f.w, h: f.h }, speaking: f.speaking };
      const t = performance.now(); wait = await engine.tick(performance.now(), ctxNow); post({ type: 'tick', ms: performance.now() - t, mode: engine.mode, timing, loads });
      // Opening a model blocks this thread. Speak first, then open the rest one by one between looks.
      if (later.length && (spoke || ++looks > 3)) await more();
    } catch (e) { post({ type: 'error', message: String(e && e.message || e) }); wait = 1500; }
    await sleep(wait);
  }
  busy = false;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prefetch = async (names) => { for (const n of names) if (manifest[n] && !sessions[n]) (early[n] = bytes(n)).catch(() => {}); // download together, open one by one
  for (const n of names) if (manifest[n]) await model(n); };
async function more() {
  // An unused model must not interrupt the current mode or promise offline readiness.
  // A later request for that model will retry it through infer().
  const n = later.shift();
  if (manifest[n]) await model(n).catch(() => { incomplete = true; });
  if (!later.length && !incomplete) post({ type: 'all' });
}

self.onmessage = async ({ data: m }) => {
  if (m.type === 'init') {
    manifest = m.manifest; want = m.preload || NEEDS.scene.slice(0, 2); report();
    try { await prefetch(want); post({ type: 'ready' }); later = [...(m.then || [])]; while (later.length && !(running && !paused)) await more(); } catch (e) { post({ type: 'loadError', message: String(e) }); }
  } else if (m.type === 'start') {
    const L = new Lang(m.lang, m.strings, m.fallback); if (!engine) engine = new Engine(host, L, m.opts); else engine.setLang(L);
    if (m.mode) engine.setMode(m.mode, m.target); running = true; paused = false; loop();
  } else if (!engine) return;
  else if (m.type === 'mode') { const need = NEEDS[m.mode].filter((n) => manifest[n] && !ready[n]); if (need.length) { want = need; lastP = -1; report(); } engine.setMode(m.mode, m.target); } else if (m.type === 'again') engine.again();
  else if (m.type === 'pause') paused = true;
  else if (m.type === 'resume') { paused = false; loop(); } else if (m.type === 'stop') running = false;
  else if (m.type === 'frame') { const f = frameWait; frameWait = null; if (f) f(m.buf ? m : null); } else if (m.type === 'command') post({ type: 'command', command: parseCommand(engine.L, m.text), text: m.text });
};

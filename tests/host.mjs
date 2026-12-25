import { fileURLToPath } from 'node:url';
// Runs the real engine with the real models on still pictures, in Node.
import * as ort from 'onnxruntime-node';
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { Engine, Lang } from '../web/core/engine.js';
import { makePyramid, sample } from '../web/core/sample.js';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const strings = Object.fromEntries(['en', 'he'].map((c) => [c, JSON.parse(readFileSync(ROOT + `web/core/i18n/${c}.json`))]));
export const lang = (c) => new Lang(c, strings[c], strings.en);
const sessions = {};
export async function model(name) {
  return sessions[name] ||= ort.InferenceSession.create(ROOT + `web/models/${name}.onnx`, { intraOpNumThreads: +(process.env.THREADS || 2), logSeverityLevel: 3 });
}
export async function load(file, max = 1920) {
  let s = sharp(file).rotate(); const m = await s.metadata(); if (Math.max(m.width, m.height) > max) s = s.resize({ width: max, height: max, fit: 'inside' });
  const { data, info } = await s.ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), w: info.width, h: info.height };
}
export function makeHost(img) {
  const h = { events: [], ms: {}, pyr: makePyramid(img), show(i) { h.pyr = makePyramid(i); },
    async infer(name, quad, w, hh) {
      const s = await model(name), t = performance.now(), x = sample(h.pyr, quad, w, hh), r = await s.run({ input: new ort.Tensor('float32', x, [1, 3, hh, w]) });
      h.ms[name] = (h.ms[name] || 0) + performance.now() - t; return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.data]));
    },
    async pixels(q, w, hh) { return sample(h.pyr, q, w, hh, true); }, emit(e) { h.events.push(e); } };
  return h;
}
/** Shows one still picture for a few looks and returns everything that was said. */
export async function run(img, mode, code, { ticks = 3, target, opts } = {}) {
  const h = makeHost(img), e = new Engine(h, lang(code), opts); e.setMode(mode, target); let now = 1000; const first = performance.now();
  for (let i = 0; i < ticks; i++) { await e.tick(now, { frame: { w: img.w, h: img.h }, speaking: false }); now += 1000; }
  return { said: h.events.filter((x) => x.type === 'say').map((x) => x.text), ms: h.ms, total: performance.now() - first, engine: e, events: h.events };
}

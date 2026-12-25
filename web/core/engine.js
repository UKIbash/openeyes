// The whole assistant, independent of platform. A host (web worker or Android)
// provides:
//   await host.infer(model, quad, w, h) -> {outputName: typed array}
//        quad = 8 frame-pixel numbers: TL, TR, BR, BL. Outside the frame is black.
//   await host.pixels(quad, w, h)       -> Uint8 RGB, w*h*3
//   host.emit(event)                    -> say | haptic | tone | boxes
// and calls `await engine.tick(now, ctx)` in a loop with
//   ctx = {frame:{w,h,focal?}, speaking, lux?}. tick returns ms to wait.
import { decodeObjects, decodeDoors, buildScene, groupFacts, phraseFact } from './scene.js';
import { Narrator } from './narrator.js';
import { Finder } from './find.js';
import { surer, ctc, findLines, readingOrder, isHebrew, plausible, mergeNumbers, SURE_TEXT, sameText } from './text.js';
import { parseProduct, phraseAmount } from './product.js';
import { describeColor, lightLevel, decodeFaces, phraseFaces, phraseMoney } from './sense.js';
import { MONEY_SPEC, LOOKS, decodeMoney, oneNote } from './money.js';
import { Lang } from './lang.js';
export { Lang } from './lang.js';
export { parseCommand } from './voice.js';
export { FINDABLE } from './labels.js';

export const MODES = ['scene', 'text', 'money', 'find', 'product', 'color', 'light', 'face'];
/** Which model files each mode needs, in load order. */
export const NEEDS = {
  scene: ['objects', 'seg', 'depth', 'text_det', 'text_rec'], find: ['objects', 'seg', 'depth'], text: ['text_det', 'text_rec'],
  product: ['text_det', 'text_rec'], money: ['money'], face: ['faces'], color: [], light: [],
};
export const SEG = 448, OBJ = 416, FACE = 640;

const rect = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];
const flip = (q) => [q[4], q[5], q[6], q[7], q[0], q[1], q[2], q[3]];

export class Engine {
  constructor(host, L, opts = {}) { this.host = host; this.L = L; this.opts = { dayFirst: true, ...opts }; this.setMode('scene'); }
  setLang(L) { this.L = L; this.setMode(this.mode, this.target); }
  /** @returns sentence to say right away, or '' */
  setMode(mode, target) {
    this.mode = mode; this.target = target; this.n = 0; this.thumb = null; this.still = 0; this.started = null;
    this.narr = new Narrator(this.L); this.lastText = ''; this.doneThumb = null; this.pack = { lines: [], said: {} }; this.hist = []; this.blur = 0; this.sayKey = ''; this.sayAt = -1e9; this.cand = ''; this.depth = null; this.signs = new Map(); this.finder = null; this.token = (this.token || 0) + 1;
    if (mode === 'find' && target) this.finder = new Finder(this.L, target);
    this.host.emit({ type: 'haptic', level: 0 }); this.host.emit({ type: 'boxes', boxes: [] });
    return '';
  }
  /** User asked "now": forget what was said and answer at once. */
  again() { const m = this.mode, t = this.target; this.setMode(m, t); this.forced = true; }
  /** urgent is only for a near danger: it cuts off everything, also the name and warning of a mode. */
  say(text, o = {}) { text = this.speakable(text); if (text) this.host.emit({ type: 'say', text, urgent: !!o.urgent, add: !!o.add, mode: this.mode }); }

  /** Symbols a voice would skip or mangle. */
  speakable(t) {
    const he = isHebrew(t), sh = he ? 'שקלים' : 'shekels', dl = he ? 'דולר' : 'dollars';
    return t.replace(/₪\s*(\d[\d.,]*)|(\d[\d.,]*)\s*₪/g, (m, a, b) => (a || b) + ' ' + sh).replace(/\$\s*(\d[\d,]*(?:\.\d+)?)/g, (m, a) => a + ' ' + dl).replace(/[•■|_]+/g, ' ').replace(/ {2,}/g, ' ').trim();
  }

  async look(ctx) {
    const { w, h } = ctx.frame, t = await this.host.pixels(rect(0, 0, w, h), 24, 24); let d = 255, lum = 0, v = 0;
    for (let i = 0; i < t.length; i++) lum += t[i]; lum /= t.length; for (let i = 0; i < t.length; i++) v += Math.abs(t[i] - lum); v /= t.length;
    if (this.thumb) { d = 0; for (let i = 0; i < t.length; i++) d += Math.abs(t[i] - this.thumb[i]); d /= t.length; }
    this.thumb = t; this.still = d < 7 ? this.still + 1 : 0; return { d, lum, spread: v };
  }
  /** Same picture as when we last finished? Then rest: silence and battery. */
  rested() { if (!this.doneThumb) return false; let d = 0; for (let i = 0; i < this.thumb.length; i++) d += Math.abs(this.thumb[i] - this.doneThumb[i]); return d / this.thumb.length < 9; }
  /** Say `text` once `key` has been stable for two looks, and only when it changed. */
  settle(key, text, now, ctx, gap = 1200) {
    const same = key === this.cand; this.cand = key;
    if (key === this.sayKey || (!same && this.n > 1) || ctx.speaking || now - this.sayAt < gap) return false;
    this.sayKey = key; this.sayAt = now; this.say(text); return true;
  }

  async tick(now, ctx) {
    if (this.started == null) this.started = now;
    this.n++; const token = this.token, L = this.L;
    const seen = await this.look(ctx);
    if (token !== this.token) return 0;
    if (this.mode !== 'light' && this.mode !== 'color' && seen.lum < 7 && seen.spread < 4) {
      if (now - (this.darkAt || -1e9) > 12000 && !ctx.speaking) { this.darkAt = now; this.say(L.t('speech.dark')); } return 600;
    }
    this.looking = token;
    try { return (await this[this.mode](now, ctx, seen, token)) ?? 300; } catch (e) { if (token !== this.token) return 0; throw e; }
  }
  /** Run a model, unless the user has moved on to something else: then drop this look at once. */
  async infer(name, quad, w, h) {
    const t = this.looking, stale = () => t !== this.token, r = await this.host.infer(name, quad, w, h, stale); if (stale()) throw new Error('stale'); return r;
  }

  // --- around me -----------------------------------------------------------
  async perceive(ctx, { depth = true } = {}) {
    const { w, h } = ctx.frame, full = rect(0, 0, w, h);
    const o = await this.infer('objects', full, OBJ, OBJ), s = await this.infer('seg', full, SEG, SEG);
    const has = (n) => !this.host.has || this.host.has(n); // the web version loads the rest in the background
    if (has('depth') && (depth || !this.depth)) {
      const L = 252, a = Math.round(Math.min(w, h) / Math.max(w, h) * L / 14) * 14, dw = w >= h ? L : a, dh = w >= h ? a : L;
      const d = await this.infer('depth', full, dw, dh); this.depth = { data: d.depth, w: Math.floor(dw / 4), h: Math.floor(dh / 4) };
    }
    return buildScene({ objects: decodeObjects(o), doors: s.heat ? decodeDoors(s, SEG / 8) : [], seg: s, depth: this.depth, frame: ctx.frame });
  }
  boxes(list) { this.host.emit({ type: 'boxes', boxes: list.slice(0, 12).map((o) => ({ box: o.box, label: this.L.thing(o.key), sure: o.sure !== false })) }); }

  async scene(now, ctx, seen, token) {
    if (this.n > 2 && this.still > 2 && this.rested() && now - this.sceneAt < 4000) return 500;
    const list = await this.perceive(ctx, { depth: this.n % 2 === 1 }); if (token !== this.token) return 0;
    this.sceneAt = now; this.doneThumb = this.thumb; this.boxes(list);
    const facts = groupFacts(list.filter((o) => o.key !== 'obstacle' && o.key !== 'wall' || true));
    const first = this.narr.first, r = this.narr.next(facts, now, { speaking: ctx.speaking, force: this.forced });
    if (r) { this.forced = false; this.emptyAt = now; this.say(r.text, r); } else if (first && !facts.length && this.n >= 2 || !facts.length && now - (this.emptyAt ?? this.started) > 15000 && !ctx.speaking) {
      this.emptyAt = now; this.narr.first = false; this.say(this.L.t(seen.lum < 22 ? 'speech.dark' : 'speech.nothing'));
    }
    const sign = list.find((o) => o.key === 'sign' && o.sure && o.area > 0.015);
    if (sign && !first && !ctx.speaking && this.n % 2 === 0 && (!this.host.has || (this.host.has('text_det') && this.host.has('text_rec')))) await this.readSign(sign, now, ctx, token);
    return this.still > 2 ? 450 : 120;
  }
  async readSign(sign, now, ctx, token) {
    const { w, h } = ctx.frame, m = 0.03, b = sign.box, r = [Math.max(0, b[0] - m) * w, Math.max(0, b[1] - m) * h, Math.min(1, b[2] + m) * w, Math.min(1, b[3] + m) * h];
    const got = await this.ocr(ctx, { region: r, max: 4, side: 480 }); if (token !== this.token) return;
    const text = got.lines.filter((l) => l.conf > SURE_TEXT).map((l) => l.text).join(' '); if (text.length < 2) return;
    for (const [t, at] of this.signs) if (sameText(t, text) && now - at < 60000) return;
    this.signs.set(text, now); this.say(phraseFact(this.L, { ...sign, n: 1, text }) + '.', { add: true });
  }

  // --- find ------------------------------------------------------------------
  async find(now, ctx, seen, token) {
    if (!this.finder) return 500;
    if (this.finder.began == null) this.say(this.finder.begin(now));
    const list = await this.perceive(ctx, { depth: this.n % 2 === 1 }); if (token !== this.token) return 0;
    let c = list.filter((o) => o.key === this.target);
    if (!c.length && !['door', 'stairs', 'person'].includes(this.target) && this.n % 2 === 0) {
      // Small things: look again at the middle of the picture, enlarged.
      const { w, h } = ctx.frame, k = 0.5, x = w * 0.25, y = h * 0.25;
      const z = await this.infer('objects', rect(x, y, x + w * k, y + h * k), OBJ, OBJ); if (token !== this.token) return 0;
      c = decodeObjects(z).filter((o) => o.key === this.target).map((o) => { const b = o.box.map((v) => 0.25 + v * k); return { ...o, box: b, x: (b[0] + b[2]) / 2, area: (b[2] - b[0]) * (b[3] - b[1]), dist: null }; });
    }
    const r = this.finder.update(c, now, ctx.speaking); this.boxes(c);
    this.host.emit({ type: 'haptic', level: r.haptic }); if (r.say) this.say(r.say);
    return 60;
  }

  // --- text -----------------------------------------------------------------
  /** Detect and recognise. onLine(line) is called in reading order as soon as each is known. */
  async ocr(ctx, { region, max = 80, side = 960, onLine } = {}) {
    const { w, h } = ctx.frame, [x0, y0, x1, y1] = region || [0, 0, w, h], rw = x1 - x0, rh = y1 - y0; let found, k = side;
    for (let pass = 0; pass < 2; pass++) {
      const s = Math.min(k / Math.max(rw, rh), region ? 4 : 1.5), dw = Math.max(64, Math.round(rw * s / 32) * 32), dh = Math.max(64, Math.round(rh * s / 32) * 32);
      const o = await this.infer('text_det', rect(x0, y0, x1, y1), dw, dh); found = findLines(o.map, dw / 2, dh / 2, rw, rh);
      const hs = found.lines.map((l) => l.h * 2).sort((a, b) => a - b), med = hs[hs.length >> 1] || 0;
      if (pass || !med || (med > 15 && !found.weak) || Math.max(rw, rh) <= k * 1.1 || region) break; k = 1440; // small or faint print: look closer
    }
    let lines = found.lines.filter((l) => l.heightPx > 7); for (const l of lines) for (let i = 0; i < 8; i += 2) { l.quad[i] += x0; l.quad[i + 1] += y0; }
    lines = lines.filter((l) => (l.u1 - l.u0) > 0.6 * (l.v1 - l.v0));
    const out = { lines: [], unclear: 0, weak: found.weak, edges: this.edges(lines, w, h), count: lines.length }; if (!lines.length) return out;
    let latin = false;
    const strip = async (quad, up, k) => {
      const q = up ? flip(quad) : quad, W = Math.hypot(q[2] - q[0], q[3] - q[1]), H = Math.hypot(q[6] - q[0], q[7] - q[1]) || 1;
      const tw = Math.min(1920, Math.max(48, Math.round(W / H * 48 * k / 16) * 16)), r = await this.infer('text_rec', q, tw, 48); return ctc(r.index, r.prob);
    };
    const read = (l, up) => strip(l.quad, up, 1);
    // Latin letters: a wider strip keeps narrow letters apart but can double wide
    // ones. When a letter is in doubt, look at other widths and keep the surer one.
    const doubt = async (l, r) => {
      if (!latin || !r.text || r.low > 0.96 || (r.text.length > 24 && r.low > 0.9)) return r;
      let best = r; for (const k of [1.3, 1.15]) { const o = await strip(l.quad, out.flipped, k); best = surer(best, o); if (r.text.length > 24 || o.text === r.text) break; } return best; // two widths that agree are enough
    };
    const refine = async (l, r) => {
      if (!isHebrew(r.text) || !/\d/.test(r.text) || l.words.length < 2) return r;
      const ws = [...l.words].sort((a, b) => b.u1 - a.u1); if (out.flipped) ws.reverse(); // rightmost word first
      const wr = []; for (const w of ws) wr.push(await strip(w.quad, out.flipped, 1.15)); return mergeNumbers(r, wr);
    };
    const give = (l, r) => {
      if (!plausible(r.text, r.conf)) { if (r.text.length > 3) out.unclear++; return; }
      const line = { text: r.text, conf: r.conf, low: r.low, h: l.heightPx, quad: l.quad, sure: r.conf >= SURE_TEXT }; out.lines.push(line); if (onLine) onLine(line);
    };
    // A clear first line proves that the page is upright: say it right away.
    const memo = new Map(), top = readingOrder(lines, false)[0]; let early = null, sure = false;
    if (onLine && top.length === 1) {
      const l = top[0], r = await read(l, false); memo.set(l, r); sure = r.conf > 0.93 && r.text.length >= 6;
      if (sure) { latin = !isHebrew(r.text); give(l, await refine(l, r.low > (/[A-Z]{3}/.test(r.text) ? 0.96 : 0.8) ? r : await doubt(l, r))); early = l; if (onLine.stopped && onLine.stopped()) return out; }
    }
    // Blind users often hold a page upside down. Compare a few lines both ways.
    const probe = [...lines].sort((a, b) => (b.u1 - b.u0) * b.h - (a.u1 - a.u0) * a.h).slice(0, 3); let a = 0, b = 0, heb = 0, lat = 0;
    for (const l of probe) { const r = memo.get(l) || await read(l, false); memo.set(l, r); a += r.conf * Math.min(12, r.text.length); if (isHebrew(r.text)) heb += r.text.length; else lat += r.text.length; }
    const up = !sure && a / probe.reduce((s, l) => s + Math.min(12, Math.max(1, memo.get(l).text.length)), 0) < 0.85;
    if (up) {
      const m2 = new Map(); let hb = 0, lt = 0; for (const l of probe) { const r = await read(l, true); m2.set(l, r); b += r.conf * Math.min(12, r.text.length); if (isHebrew(r.text)) hb += r.text.length; else lt += r.text.length; }
      if (b > a * 1.12) { out.flipped = true; for (const [l, r] of m2) memo.set(l, r); heb = hb; lat = lt; for (const l of lines) { [l.u0, l.u1, l.v0, l.v1] = [-l.u1, -l.u0, -l.v1, -l.v0]; } }
    }
    out.rtl = heb > lat; let n = 0; latin = lat > heb * 2;
    for (const row of readingOrder(lines, out.rtl)) for (const l of row) {
      if (n++ >= max) break; if (l === early) continue;
      const r = await refine(l, await doubt(l, memo.get(l) || await read(l, out.flipped))); if (onLine && onLine.stopped && onLine.stopped()) return out;
      give(l, r);
    }
    return out;
  }
  edges(lines, w, h) {
    const e = { l: 0, r: 0, t: 0, b: 0 }; for (const { quad: q } of lines) { const xs = [q[0], q[2], q[4], q[6]], ys = [q[1], q[3], q[5], q[7]]; if (Math.min(...xs) < w * 0.006) e.l++; if (Math.max(...xs) > w * 0.994) e.r++; if (Math.min(...ys) < h * 0.004) e.t++; if (Math.max(...ys) > h * 0.996) e.b++; }
    const n = Math.max(2, lines.length * 0.3); return e.l >= n && e.r < n ? 'cutLeft' : e.r >= n && e.l < n ? 'cutRight' : '';
  }
  async text(now, ctx, seen, token) {
    const L = this.L;
    if (this.rested()) return 350;
    if (ctx.speaking && this.lastText) return 250;
    if (!this.still && now - (this.moveAt ?? (this.moveAt = now)) < 1500 && this.n > 1) return 80;
    this.moveAt = null; let buf = '', any = false; const said = [];
    // Speak the first line at once; then send whole sentences so the voice flows.
    const push = (s) => { this.say(s, { add: any }); any = true; };
    const old = this.lastText;
    const speakLine = (l) => {
      if (!l.sure) {
        if (buf) push(buf);
        buf = '';
        push(L.t('text.maybe', { text: l.text }));
        return;
      }
      buf = buf ? buf + ' ' + l.text : l.text;
      if (!any || /[.!?:]$/.test(l.text) || buf.length > 140) { push(buf); buf = ''; }
    };
    const onLine = (l) => { said.push(l.text); if (!old) speakLine(l); };
    onLine.stopped = () => token !== this.token;
    const r = await this.ocr(ctx, { onLine }); if (token !== this.token) return 0;
    this.host.emit({ type: 'boxes', boxes: r.lines.map((l) => ({ quad: l.quad.map((v, i) => v / (i % 2 ? ctx.frame.h : ctx.frame.w)), label: '', sure: l.sure })) });
    if (!r.lines.length) {
      if (now - this.sayAt > 6000 && !ctx.speaking && now - this.started > 1500) { this.sayAt = now; this.say(L.t(r.count > 4 ? 'text.tooSmall' : 'text.none')); } return 250;
    }
    const all = said.join('\n'); this.doneThumb = this.thumb;
    if (old) {
      if (sameText(old, all)) return 300;
      // Wait for the page comparison, then keep each line's confidence just as on the first page.
      for (const line of r.lines) speakLine(line);
    }
    if (buf) push(buf);
    if (r.edges) push(L.t('text.' + r.edges)); else if (r.weak) push(L.t('text.faint')); else if (r.unclear > 1 && r.unclear >= r.lines.length * 0.2) push(L.t('text.unclear'));
    this.lastText = all; this.transcript = r; return 400;
  }

  // --- product ----------------------------------------------------------------
  async product(now, ctx, seen, token) {
    if (this.rested() && this.pack.said.more) return 350;
    const L = this.L, r = await this.ocr(ctx, { max: 24 }); if (token !== this.token) return 0;
    this.host.emit({ type: 'boxes', boxes: r.lines.map((l) => ({ quad: l.quad.map((v, i) => v / (i % 2 ? ctx.frame.h : ctx.frame.w)), label: '', sure: l.sure })) });
    const P = this.pack, p = parseProduct(r.lines, { dayFirst: this.opts.dayFirst, today: this.opts.today || new Date(Date.now()) }), out = [];
    if (r.lines.length) this.doneThumb = this.thumb;
    if (p.name && !P.said.name) { P.said.name = p.name; out.push(L.t('product.name', { text: p.name }) + '.'); }
    if (p.amount) { const k = p.amount.value + p.amount.unit; if (!P.said.amount) { P.said.amount = k; out.push(phraseAmount(L, p.amount)); } }
    if (out.length) { P.found = true; this.sayAt = now; this.say(out.join(' '), { add: ctx.speaking }); } else if (now - this.sayAt > 7000 && now - this.started > 2000 && !ctx.speaking && !P.said.more) { this.sayAt = now; P.said.more = P.found; this.say(L.t(P.found ? 'product.more' : 'product.none')); }
    return 200;
  }

  // --- money ------------------------------------------------------------------
  async money(now, ctx, seen, token) {
    const o = await this.infer('money', MONEY_SPEC.quad ? MONEY_SPEC.quad(ctx.frame) : rect(0, 0, ctx.frame.w, ctx.frame.h), MONEY_SPEC.w || MONEY_SPEC.size, MONEY_SPEC.h || MONEY_SPEC.size); if (token !== this.token) return 0;
    this.hist.push(decodeMoney(o, ctx.frame, { vetoed: true })); if (this.hist.length > LOOKS) this.hist.shift();
    const r = oneNote(this.hist, ctx.frame), one = r.state === 'one', quiet = now - this.sayAt;
    this.host.emit({ type: 'boxes', boxes: this.hist[this.hist.length - 1].filter((m) => !m.vetoed).map((m) => ({ box: [m.box[0], m.box[1], m.box[0] + m.box[2], m.box[1] + m.box[3]], label: one ? String(r.value) : '', sure: one && r.sure })) });
    if (r.state === 'wait') return 120;
    if (r.state === 'none') { this.sayKey = this.cand = ''; if (quiet < 6000 || this.n < 4) return 120; } // the next note may be the same as the last one: say it again
    else if (!one && quiet > 6000) this.sayKey = ''; // still not one clear note: repeat what to do
    this.blur = r.state === 'unknown' ? this.blur + 1 : 0; if (this.blur && this.blur < LOOKS) return 120; // changing notes: give the new one a chance
    if (one || r.state === 'none') this.cand = one ? r.currency + r.value + r.sure : 'none'; // three looks agree already
    if (this.settle(one ? this.cand : r.state, phraseMoney(this.L, r), now, ctx, 900) && one) this.host.emit({ type: 'haptic', level: 0.6, once: true });
    return 120;
  }

  // --- people ----------------------------------------------------------------
  async face(now, ctx, seen, token) {
    const { w, h } = ctx.frame, S = Math.max(w, h), k = S / FACE, o = await this.infer('faces', rect(0, 0, S, S), FACE, FACE);
    const f = decodeFaces(o, FACE);
    if (token !== this.token) return 0;
    this.host.emit({ type: 'boxes', boxes: f.map((q) => ({ box: [q.box[0] * k / w, q.box[1] * k / h, q.box[2] * k / w, q.box[3] * k / h], label: '', sure: true })) });
    if (!f.length && this.sayKey !== 'none' && now - this.started < 1200) return 150;
    this.settle(f.length ? String(f.length) : 'none', phraseFaces(this.L, f.length), now, ctx, 2500); return 200;
  }

  // --- color and light --------------------------------------------------------
  async color(now, ctx) {
    const { w, h } = ctx.frame, r = Math.min(w, h) * 0.09, p = await this.host.pixels(rect(w / 2 - r, h / 2 - r, w / 2 + r, h / 2 + r), 24, 24), c = describeColor(this.L, p);
    this.host.emit({ type: 'boxes', boxes: [{ box: [0.5 - r / w, 0.5 - r / h, 0.5 + r / w, 0.5 + r / h], label: '', sure: true }] });
    this.settle(c.key, c.text, now, ctx, 1000); return 180;
  }
  async light(now, ctx) {
    const { w, h } = ctx.frame, p = await this.host.pixels(rect(0, 0, w, h), 32, 32), l = lightLevel(p, ctx.lux);
    this.host.emit({ type: 'tone', freq: l.freq, value: l.value });
    const s = l.level > 0 && Math.abs(l.balance) > 0.35 ? (l.balance < 0 ? 'L' : 'R') : ''; let t = this.L.raw('light.levels')[l.level];
    if (s) t += ' ' + this.L.t(s === 'L' ? 'light.sourceLeft' : 'light.sourceRight');
    this.settle(l.level + s, t, now, ctx, 1500); return 120;
  }
}

/** Convenience for hosts that hold the strings as JSON text. */
export const makeLang = (code, json, fallbackJson) => new Lang(code, JSON.parse(json), fallbackJson ? JSON.parse(fallbackJson) : undefined);

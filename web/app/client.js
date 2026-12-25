// Page side of the eyes: owns the worker, feeds it frames, forwards events.
export class Eyes extends EventTarget {
  constructor({ preload, then } = {}) {
    super(); this.source = null; this.speaking = () => false; this.max = 1280;
    this.canvas = document.createElement('canvas'); this.cx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.root = new URL('../', import.meta.url);
    this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => { if (data.type === 'need') this.frame(data.full); else this.dispatchEvent(new CustomEvent(data.type, { detail: data })); };
    this.worker.onerror = (e) => this.dispatchEvent(new CustomEvent('loadError', { detail: { message: e.message } }));
    fetch(new URL('models/models.json', this.root)).then((r) => r.json()).then((manifest) => this.post({ type: 'init', manifest, preload, then })).catch((e) => this.dispatchEvent(new CustomEvent('loadError', { detail: { message: String(e) } })));
  }
  post(m, t) { this.worker.postMessage(m, t || []); }
  on(k, f) { this.addEventListener(k, (e) => f(e.detail)); return this; }
  /** source: <video>, <img> or canvas */
  frame(full) {
    const s = this.source, w = s && (s.videoWidth || s.naturalWidth || s.width), h = s && (s.videoHeight || s.naturalHeight || s.height);
    if (!w || (s.tagName === 'VIDEO' && s.readyState < 2)) { this.post({ type: 'frame' }); return; }
    const k = Math.min(1, (full ? 1920 : this.max) / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.cx.drawImage(s, 0, 0, W, H); const d = this.cx.getImageData(0, 0, W, H);
    this.post({ type: 'frame', w: W, h: H, buf: d.data.buffer, speaking: this.speaking() }, [d.data.buffer]);
  }
}
/** Install offline support. Upgrade an idle first visit to threaded inference,
 * but never replace a page where a person has started using the app. */
export async function shell(root, isIdle) {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register(new URL('sw.js', root), { scope: new URL('./', root).pathname });
    if (self.crossOriginIsolated || sessionStorage.getItem('oe-reload') || navigator.serviceWorker.controller) return;
    const w = reg.installing || reg.waiting || reg.active;
    if (!w) return;
    const activated = () => {
      if (w.state !== 'activated') return;
      w.removeEventListener('statechange', activated);
      if (isIdle()) { sessionStorage.setItem('oe-reload', '1'); location.reload(); }
    };
    w.addEventListener('statechange', activated);
    activated();
  } catch (e) { console.warn('offline mode unavailable', e); }
}

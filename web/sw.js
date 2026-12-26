// Offline after the first visit, and the headers that let the browser use
// several processor cores. Nothing here ever sends data.
const VERSION = 'dev';
const SHELL = 'oe-shell-' + VERSION, MODELS = 'oe-models';
const FILES = ['./', 'index.html', 'theme.css', 'landing.css', 'landing.js', 'manifest.webmanifest', 'app/', 'app/index.html', 'app/app.css', 'app/app.js', 'app/client.js', 'app/download.js', 'app/worker.js', 'app/speech.js',
  'core/engine.js', 'core/scene.js', 'core/narrator.js', 'core/find.js', 'core/text.js', 'core/product.js', 'core/sense.js', 'core/money.js', 'core/voice.js', 'core/lang.js', 'core/labels.js', 'core/sample.js',
  'core/i18n/en.json', 'core/i18n/he.json', 'core/i18n/index.json', 'models/models.json', 'assets/icons.svg', 'assets/logo.svg', 'assets/icon-192.png', 'assets/icon-512.png',
  'assets/fonts/rubik-latin-wght-normal.woff2', 'assets/fonts/rubik-hebrew-wght-normal.woff2',
  'vendor/ort/ort.wasm.min.mjs', 'vendor/ort/ort-wasm-simd-threaded.mjs', 'vendor/ort/ort-wasm-simd-threaded.wasm'];
self.addEventListener('install', (e) => e.waitUntil((async () => { const c = await caches.open(SHELL); await c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' }))); await self.skipWaiting(); })()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('oe-shell-') && k !== SHELL) await caches.delete(k);
  try { // forget model versions that are no longer used
    const man = await (await caches.match('models/models.json')).json(), keep = new Set(Object.values(man).map((m) => m.sha)), c = await caches.open(MODELS);
    for (const r of await c.keys()) if (!keep.has(new URL(r.url).searchParams.get('v'))) await c.delete(r);
  } catch { /* first run */ }
  await self.clients.claim();
})()));
const isolate = (r) => { if (!r || r.status === 0 || r.type === 'opaque') return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('.onnx')) {
    e.respondWith((async () => {
      const c = await caches.open(MODELS), hit = await c.match(e.request.url); if (hit) return isolate(hit);
      const r = await fetch(e.request.url); if (r.ok) { const [a, b] = r.body.tee(); e.waitUntil(c.put(e.request.url, new Response(b, { headers: r.headers })).catch(() => {})); return isolate(new Response(a, { headers: r.headers })); } return r;
    })()); return;
  }
  e.respondWith((async () => {
    const c = await caches.open(SHELL), hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return isolate(hit);
    try { return isolate(await fetch(e.request)); } catch (x) { if (e.request.mode === 'navigate') return isolate(await c.match(u.pathname.includes('/app') ? 'app/index.html' : 'index.html')); throw x; }
  })());
});

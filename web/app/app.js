import { Eyes, shell } from './client.js';
import { Speaker, Feel } from './speech.js';
import { Lang, MODES, FINDABLE } from '../core/engine.js';
const VERSION = '0.9.0';
const $ = (id) => document.getElementById(id), root = new URL('../', import.meta.url), q = new URLSearchParams(location.search);
const store = { ...{ lang: '', theme: 'auto', large: false, vibration: true, rate: 1, seen: false, facing: 'environment' }, ...JSON.parse(localStorage.getItem('openeyes') || '{}') };
const save = () => { try { localStorage.setItem('openeyes', JSON.stringify(store)); } catch { /* private mode */ } };
const icon = (n) => `<svg class="icon" aria-hidden="true"><use href="../assets/icons.svg#${n}"/></svg>`;
const strings = {}; let L, eyes, langs, mode = 'scene', target, paused = false, stream, ready = false, first = true, started = 0, tutorial = false, wake;
const feel = new Feel(); const speaker = new Speaker({ live: $('live'), onChunk: (t) => show(t), onVoiceMissing: () => voiceMissing() });
window.__openeyes = { speaker, get eyes() { return eyes; }, ticks: [], get firstMs() { return this._f; } };

const json = async (p) => (await fetch(new URL(p, root))).json();
const load = async (c) => strings[c] ||= await json(`core/i18n/${c}.json`);
function show(t) { const e = $('lastText'); e.textContent = t; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); }
const say = (k, v, o) => speaker.say(L.t(k, v), o);

function voiceMissing() {
  if (first && performance.now() - started < 12000) { setTimeout(voiceMissing, 400); return; } // the first description comes first
  if (store.noVoiceTold === store.lang) return; store.noVoiceTold = store.lang; save(); speaker.say(L.t('ui.noVoice', { lang: L.raw('name') }), { add: true });
}
async function setLang(code) {
  await Promise.all([load(code), load('en')]); L = new Lang(code, strings[code], strings.en); store.lang = code; save();
  document.documentElement.lang = code; document.documentElement.dir = L.rtl ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = L.t(e.dataset.t); });
  $('ver').textContent = L.t('ui.version', { v: VERSION }); $('sLang').value = code; paint(); speaker.setLang(L.raw('speech_tag'));
}
function paint() {
  $('modes').innerHTML = MODES.map((m) => `<button data-mode="${m}" aria-pressed="${m === mode}" aria-describedby="h-${m}">${icon({ scene: 'eye', face: 'users' }[m] || m)}<span>${L.t('modes.' + m)}</span><span id="h-${m}" hidden>${L.t('modeHints.' + m)}</span></button>`).join('');
  $('modes').setAttribute('aria-label', L.t('ui.app')); $('thingList').innerHTML = FINDABLE.map((k) => `<button data-thing="${k}">${L.thing(k)[0].toUpperCase() + L.thing(k).slice(1)}</button>`).join('');
  const p = $('pause'); p.querySelector('span').textContent = L.t(paused ? 'ui.resume' : 'ui.pause'); p.querySelector('use').setAttribute('href', '../assets/icons.svg#' + (paused ? 'play' : 'pause'));
  $('sLarge').setAttribute('aria-checked', store.large); $('sVib').setAttribute('aria-checked', store.vibration); $('sTheme').value = store.theme; $('sRate').value = store.rate;
}
function look() {
  if (store.theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = store.theme;
  if (store.large) { document.documentElement.dataset.large = ''; document.documentElement.style.setProperty('--fs', 1.35); } else { delete document.documentElement.dataset.large; document.documentElement.style.removeProperty('--fs'); }
  feel.vibration = store.vibration; speaker.rate = +store.rate;
}

async function camera() {
  if (q.get('image')) { return useImage(new URL(q.get('image'), location.href).href); }
  try {
    stream?.getTracks().forEach((t) => t.stop());
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: store.facing }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    const v = $('cam'); v.srcObject = stream; await v.play().catch(() => {}); v.hidden = false; $('still').hidden = true; eyes.source = v;
    const tr = stream.getVideoTracks()[0], cap = tr.getCapabilities?.() || {}; $('torch').hidden = !cap.torch;
    tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {}); return true;
  } catch (e) { say('ui.cameraDenied', null, { add: true }); $('photo').dataset.needed = '1'; return false; }
}
function useImage(url) { return new Promise((res) => { const i = $('still'); i.onload = () => { eyes.source = i; i.hidden = false; $('cam').hidden = true; res(true); }; i.onerror = () => res(false); i.src = url; }); }

/** The name of the mode and its warning, once per entry. Choosing what to find is still the same entry. */
function enter() { say('modeStart.' + mode, null, { label: true }); if (mode === 'find' && !target) say('find.choose', null, { add: true }); }
function startRecognition() {
  eyes.post({ type: 'start', lang: L.code, strings: strings[L.code], fallback: strings.en, mode, target, opts: { dayFirst: !(L.code === 'en' && /-US$/.test(navigator.language)) } });
}
function showFailure() {
  const text = L.t('ui.error');
  speaker.stop(); show(text); speaker.say(text);
}
function setMode(m, t) {
  if (eyes.failed) {
    eyes.restart();
    startRecognition();
  }
  if (m === mode && m !== 'find') { speaker.stop(); if (paused) resume(true); eyes.post({ type: 'again' }); return; } // pressed again: tell me now
  const entering = m !== mode; mode = m; target = t; feel.off(); speaker.stop(); clearBoxes(); if (paused) resume(true);
  if (entering) enter(); else if (!t) say('find.choose');
  if (m === 'find' && !t) { paint(); $('things').showModal(); return; }
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m)); eyes.post({ type: 'mode', mode: m, target: t });
}
function pause() { paused = true; eyes.post({ type: 'pause' }); feel.off(); speaker.stop(); say('ui.paused'); paint(); $('pause').focus(); }
function resume(q_) { paused = false; eyes.post({ type: 'resume' }); if (!q_) say('ui.ready'); paint(); }
function playTutorial() { tutorial = true; eyes.post({ type: 'pause' }); speaker.stop(); L.raw('tutorial').forEach((t, i) => speaker.say(t, { add: i > 0 })); const w = setInterval(() => { if (!speaker.speaking || !tutorial) { clearInterval(w); tutorial = false; if (!paused) eyes.post({ type: 'resume' }); } }, 300); }

function prepareEyes() {
  if (eyes) return;
  eyes = new Eyes({ preload: ['objects', 'seg'], then: ['depth', 'text_det', 'text_rec', 'money', 'faces'] }); wire();
}

async function begin(code) {
  speaker.unlock(); feel.audio(); started = performance.now(); prepareEyes(); if (eyes.failed) eyes.restart(); await setLang(code); $('welcome').hidden = true; $('app').hidden = false; document.title = L.t('ui.app');
  const cam = camera(); enter(); if (!ready) say('ui.loading', null, { add: true }); $('last').focus({ preventScroll: true });
  await cam; if (eyes.failed) showFailure(); else startRecognition(); if (mode === 'find' && !target) $('things').showModal();
  try { wake = await navigator.wakeLock?.request('screen'); } catch { /* not allowed */ }
}

function clearBoxes() { const c = $('over'); c.width = c.width; }
function boxes(list) {
  const c = $('over'), r = c.getBoundingClientRect(), d = devicePixelRatio || 1; c.width = r.width * d; c.height = r.height * d; const g = c.getContext('2d'), s = eyes.source; if (!s) return;
  const sw = s.videoWidth || s.naturalWidth, sh = s.videoHeight || s.naturalHeight, k = Math.max(c.width / sw, c.height / sh), ox = (c.width - sw * k) / 2, oy = (c.height - sh * k) / 2, css = getComputedStyle(document.documentElement), X = (x) => x * sw * k + ox, Y = (y) => y * sh * k + oy;
  g.lineWidth = 3 * d; g.strokeStyle = '#FFC24B'; g.font = `600 ${16 * d}px Rubik`; g.lineJoin = 'round';
  // The screen shows only the middle of a wide picture: draw what is really in view, and not too much.
  const seen = (b) => { if (b.quad) return true; const x0 = X(b.box[0]), x1 = X(b.box[2]), y0 = Y(b.box[1]), y1 = Y(b.box[3]); return Math.max(0, Math.min(c.width, x1) - Math.max(0, x0)) * Math.max(0, Math.min(c.height, y1) - Math.max(0, y0)) > 0.5 * (x1 - x0) * (y1 - y0); };
  let left = 5;
  for (const b of list) {
    if (!seen(b) || (b.label && left-- <= 0)) continue;
    g.setLineDash(b.sure ? [] : [8 * d, 8 * d]); g.beginPath(); if (b.quad) { for (let i = 0; i < 8; i += 2) g[i ? 'lineTo' : 'moveTo'](X(b.quad[i]), Y(b.quad[i + 1])); g.closePath(); } else g.roundRect(X(b.box[0]), Y(b.box[1]), (b.box[2] - b.box[0]) * sw * k, (b.box[3] - b.box[1]) * sh * k, 12 * d); g.stroke();
    if (b.label) { const w = g.measureText(b.label).width + 16 * d, x = Math.max(4, Math.min(c.width - w - 4, X(b.box[0]))), y = Math.max(4, Y(b.box[1])); g.fillStyle = '#FFC24B'; g.beginPath(); g.roundRect(x, y, w, 26 * d, 8 * d); g.fill(); g.fillStyle = '#1A1204'; g.textAlign = 'center'; g.fillText(b.label, x + w / 2, y + 19 * d); }
  }
}

/** Said once, and only in a quiet moment. */
function safety() { let quiet = 0; const w = setInterval(() => { quiet = speaker.speaking || paused || tutorial ? 0 : quiet + 1; if (quiet > 3) { clearInterval(w); save(); speaker.say(L.t('ui.safety'), { add: true }); } }, 250); }

function wire() {
  eyes.speaking = () => !first && speaker.speaking; // "getting ready" never holds back the first description
  let said = -1;
  eyes.on('ready', () => { ready = true; }).on('progress', ({ p }) => { if (!L || p >= 100) return; const s = Math.floor(p / 25); if (!speaker.speaking && s !== said) { said = s; say('ui.loadingFirst', { p }); } else show(L.t('ui.loadingFirst', { p })); });
  eyes.on('all', () => { if (L && !store.seen) { store.seen = true; save(); speaker.say(L.t('ui.offline'), { add: true }); } });
  eyes.on('event', (e) => {
    if (paused || tutorial || (e.kind === 'say' && (e.mode !== mode || (mode === 'find' && !target)))) return; // a late answer of the last mode must not sound like an answer of this one
    if (e.kind === 'say') { if (first) { first = false; window.__openeyes._f = performance.now() - started; window.__openeyes.openMs = performance.now(); } speaker.say(e.text, e); if (!store.safety) { store.safety = true; safety(); } } else if (e.kind === 'boxes') boxes(e.boxes); else if (e.kind === 'haptic') feel.haptic(e.level, e.once); else if (e.kind === 'tone') { feel.duck = speaker.speaking; feel.tone(e.freq); }
  });
  eyes.on('tick', (t) => { const k = window.__openeyes.ticks; k.push(t); if (k.length > 200) k.shift(); });
  eyes.on('loadError', () => { ready = false; if (L && !$('app').hidden && eyes.source) showFailure(); });
  eyes.on('command', ({ command: c }) => run(c));
  $('modes').onclick = (e) => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); };
  $('last').onclick = () => { const t = speaker.last || L.t('ui.ready'); speaker.stop(); speaker.say(t); };
  $('pause').onclick = () => (paused ? resume() : pause()); $('gear').onclick = () => { speaker.stop(); eyes.post({ type: 'pause' }); $('settings').showModal(); };
  document.querySelectorAll('dialog').forEach((d) => { d.querySelector('.close').onclick = () => d.close(); d.addEventListener('close', () => { if (d.id === 'things' && mode === 'find' && !target) setMode('scene'); else if (!paused && !tutorial) eyes.post({ type: 'resume' }); }); });
  $('thingList').onclick = (e) => { const b = e.target.closest('[data-thing]'); if (b) { target = b.dataset.thing; $('things').close(); setMode('find', b.dataset.thing); } };
  $('tut').onclick = () => { playTutorial(); $('settings').close(); };
  $('sLang').onchange = async (e) => { await setLang(e.target.value); eyes.post({ type: 'start', lang: L.code, strings: strings[L.code], fallback: strings.en, mode, target }); eyes.post({ type: 'pause' }); speaker.say(L.raw('name')); };
  $('sTheme').onchange = (e) => { store.theme = e.target.value; save(); look(); }; $('sRate').onchange = (e) => { store.rate = +e.target.value; save(); look(); say('ui.ready'); };
  $('sLarge').onclick = () => { store.large = !store.large; save(); look(); paint(); }; $('sVib').onclick = () => { store.vibration = !store.vibration; save(); look(); paint(); if (store.vibration) feel.pulse(0.6); };
  $('flipCam').onclick = async () => { store.facing = store.facing === 'environment' ? 'user' : 'environment'; save(); $('settings').close(); await camera(); }; $('photo').onclick = () => $('file').click();
  $('file').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; $('settings').close(); await useImage(URL.createObjectURL(f)); eyes.post({ type: 'again' }); };
  $('torch').onclick = async () => { const on = $('torch').getAttribute('aria-pressed') !== 'true'; try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }); $('torch').setAttribute('aria-pressed', on); say(on ? 'ui.torchOn' : 'ui.torchOff'); } catch { /* no torch */ } };
  $('mic').onclick = listen;
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || !L) return; const n = +e.key; if (n >= 1 && n <= 8) setMode(MODES[n - 1]); else if (e.key === 'r') $('last').click(); else if (e.key === 'p') $('pause').click(); else if (e.key === 'd') eyes.post({ type: 'again' }); });
  document.addEventListener('visibilitychange', async () => { if (!L) return; if (document.hidden) { eyes.post({ type: 'pause' }); feel.off(); speaker.stop(); } else if (!paused) { if (stream && stream.getVideoTracks()[0]?.readyState !== 'live') await camera(); eyes.post({ type: 'resume' }); try { wake = await navigator.wakeLock?.request('screen'); } catch { /* */ } } });
}
function run(c) {
  if (!c) return say('voice.notUnderstood'); if (c.type === 'mode') return setMode(c.value); if (c.type === 'find') return setMode('find', c.value || undefined);
  if (c.value === 'stop') pause(); else if (c.value === 'repeat') $('last').click(); else playTutorial();
}
/** Voice commands only where the browser can recognise speech on the device. */
async function listen() {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition, tag = L.raw('speech_tag'); let ok = false;
  try { if (R?.available) { const a = await R.available({ langs: [tag], processLocally: true }); if (a === 'downloadable' && navigator.onLine) await R.install?.({ langs: [tag], processLocally: true }); ok = a === 'available' || (a === 'downloadable' && await R.available({ langs: [tag], processLocally: true }) === 'available'); } } catch { /* */ }
  if (!ok) return say('voice.unavailable'); speaker.stop(); eyes.post({ type: 'pause' }); const r = new R(); r.lang = tag; r.processLocally = true; r.maxAlternatives = 3; show(L.t('voice.listening')); feel.pulse(0.5);
  let got = false; r.onresult = (e) => { got = true; eyes.post({ type: 'resume' }); eyes.post({ type: 'command', text: e.results[0][0].transcript }); }; r.onend = () => { if (!got) { eyes.post({ type: 'resume' }); say('voice.notUnderstood'); } }; r.start();
}

look(); shell(root, () => started === 0);
langs = await json('core/i18n/index.json'); $('langs').innerHTML = Object.entries(langs).map(([c, n]) => `<button lang="${c}" data-lang="${c}">${n}</button>`).join(''); $('sLang').innerHTML = Object.entries(langs).map(([c, n]) => `<option value="${c}">${n}</option>`).join('');
// Do not start a second model worker in a document about to reload for threads.
// An immediate first tap still starts the models synchronously in begin().
if (self.crossOriginIsolated || navigator.serviceWorker?.controller || !('serviceWorker' in navigator)) prepareEyes();
if (q.get('mode')) mode = q.get('mode');
$('langs').onclick = (e) => { const b = e.target.closest('[data-lang]'); if (b) begin(b.dataset.lang); };
if (store.lang && langs[store.lang] && navigator.userActivation?.hasBeenActive !== undefined) {
  // Returning visitor: the language is known, so one tap anywhere starts everything.
  await setLang(store.lang); $('langs').innerHTML = `<button lang="${store.lang}" data-lang="${store.lang}">${L.t('ui.start')}</button>` + Object.entries(langs).filter(([c]) => c !== store.lang).map(([c, n]) => `<button class="alt" lang="${c}" data-lang="${c}">${n}</button>`).join('');
  $('wt').textContent = 'OpenEyes'; $('langs').firstChild.focus();
}

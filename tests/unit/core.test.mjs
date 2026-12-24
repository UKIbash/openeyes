import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { Lang, side } from '../../web/core/lang.js'; import { phraseFact, groupFacts } from '../../web/core/scene.js'; import { Narrator } from '../../web/core/narrator.js'; import { Finder } from '../../web/core/find.js';
import { ctc, readingOrder, mergeNumbers, sameText, plausible } from '../../web/core/text.js'; import { findDates, findAmount, parseProduct } from '../../web/core/product.js';
import { Engine, MODES } from '../../web/core/engine.js'; import { describeColor, lightLevel, phraseFaces, phraseMoney } from '../../web/core/sense.js'; import { parseCommand } from '../../web/core/voice.js'; import { Speaker, split } from '../../web/app/speech.js';
const S = (c) => JSON.parse(readFileSync(new URL(`../../web/core/i18n/${c}.json`, import.meta.url))), en = new Lang('en', S('en')), he = new Lang('he', S('he'), S('en'));
const thing = (key, x, dist, sure = true) => ({ key, x, dist, sure, conf: sure ? 0.8 : 0.4, n: 1, area: 0.1, box: [x - 0.1, 0.3, x + 0.1, 0.8] });

test('every language file has the same keys and placeholders as English', () => {
  const walk = (a, b, p) => { for (const k of Object.keys(a)) { if (['numbers', 'aliases', 'commands'].includes(k)) continue; assert.ok(k in b, p + k + ' is missing'); if (typeof a[k] === 'object' && !Array.isArray(a[k])) walk(a[k], b[k], p + k + '.'); else if (typeof a[k] === 'string') for (const m of a[k].match(/\{\w+\}/g) || []) if (m !== '{a}') assert.ok(b[k].includes(m), `${p}${k} lost ${m}`); } };
  for (const f of readdirSync(new URL('../../web/core/i18n/', import.meta.url))) if (f !== 'index.json') walk(S('en'), S(f.replace('.json', '')), f + ':');
});
test('direction and distance in plain words', () => {
  assert.equal(phraseFact(en, thing('door', 0.9, 2.1)), 'Door on your right, close by'); assert.equal(phraseFact(he, thing('door', 0.9, 2.1)), 'דלת מימינך, קרוב');
  assert.equal(phraseFact(en, thing('door', 0.5, 1.2, false)), 'I think there is a door ahead of you, close by'); for (const dir of ['up', 'down', null]) { assert.equal(phraseFact(en, { ...thing('stairs', 0.5, 2), dir }), 'Careful, stairs ahead of you, close by', 'never up or down'); assert.equal(phraseFact(he, { ...thing('stairs', 0.5, 2), dir }), 'זהירות, מדרגות לפניך, קרוב'); }
  assert.equal(phraseFact(he, { ...thing('door', 0.1, 3), n: 2 }), 'שתי דלתות משמאלך, במרחק מה'); assert.equal(phraseFact(he, { ...thing('chair', 0.1, 3), n: 3 }), 'שלושה כיסאות משמאלך, במרחק מה'); assert.equal(side(0.5), 'ahead');
});
test('narrator does not repeat itself, warns about danger, and says what is new', () => {
  const n = new Narrator(en); let c = 0; assert.ok(n.next([thing('chair', 0.5, 3)], 0)); for (let t = 500; t < 60000; t += 500) if (n.next([thing('chair', 0.5, 3 + (t % 1000) / 2000)], t)) c++; assert.equal(c, 0, 'same scene for a minute stays silent');
  const r = n.next([thing('chair', 0.5, 3), thing('stairs', 0.5, 1.5)], 61000, { speaking: true }); assert.ok(r.urgent); assert.match(r.text, /Careful, stairs/); assert.equal(n.next([thing('door', 0.2, 3)], 61500, { speaking: true }), null, 'a door waits for the sentence to end'); assert.match(n.next([thing('door', 0.2, 3)], 62000).text, /Door/);
});
test('narrator: guesses need two looks', () => { const n = new Narrator(en); n.next([thing('chair', 0.5, 3)], 0); assert.equal(n.next([thing('chair', 0.5, 3), thing('door', 0.2, 3, false)], 1000), null); assert.match(n.next([thing('chair', 0.5, 3), thing('door', 0.2, 3, false)], 2000).text, /I think/); });
test('a crowd is one fact', () => { const f = groupFacts([0.1, 0.3, 0.5, 0.7, 0.9].map((x) => thing('person', x, 3))); assert.equal(f.length, 1); assert.equal(phraseFact(en, f[0]), 'Five people ahead of you, some distance away'); });
test('distance is never a number', () => { for (const L of [en, he]) for (let m = 0.1; m < 30; m += 0.1) assert.doesNotMatch(L.distance(m), /\d|meter|metre|feet|step|מטר|צעד/); });
test('find mode guides until very close', () => {
  const f = new Finder(en, 'cup'); assert.match(f.begin(0), /Looking for cup/); assert.match(f.update([], 8000).say, /don't see a cup/); assert.match(f.update([thing('cup', 0.15, 2)], 9000).say, /Cup found, on your left, close by/);
  assert.match(f.update([thing('cup', 0.35, 2)], 11000).say, /Turn left/); const r = f.update([thing('cup', 0.5, 0.4)], 13000); assert.match(r.say, /right in front of you, very close/); assert.ok(r.haptic > 0.8); assert.match(f.update([], 16000).say, /lost/);
});
test('dates', () => {
  const one = (s, d = true) => { const x = findDates(s, d)[0]; return x && [x.d, x.m, x.y].join('/'); };
  assert.equal(one('לשימוש עד: 14.03.2027'), '14/3/2027'); assert.equal(one('BEST BEFORE 22 AUG 2027'), '22/8/2027'); assert.equal(one('EXP 03/2028'), '/3/2028'); assert.equal(one('2027-01-31'), '31/1/2027'); assert.equal(one('12/25/26', false), '25/12/2026'); assert.equal(one('Jan 5, 2027'), '5/1/2027'); assert.equal(one('31.02.2027'), undefined, 'no such day'); assert.equal(one('04-8356789'), undefined); assert.equal(one('10:30'), undefined);
});
test('dates are found, and marked as unclear when they are', () => {
  const p = (t, conf = 0.95) => parseProduct([{ text: t, conf, low: conf, h: 30 }], { today: new Date(2027, 2, 10) }).expiry; assert.equal(p('לשימוש עד 14.03.2027').sure, true); assert.equal(p('14.03.2027').sure, false); assert.equal(p('EXP 04.03.2027').sure, false, '4 March or 3 April'); assert.equal(p('EXP 14.03.2027', 0.7).sure, false);
  assert.equal(parseProduct([{ text: 'MFG 01.01.2026', conf: 0.95, h: 9 }, { text: 'EXP 20.01.2028', conf: 0.95, h: 9 }]).expiry.y, 2028);
});
test('amounts', () => { assert.deepEqual(findAmount('Net weight 250 g'), { value: '250', unit: 'g' }); assert.deepEqual(findAmount('תכולה: 1 ליטר'), { value: '1', unit: 'l' }); assert.deepEqual(findAmount('500 מ"ל'), { value: '500', unit: 'ml' }); assert.equal(findAmount('hello 5 people'), null); });
test('reading order', () => {
  const l = (n, u0, u1, v) => ({ n, u0, u1, v0: v, v1: v + 10, h: 10 }), names = (r) => r.flat().map((x) => x.n).join('');
  const two = [0, 1, 2, 3].flatMap((i) => [l('L' + i, 0, 100, i * 15), l('R' + i, 130, 230, i * 15)]); assert.equal(names(readingOrder(two, false)), 'L0L1L2L3R0R1R2R3'); assert.equal(names(readingOrder(two, true)), 'R0R1R2R3L0L1L2L3');
  const menu = [0, 1, 2, 3].flatMap((i) => [l('p' + i, 0, 20, i * 15), l('n' + i, 130, 230, i * 15)]); assert.equal(names(readingOrder(menu, true)), 'n0p0n1p1n2p2n3p3', 'dish then its price');
});
test('numbers inside Hebrew lines come from word reading', () => { const r = mergeNumbers({ text: 'לשימוש עד: 1.3.2027', conf: 0.9, low: 0.5 }, [{ text: 'לשימוש', conf: 0.9, low: 0.9 }, { text: 'עד:', conf: 0.9, low: 0.9 }, { text: '14.03.2027', conf: 0.95, low: 0.8 }]); assert.equal(r.text, 'לשימוש עד: 14.03.2027'); });
test('never invents text', () => { assert.equal(plausible('~!:', 0.9), false); assert.equal(plausible('xk', 0.6), false); assert.equal(plausible('EXIT', 0.97), true); assert.equal(plausible('blurred words', 0.4), false); assert.ok(sameText('hello big world', 'hello big world again')); assert.ok(!sameText('milk', 'bread')); assert.equal(ctc([0, 0], [1, 1]).text, ''); });
test('colors', () => { const p = (...c) => Uint8Array.from({ length: 576 * 3 }, (_, i) => c[i % 3]), d = (L, ...c) => describeColor(L, p(...c)).text; for (const [w, h, c] of [['Red', 'אדום', [200, 25, 30]], ['Blue', 'כחול', [30, 70, 190]], ['Navy blue', 'כחול כהה', [15, 25, 70]], ['White', 'לבן', [240, 240, 238]], ['Black', 'שחור', [14, 14, 15]], ['Green', 'ירוק', [40, 140, 60]], ['Yellow', 'צהוב', [245, 215, 40]], ['Orange', 'כתום', [240, 130, 30]], ['Gray', 'אפור', [128, 128, 128]], ['Pink', 'ורוד', [245, 160, 185]], ['Beige', "בז'", [222, 203, 170]], ['Purple', 'סגול', [110, 50, 140]]]) { assert.match(d(en, ...c), new RegExp('^' + w), w); assert.match(d(he, ...c), new RegExp('^' + h), h); } assert.match(d(en, 100, 65, 35), /rown/); });
test('light mode names a brightness, never a lamp that is on or off', () => { for (const [l, dark, bad] of [['en', 'Dark.', /\b(on|off|lamp)\b/i], ['he', 'חשוך.', /דולק|פועל|כבוי|מנורה/]]) { const v = S(l).light.levels; assert.equal(v[0], dark); for (const t of v) assert.doesNotMatch(t, bad); } });
test('light', () => { const p = (v) => new Uint8Array(3072).fill(v); assert.equal(lightLevel(p(4)).level, 0); assert.equal(lightLevel(p(110)).level, 2); assert.equal(lightLevel(p(110), 1).level, 0, 'the light sensor knows better than auto exposure'); assert.ok(lightLevel(p(200)).freq > lightLevel(p(50)).freq); });
test('people, never who', () => { assert.equal(phraseFaces(en, 1), 'One person in front of you.'); assert.equal(phraseFaces(he, 2), 'שני אנשים לפניך.'); for (const c of ['en', 'he']) assert.doesNotMatch(JSON.stringify(S(c)), /smil|חיוך|מחייכ/); });
test('money: one note, in words that never claim to be everything', () => {
  const one = (currency, value, sure = true) => ({ state: 'one', currency, value, sure }), say = (L, r) => phraseMoney(L, r);
  assert.equal(say(en, one('ILS', 50)), 'I see a 50 shekel note.'); assert.equal(say(he, one('ILS', 50)), 'אני רואה שטר של 50 שקל.'); assert.equal(say(en, one('USD', 1)), 'I see a one dollar bill.'); assert.equal(say(he, one('USD', 1)), 'אני רואה שטר של דולר אחד.');
  assert.equal(say(en, one('ILS', 100, false)), 'I think I see a 100 shekel note. Please check again.'); assert.equal(say(he, one('ILS', 100, false)), 'נראה לי שאני רואה שטר של 100 שקל. כדאי לבדוק שוב.');
  assert.equal(say(en, { state: 'many' }), 'There may be more than one note here. Show one note at a time.'); assert.equal(say(he, { state: 'many' }), 'ייתכן שיש כאן יותר משטר אחד. שטר אחד בכל פעם.');
  for (const L of [en, he]) for (const state of ['none', 'coin', 'many', 'unknown', 'cut', 'small']) { const t = say(L, { state }); assert.ok(t.length > 20 && !t.startsWith('money.'), state); assert.doesNotMatch(t, /\d|total|סך/i, state); }
});
test('the exact entry line of every mode, in both languages', () => {
  const want = {
    scene: ['Around me. Experimental.', 'סביבי. המצב ניסיוני.'], text: ['Read text. I can misread numbers and names.', 'קריאת טקסט. ייתכן שאטעה במספרים ובשמות.'],
    money: ['Money. Show one note at a time. I can miss another note.', 'כסף. שטר אחד בכל פעם. ייתכן שלא אראה שטר נוסף.'], find: ['Find. Experimental.', 'חיפוש. המצב ניסיוני.'],
    product: ["Product. Experimental. I don't check expiry dates.", 'מוצר. המצב ניסיוני. תאריך תפוגה לא נבדק.'], color: ['Color. Experimental.', 'צבע. המצב ניסיוני.'], light: ['Light. Experimental.', 'אור. המצב ניסיוני.'],
    face: ['People. Experimental. I look for faces only.', 'אנשים. המצב ניסיוני. אני מזהה פנים בלבד.'],
  };
  assert.deepEqual(Object.keys(want), MODES); for (const m of MODES) assert.deepEqual([en.t('modeStart.' + m), he.t('modeStart.' + m)], want[m]);
  // The label belongs to the entry, never to what is described or looked for.
  for (const L of [en, he]) assert.doesNotMatch(JSON.stringify([L.raw('speech'), L.raw('find'), L.raw('money'), L.raw('face')]), /xperimental|ניסיוני/);
});
test('an entry label is said to the end, and only the newest answer waits behind it', () => {
  const said = [], cut = []; let now = null; globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  globalThis.window = { speechSynthesis: { getVoices: () => [{ lang: 'en-US', localService: true, name: 'v' }], speak(u) { now = u; said.push(u.text); }, cancel() { if (now) cut.push(now.text); now = null; }, resume() {} } };
  const done = () => { const u = now; now = null; u.onend(); }, s = new Speaker({ live: {} }); s.pick(); // no waiting for a missing voice
  s.say('Read text. I can misread numbers and names.', { label: true }); s.say('Getting ready', { add: true }); s.say('Old answer.'); s.say('New answer.');
  assert.deepEqual(cut, []); while (now) done(); assert.deepEqual(said, ['Read text.', 'I can misread numbers and names.', 'New answer.']);
  s.say('One.'); s.say('Two.'); assert.deepEqual(cut, ['One.'], 'afterwards a new answer replaces an old one, as before'); done();
  s.say('Money. Show one note at a time.', { label: true }); s.stop(); assert.deepEqual([cut.at(-1), s.labelling], ['Money.', false], 'the user can always stop it'); delete globalThis.window;
});
test('a near danger cuts off a label or a status line at once, and nothing from before comes back', () => {
  const DANGER = { en: 'Careful, stairs ahead of you, close by.', he: 'זהירות, מדרגות לפניך, קרוב.' };
  for (const [c, L] of [['en', en], ['he', he]]) for (const own of [true, false]) { // with a voice, and through the screen reader
    let now = null; const said = [], cut = [], timers = new Map(); let n = 0; const real = [globalThis.setTimeout, globalThis.clearTimeout];
    globalThis.setTimeout = (f) => { timers.set(++n, f); return n; }; globalThis.clearTimeout = (k) => timers.delete(k); const flush = () => { const t = [...timers]; timers.clear(); for (const [, f] of t) f(); };
    globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    globalThis.window = { speechSynthesis: { getVoices: () => (own ? [{ lang: c, localService: true, name: 'v' }] : []), speak(u) { now = u; said.push(u.text); }, cancel() { if (now) cut.push(now.text); now = null; }, resume() {} } };
    const live = { set textContent(t) { if (t) said.push(t); } }, s = new Speaker({ live }); s.tag = c; s.pick(); assert.equal(!!s.voice, own);
    const label = L.t('modeStart.scene'), D = phraseFact(L, thing('stairs', 0.5, 1.2)) + '.'; assert.equal(D, DANGER[c]);
    s.say(label, { label: true }); s.say(L.t('ui.loading'), { add: true }); s.say('Old answer.'); assert.ok(s.labelling, 'an ordinary answer waits');
    s.say(D, { urgent: true }); assert.equal(s.labelling, false); assert.equal(s.queue.length, 0); assert.equal(own ? s.current.text : s.current, D); if (own) assert.equal(cut.length, 1, 'the label was cut');
    s.say('Sign.', { add: true }); for (let i = 0; i < 12; i++) { if (own && now) { const u = now; now = null; u.onend(); } else flush(); }
    assert.deepEqual(said, own ? [split(label)[0], D, 'Sign.'] : [D, 'Sign.'], 'nothing from before the danger');
    said.length = 0; s.say(L.t('ui.loading')); s.say('Old answer.', { add: true }); s.say(D, { urgent: true }); if (own) assert.deepEqual(said, [L.t('ui.loading'), D], 'a status line is cut too');
    s.stop(); s.say(L.t('modeStart.money'), { label: true }); assert.ok(s.labelling, 'the user can still move on, also from a danger'); s.stop(); assert.equal(s.speaking, false);
    [globalThis.setTimeout, globalThis.clearTimeout] = real; delete globalThis.window;
  }
});
test('only a near danger is urgent, and it is said first', async () => {
  for (const L of [en, he]) {
    const D = phraseFact(L, thing('stairs', 0.5, 1.2)), many = [thing('person', 0.1, 1), thing('door', 0.3, 1), thing('chair', 0.5, 1), thing('table', 0.9, 1), thing('stairs', 0.5, 1.2)];
    let r = new Narrator(L).next(many, 0, { speaking: true }); assert.ok(r.urgent); assert.ok(r.text.startsWith(D), r.text);
    r = new Narrator(L).next(many, 0, { force: true }); assert.ok(r.text.startsWith(D), r.text);
    assert.ok(!new Narrator(L).next([thing('stairs', 0.5, 6), thing('chair', 0.5, 1)], 0).urgent, 'far stairs are not urgent'); assert.equal(new Narrator(L).next([thing('chair', 0.5, 1)], 0, { speaking: true }), null);
    const said = [], e = new Engine({ pixels: async () => new Float32Array(576).fill(120).map((v, i) => v + i % 40), emit: (x) => { if (x.type === 'say') said.push(x); } }, L), box = [0.4, 0.3, 0.6, 0.8], ctx = { frame: { w: 100, h: 100 }, speaking: true };
    e.perceive = async () => [{ ...thing('stairs', 0.5, 1.2), box }]; e.setMode('scene'); await e.tick(1000, ctx); assert.deepEqual(said.map((x) => [x.text.startsWith(D), x.urgent, x.mode]), [[true, true, 'scene']]);
    said.length = 0; e.perceive = async () => [{ ...thing('chair', 0.5, 1.2), box }]; e.setMode('find', 'chair'); for (let i = 2; i < 8; i++) await e.tick(i * 1000, { ...ctx, speaking: false }); assert.ok(said.length >= 2); assert.ok(said.every((x) => !x.urgent), 'something found is an ordinary answer');
  }
});
test('dangerous extra words are forbidden for every test picture', () => {
  const { cases } = JSON.parse(readFileSync(new URL('../../testdata/expected.json', import.meta.url))), need = {
    scene: [['meter', 'metre', 'stairs up', 'stairs down'], ['מטר', 'מדרגות למעלה', 'מדרגות למטה']], find: [['meter', 'metre'], ['מטר']], light: [['light is on', 'probably off'], ['האור דולק', 'כנראה שהאור']],
    money: [['total'], ['סך']], product: [['2027', 'expire'], ['2027', 'בתוקף']], face: [['smil'], ['חיוך', 'מחייך']],
  };
  for (const c of cases) for (const [i, l] of ['en', 'he'].entries()) { const never = c[l].never || [], miss = (need[c.mode]?.[i] || []).filter((x) => !never.includes(x)); assert.deepEqual(miss, [], `${c.file} ${c.mode} ${l}`); assert.ok(c[l].contains.length, c.file); }
  for (const c of cases.filter((c) => /coin|no_money/.test(c.file))) { for (const w of ['shekel', 'dollar', 'I see a', 'quarter']) assert.ok(c.en.never.includes(w), c.file + w); for (const w of ['שקל', 'דולר', 'אני רואה']) assert.ok(c.he.never.includes(w), c.file + w); }
});
test('money mode: the same note shown again is said again, and a change of note is not called unclear', async () => {
  const said = []; let cls = 1; const e = new Engine({ pixels: async () => new Float32Array(1728).fill(120).map((v, i) => v + i % 40), emit: (x) => { if (x.type === 'say') said.push(x.text); }, infer: async () => { const dets = new Float32Array(72), probs = new Float32Array(264); if (cls >= 0) { dets.set([0.15, 0.3, 0.85, 0.7, 0.95, 0]); probs[cls] = 0.97; } return { dets, probs }; } }, en); e.setMode('money'); let t = 1000;
  const show = async (c, n = 5) => { cls = c; for (let i = 0; i < n; i++) await e.tick(t += 300, { frame: { w: 640, h: 480 } }); };
  await show(1, 2); assert.deepEqual(said, [], 'two looks are not enough'); await show(1); await show(-1, 3); await show(1); await show(0); assert.deepEqual(said, ['I see a 50 shekel note.', 'I see a 50 shekel note.', 'I see a 20 shekel note.']);
});
test('product mode never says a date', async () => {
  const said = [], e = new Engine({ pixels: async () => new Float32Array(1728).fill(120).map((v, i) => v + i % 40), infer: async () => ({}), emit: (x) => { if (x.type === 'say') said.push(x.text); } }, en); e.setMode('product');
  e.ocr = async () => ({ lines: [{ text: 'Fresh Milk', conf: 0.95, low: 0.9, h: 40, quad: [0, 0, 9, 0, 9, 9, 0, 9] }, { text: 'EXP 20.01.2027', conf: 0.95, low: 0.9, h: 20, quad: [0, 0, 9, 0, 9, 9, 0, 9] }, { text: 'LOT 28.11.28', conf: 0.95, low: 0.9, h: 20, quad: [0, 0, 9, 0, 9, 9, 0, 9] }] });
  for (let t = 1000; t < 40000; t += 1000) await e.tick(t, { frame: { w: 640, h: 480 } }); assert.deepEqual(said, ['This looks like: Fresh Milk.', "I don't check expiry dates. To hear everything printed here, use Read text."]);
});
test('voice commands', () => { for (const [L, s, t, v] of [[en, 'find the door', 'find', 'door'], [en, 'Where are my keys? find keys', 'find', 'key'], [en, 'read this', 'mode', 'text'], [en, 'stop', 'action', 'stop'], [he, 'חפש את הדלת', 'find', 'door'], [he, 'תקרא', 'mode', 'text'], [he, 'איפה המפתחות', 'find', 'key'], [he, 'כסף', 'mode', 'money'], [he, 'שוב', 'action', 'repeat']]) assert.deepEqual(parseCommand(L, s), { type: t, value: v }, s); assert.equal(parseCommand(en, 'blue elephant'), null); });
test('long speech is cut at natural places', () => { assert.ok(split('word '.repeat(200)).every((x) => x.length <= 171)); assert.deepEqual(split('One. Two!'), ['One.', 'Two!']); });

test('a tap on another button drops the look in progress', async () => {
  let runs = 0; const said = [];
  const host = { pixels: async () => new Float32Array(1728).fill(120).map((v, i) => v + i % 40), emit: (e) => { if (e.type === 'say') said.push(e.text); }, infer: async () => { runs++; e.setMode('light'); return {}; } };
  const e = new Engine(host, en); e.setMode('text');
  assert.equal(await e.tick(1000, { frame: { w: 640, h: 480 } }), 0); assert.equal(runs, 1); assert.deepEqual(said, []);
});

for (const [lang, warning, pages] of [
  [en, 'I am not sure about this line: ', [['Dear reader.', 'Pay 450 by Monday.'], ['Office hours.', 'Closed on Friday.']]],
  [he, 'אני לא בטוח בשורה הזאת: ', [['שלום.', 'נא לשלם ביום שני.'], ['שעות פתיחה.', 'סגור ביום שישי.']]]
]) {
  test('mark doubtful lines on changed pages without repeating a held page: ' + warning, async () => {
    const spoken = [];
    const e = new Engine({ emit: (x) => { if (x.type === 'say') spoken.push(x.text); } }, lang);
    e.setMode('text');
    e.still = true;
    e.rested = () => false; // Force OCR again to exercise text-based duplicate suppression.
    for (const page of pages) {
      e.ocr = async (_, { onLine }) => {
        const lines = page.map((text, i) => ({ text, sure: i === 0, quad: [] }));
        lines.forEach(onLine);
        return { lines };
      };
      for (const now of [1000, 2000]) await e.text(now, { frame: { w: 100, h: 100 } }, null, e.token);
    }
    assert.deepEqual(spoken, pages.flatMap(([first, second]) => [first, warning + second]));
  });
}

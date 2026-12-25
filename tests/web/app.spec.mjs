import { readFileSync } from 'node:fs';
import { test, expect, log } from './base.mjs'; import AxeBuilder from '@axe-core/playwright';
const said = (p) => p.evaluate(() => window.__openeyes.speaker.log.map((x) => x.text));
async function open(page, { q = '', lang = 'en' } = {}) {
  const home = new URL(test.info().project.use.baseURL).origin, errors = []; page.on('pageerror', (e) => errors.push(e.message)); const foreign = []; page.on('request', (r) => { if (!r.url().startsWith(home + '/') && !/^(blob|data):/.test(r.url())) foreign.push(r.url()); });
  await page.goto('app/' + q); await page.waitForFunction(() => self.crossOriginIsolated && document.querySelector('[data-lang]') && window.__openeyes); await page.waitForTimeout(300);
  return { errors, foreign, start: async () => { await page.click(`[data-lang=${lang}]`); await page.waitForFunction(() => window.__openeyes.firstMs > 0, null, { timeout: 120000 }); } };
}
const pic = (f, mode, extra = '') => `?image=/openeyes/__test/${f}&mode=${mode}${extra}`;
const axe = async (page, name) => { const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); expect(r.violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]); };

for (const lang of ['en', 'he']) test(`fresh start with the camera, one tap to the first description (${lang})`, async ({ page }) => {
  const s = await open(page, { lang }); await axe(page, 'welcome'); await s.start(); log(`first description after tap, first visit incl. model start (${lang}): ${Math.round(await page.evaluate(() => window.__openeyes.firstMs))} ms ${await page.evaluate(() => JSON.stringify(window.__openeyes.ticks.slice(-1)[0]))}`);
  expect(await page.getAttribute('html', 'dir')).toBe(lang === 'he' ? 'rtl' : 'ltr'); await axe(page, 'main');
  for (const b of await page.locator('#app button:visible').all()) { expect((await b.textContent()).trim().length).toBeGreaterThan(1); const r = await b.boundingBox(); expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(48); }
  await page.click('#gear'); await axe(page, 'settings'); await page.click('#sLarge'); await axe(page, 'settings large'); await page.selectOption('#sTheme', 'light'); await page.waitForTimeout(400); await axe(page, 'settings light'); await page.click('#settings .close'); await axe(page, 'main light large');
  await page.click('[data-mode=find]'); await expect(page.locator('#things')).toBeVisible(); await axe(page, 'things'); await page.click('[data-thing=door]'); await page.waitForFunction(() => window.__openeyes.speaker.log.length > 0);
  for (const m of ['text', 'money', 'product', 'color', 'light', 'face', 'scene']) { const n = (await said(page)).length; await page.click(`[data-mode=${m}]`); await page.waitForFunction((k) => window.__openeyes.speaker.log.length > k, n); expect(await page.getAttribute(`[data-mode=${m}]`, 'aria-pressed')).toBe('true'); }
  await page.click('#pause'); await page.click('#pause'); await page.click('#last'); expect(s.errors).toEqual([]); expect(s.foreign, 'no request to any other address').toEqual([]);
});
test('keyboard only', async ({ page }) => { const s = await open(page); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.__openeyes.firstMs > 0, null, { timeout: 120000 }); await page.keyboard.press('6'); expect(await page.getAttribute('[data-mode=color]', 'aria-pressed')).toBe('true'); expect(s.errors).toEqual([]); });
test('second visit: speaks within three seconds of opening', async ({ page }) => {
  const s = await open(page); await s.start(); await page.waitForFunction(() => window.__openeyes.ticks.slice(-1)[0]?.loads.faces, null, { timeout: 120000 }); const all = [];
  for (let i = 0; i < 3; i++) { await page.reload(); await page.waitForFunction(() => document.querySelector('[data-lang=en]') && window.__openeyes); await page.click('[data-lang=en]'); await page.waitForFunction(() => window.__openeyes.openMs > 0, null, { timeout: 60000 }); all.push(Math.round(await page.evaluate(() => window.__openeyes.openMs))); }
  log(`second visit, first words after opening the page: ${all.join(', ')} ms; ${await page.evaluate(() => JSON.stringify(window.__openeyes.ticks.slice(-1)[0]))}`); if (process.env.CI) expect(Math.min(...all)).toBeLessThan(3000);
});
for (const [f, lang, want] of [['letter-he.jpg', 'he', 'עיריית חיפה'], ['letter-en.jpg', 'en', 'Riverside']]) test(`reading starts within two seconds (${lang})`, async ({ page }) => {
  const s = await open(page, { lang, q: pic(f, 'color') }); await s.start(); await page.waitForFunction(() => window.__openeyes.ticks.slice(-1)[0]?.loads.text_rec, null, { timeout: 120000 }); await page.waitForTimeout(1500); const all = [];
  for (let i = 0; i < 3; i++) { all.push(Math.round(await page.evaluate(async (w) => { const t = performance.now(); document.querySelector('[data-mode=text]').click(); for (;;) { const x = window.__openeyes.speaker.log.find((y) => y.t > t && y.text.includes(w)); if (x) return x.t - t; await new Promise((r) => setTimeout(r, 20)); } }, want))); await page.click('[data-mode=color]'); await page.waitForTimeout(700); }
  log(`reading starts (${lang}): ${all.join(', ')} ms`); if (process.env.CI) expect(Math.min(...all)).toBeLessThan(2000);
});
test('works offline after the first visit, and starts quickly', async ({ page, context }) => {
  const s = await open(page, { lang: 'he', q: pic('letter-he.jpg', 'text') }); await s.start(); await page.waitForFunction(async () => { const m = Object.values(await (await fetch('../models/models.json')).json()), c = await caches.open('oe-models'); return (await c.keys()).length >= m.length; }, null, { timeout: 120000, polling: 500 });
  await page.evaluate(async () => (await caches.open('oe-shell-dev')).add('/openeyes/__test/letter-he.jpg')); // the camera's stand-in
  await context.setOffline(true); await page.reload(); await page.waitForSelector('[data-lang=he]'); await page.click('[data-lang=he]'); await page.waitForFunction(() => window.__openeyes.speaker.log.some((x) => x.text.includes('עיריית חיפה')), null, { timeout: 120000 }); log('offline reload reads the Hebrew letter');
  await page.goto('./'); await expect(page.locator('h1')).toBeVisible(); expect(s.errors).toEqual([]);
});
for (const [f, mode, lang, want] of [['letter-en.jpg', 'text', 'en', 'Riverside Library'], ['label-he.jpg', 'product', 'he', 'ליטר אחד'], ['room.jpg', 'scene', 'en', 'air'], ['sign-exit-he.jpg', 'text', 'he', 'יציאת חירום']]) test(`browser says the right thing: ${f} ${lang}`, async ({ page }) => {
  const s = await open(page, { lang, q: pic(f, mode) }); await s.start(); await page.waitForFunction((w) => window.__openeyes.speaker.log.some((x) => x.text.includes(w)), want, { timeout: 60000 }); const t = await page.evaluate(() => { const k = window.__openeyes.ticks.filter((x) => x.ms > 60).map((x) => x.ms).sort((a, b) => a - b); return k[k.length >> 1]; }); log(`${f} ${lang}: first words ${Math.round(await page.evaluate(() => window.__openeyes.firstMs))} ms after the tap, median look ${Math.round(t)} ms: ${(await said(page)).join(' ')}`); expect(s.errors).toEqual([]);
});

const pictures = JSON.parse(readFileSync(new URL('../../testdata/expected.json', import.meta.url))).cases;
for (const lang of ['en', 'he']) test(`complete uncertain banknote answer (${lang})`, async ({ page }) => {
  const file = 'money-usd_5_note.jpg';
  const expected = pictures.find((c) => c.file === 'images/' + file && c.mode === 'money');
  const s = await open(page, { lang, q: pic(file, 'money') });
  // Capture recognition only, without the welcome, voice or safety announcements.
  await page.evaluate(() => {
    const speaker = window.__openeyes.speaker, say = speaker.say.bind(speaker);
    window.answers = [];
    speaker.say = (text, options) => {
      if (options?.kind === 'say') window.answers.push(text);
      return say(text, options);
    };
  });
  await s.start();
  await page.waitForFunction((n) => window.__openeyes.ticks.length >= n, expected.ticks);
  expect(await page.evaluate(() => window.answers.join(' '))).toBe(expected[lang].exact);
  expect(s.errors).toEqual([]);
});

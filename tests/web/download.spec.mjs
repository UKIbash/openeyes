import { test, expect } from './base.mjs';
import { readFileSync } from 'node:fs';

test.use({ serviceWorkers: 'block' });
for (const lang of ['en', 'he']) {
  const message = JSON.parse(readFileSync(new URL(`../../web/core/i18n/${lang}.json`, import.meta.url))).ui.error;
  test(`demo can retry a failed startup and a failed banknote download (${lang})`, async ({ page }) => {
    await page.route('**/models/models.json', (r) => r.fulfill({ status: 503 }), { times: 1 });
    let blocked = true;
    await page.route('**/models/money.onnx*', (r) => blocked ? r.fulfill({ status: 503 }) : r.continue());
    await page.goto(`./?lang=${lang}`);
    const pick = page.locator('[data-pick=money]');
    for (let i = 0; i < 2; i++) {
      await pick.click();
      await expect(page.locator('#status')).toHaveText(message, { timeout: 60000 });
      await expect(page.locator('#heard')).toHaveText(message);
    }
    blocked = false;
    await pick.click();
    await expect(page.locator('#status')).toHaveText(lang === 'he' ? /חושב בדפדפן/ : /Computed in this browser/, { timeout: 60000 });
  });

  test(`stalled banknote download warns once and a second tap retries (${lang})`, async ({ page }) => {
    await page.route('**/models/money.onnx*', () => {}, { times: 1 });
    await page.goto('app/?mode=money&image=/openeyes/__test/money-usd_5_note.jpg');
    await page.click(`[data-lang=${lang}]`);
    await page.waitForFunction((text) => window.__openeyes.speaker.log.some((x) => x.text === text), message, { timeout: 90000 });
    await expect(page.locator('#lastText')).toContainText(message.split('.')[0]);
    await page.click('[data-mode=money]');
    await page.waitForFunction(() => window.__openeyes.firstMs > 0, null, { timeout: 60000 });
    expect(await page.evaluate((text) => window.__openeyes.speaker.log.filter((x) => x.text === text).length, message)).toBe(1);
  });
}

import { test, expect } from './base.mjs';
import { readFileSync } from 'node:fs';
const messages = (lang) => JSON.parse(readFileSync(new URL(`../../web/core/i18n/${lang}.json`, import.meta.url)));

// Hold registration, not the model or the response: release it only after the
// first choice. A fresh context starts with a real, uncontrolled document.
async function holdRegistration(page) {
  await page.addInitScript(() => {
    const original = ServiceWorkerContainer.prototype.register;
    let resume;
    const gate = new Promise((done) => { resume = done; });
    window.releaseRegistration = resume;
    ServiceWorkerContainer.prototype.register = async function (...args) {
      await gate;
      return original.apply(this, args);
    };
  });
}

async function holdModels(page) {
  let releaseModels;
  const models = new Promise((resolve) => { releaseModels = resolve; });
  await page.route('**/models/models.json', async (route) => { await models; await route.continue(); });
  return releaseModels;
}

test('a demo picture chosen before offline installation finishes still answers', async ({ page }) => {
  await holdRegistration(page);
  const releaseModels = await holdModels(page);
  await page.goto('?lang=en', { waitUntil: 'commit' });
  await page.locator('[data-pick=room]').click();
  await page.evaluate(() => window.releaseRegistration());
  await expect(page.locator('#heard')).toHaveText(messages('en').ui.loading);
  releaseModels();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await expect(page.locator('[data-pick=room]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#status')).toContainText('Computed in this browser', { timeout: 120000 });
  await expect(page.locator('#heard')).not.toBeEmpty();
});

test('a language chosen on a slow first visit survives offline installation', async ({ page }) => {
  await holdRegistration(page);
  const releaseModels = await holdModels(page);
  await page.goto('app/?image=/openeyes/__test/room.jpg', { waitUntil: 'commit' });
  await page.locator('[data-lang=he]').click({ timeout: 10000 });
  await expect(page.locator('#app')).toBeVisible();
  await page.waitForFunction((text) => window.__openeyes.speaker.log.some((s) => s.text === text), messages('he').ui.loading);
  releaseModels();
  await page.evaluate(() => window.releaseRegistration());
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.waitForFunction(() => window.__openeyes.firstMs > 0, null, { timeout: 120000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'he');
  await expect(page.locator('#welcome')).toBeHidden();
});

// Ordinary install, no registration or model gate: press as soon as a button exists.
test('an immediate picture press on a normal first visit is answered', async ({ page }) => {
  await page.goto('?lang=he', { waitUntil: 'commit' });
  await page.locator('[data-pick=room]').click();
  await expect(page.locator('#status')).toContainText('חושב בדפדפן הזה', { timeout: 120000 });
  await expect(page.locator('[data-pick=room]')).toHaveAttribute('aria-pressed', 'true');
});

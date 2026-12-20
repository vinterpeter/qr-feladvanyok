/**
 * Áramkör e2e (U4, gyors változat a rendtől eltérve): betölt, a megoldó koppintásaival
 * az izzó felgyullad és jutalmat ad; előtte nem ég; az elem és az izzó nem forog;
 * görgetés nélkül elfér, az érintési célok legalább 48 px.
 */
import type { Page } from '@playwright/test';
import { ALLO, FEKVO, betolt, expect, kiadas, test } from './segedek';

interface Kiadas {
  palya: { meret: number };
  /** [sor, oszlop, koppintások száma] */
  megoldas: Array<[number, number, number]>;
  generalasok: number;
}

const UT = 'aramkor/';
const KEPEK = process.env.QRF_KEPEK;

const mezo = (page: Page, s: number, o: number) => page.locator(`.aram-mezo[data-s="${s}"][data-o="${o}"]`);

async function koppint(page: Page, s: number, o: number, db: number) {
  for (let i = 0; i < db; i++) await mezo(page, s, o).tap();
}

test('az áramkör betölt, az izzó kezdetben nem ég', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  await expect(page.locator('.aram-mezo')).toHaveCount(k.palya.meret * k.palya.meret);
  await expect(page.locator('.aram-mezo[data-t="elem"]')).toHaveCount(1);
  await expect(page.locator('.aram-mezo[data-t="izzo"]')).toHaveCount(1);
  await expect(page.locator('.aram-plusz')).toHaveCount(1);
  await expect(page.locator('.aram-minusz')).toHaveCount(1);
  await expect(page.locator('[data-jatekter]')).not.toHaveAttribute('data-allapot', 'eg');
  await expect(page.locator('.utasitas')).toHaveText('Forgasd el a vezetékeket, hogy világítson a lámpa!');
  await expect(page.locator('.jutalom')).toBeHidden();
});

test('a megoldással felgyullad az izzó és jutalmat ad; utána zárolt', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  expect(k.megoldas.length).toBeGreaterThanOrEqual(3);
  const [utolso, ...elotte] = [...k.megoldas].reverse();
  for (const [s, o, db] of elotte.reverse()) await koppint(page, s, o, db);
  // Egy darab még rossz irányban áll: nem ég (negatív eset).
  await expect(page.locator('[data-jatekter]')).not.toHaveAttribute('data-allapot', 'eg');
  await expect(page.locator('.jutalom')).toBeHidden();
  await koppint(page, utolso![0], utolso![1], utolso![2]);
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-allapot', 'eg');
  await expect(page.locator('.aram-racs')).toHaveClass(/aram-eg/);
  await expect(page.locator('.jutalom')).toBeVisible();
  const forg = await mezo(page, utolso![0], utolso![1]).getAttribute('data-forg');
  await mezo(page, utolso![0], utolso![1]).tap({ force: true });
  await expect(mezo(page, utolso![0], utolso![1])).toHaveAttribute('data-forg', forg!);
  if (KEPEK) await page.screenshot({ path: `${KEPEK}/aramkor-eg.png` });
});

test('az „Új pálya” új pályát ad, a jutalom eltűnik', async ({ page }) => {
  await betolt(page, { ut: UT });
  const a = await kiadas<Kiadas>(page);
  for (const [s, o, db] of a.megoldas) await koppint(page, s, o, db);
  await expect(page.locator('.jutalom')).toBeVisible();
  await page.locator('.gomb-uj').tap();
  await expect.poll(async () => (await kiadas<Kiadas>(page)).generalasok).toBe(2);
  await expect(page.locator('.jutalom')).toBeHidden();
  await expect(page.locator('[data-jatekter]')).not.toHaveAttribute('data-allapot', 'eg');
});

for (const [nev, meret] of [['allo', ALLO], ['fekvo', FEKVO]] as const) {
  test(`görgetés nélkül elfér (${nev}), az érintési célok legalább 48 px`, async ({ page }) => {
    await page.setViewportSize(meret);
    await betolt(page, { ut: UT });
    const meretek = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      sh: document.documentElement.scrollHeight,
      w: innerWidth,
      h: innerHeight,
    }));
    expect(meretek.sw).toBeLessThanOrEqual(meretek.w);
    expect(meretek.sh).toBeLessThanOrEqual(meretek.h);
    const ter = (await page.locator('[data-jatekter]').boundingBox())!;
    for (const el of await page.locator('.aram-mezo').all()) {
      const b = (await el.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(ter.x);
      expect(b.y).toBeGreaterThanOrEqual(ter.y);
      expect(b.x + b.width).toBeLessThanOrEqual(ter.x + ter.width + 0.5);
      expect(b.y + b.height).toBeLessThanOrEqual(ter.y + ter.height + 0.5);
      expect(b.width).toBeGreaterThanOrEqual(48);
      expect(b.height).toBeGreaterThanOrEqual(48);
    }
    if (KEPEK) await page.screenshot({ path: `${KEPEK}/aramkor-${nev}.png` });
  });
}

test('a feladványoldalon nincs hivatkozás (KH13)', async ({ page }) => {
  await betolt(page, { ut: UT });
  await expect(page.locator('a')).toHaveCount(0);
});

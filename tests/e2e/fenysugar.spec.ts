/**
 * Fénysugár e2e (gyors változat): betölt, a megoldó irány-sorozatával a fény a
 * kijáraton áll meg és jutalmat ad; az „Újra” a startra tesz és törli a csíkot;
 * görgetés nélkül elfér mindkét helyzetben.
 */
import type { Page } from '@playwright/test';
import { ALLO, FEKVO, betolt, expect, kiadas, test } from './segedek';

type Irany = 'fel' | 'le' | 'bal' | 'jobb';

interface Kiadas {
  palya: { meret: number; start: [number, number]; kijarat: [number, number]; akadalyok: Array<[number, number]> };
  megoldas: Irany[];
  generalasok: number;
}

const UT = 'fenysugar/';
const KEPEK = process.env.QRF_KEPEK;
const ter = (page: Page) => page.locator('[data-jatekter]');

/** Egy gombnyomás, majd megvárja, hogy a csúszás véget érjen. */
async function nyom(page: Page, irany: Irany, lepesUtana: number) {
  await page.locator(`.feny-irany[data-irany="${irany}"]`).tap();
  await expect(ter(page)).toHaveAttribute('data-lepesek', String(lepesUtana));
  await expect(ter(page)).not.toHaveAttribute('data-csuszik', '1');
}

test('a fénysugár betölt: a fény a bemeneten, nincs jutalom', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  await expect(page.locator('.feny-irany')).toHaveCount(4);
  await expect(page.locator('.feny-alkatresz')).toHaveCount(k.palya.akadalyok.length);
  await expect(ter(page)).toHaveAttribute('data-allas', k.palya.start.join(','));
  await expect(page.locator('.utasitas')).toHaveText('Vezesd a fényt a kijáratba! Csak ütközéskor áll meg.');
  await expect(page.locator('.gomb-ujra')).toBeVisible();
  await expect(page.locator('.jutalom')).toBeHidden();
});

test('a megoldással a fény a kijáraton áll meg és jutalmat ad', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  expect(k.megoldas.length).toBeGreaterThanOrEqual(3);
  expect(k.megoldas.length).toBeLessThanOrEqual(6);
  for (const [i, irany] of k.megoldas.entries()) await nyom(page, irany, i + 1);
  await expect(ter(page)).toHaveAttribute('data-allas', k.palya.kijarat.join(','));
  await expect(page.locator('.jutalom')).toBeVisible();
  if (KEPEK) await page.screenshot({ path: `${KEPEK}/fenysugar-megoldva.png` });
});

test('az „Újra” a startra teszi a fényt és törli a csíkot', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  await nyom(page, k.megoldas[0]!, 1);
  await nyom(page, k.megoldas[1]!, 2);
  await expect(ter(page)).not.toHaveAttribute('data-allas', k.palya.start.join(','));
  const pontokElotte = await page.locator('.feny-csik').getAttribute('points');
  expect(pontokElotte!.split(' ').length).toBe(3);
  await page.locator('.gomb-ujra').tap();
  await expect(ter(page)).toHaveAttribute('data-allas', k.palya.start.join(','));
  await expect(ter(page)).toHaveAttribute('data-lepesek', '0');
  expect((await page.locator('.feny-csik').getAttribute('points'))!.split(' ').length).toBe(1);
  // Újra végigjátszható.
  for (const [i, irany] of k.megoldas.entries()) await nyom(page, irany, i + 1);
  await expect(page.locator('.jutalom')).toBeVisible();
});

for (const [nev, meret] of [['allo', ALLO], ['fekvo', FEKVO]] as const) {
  test(`görgetés nélkül elfér (${nev}), az irány-gombok legalább 48 px`, async ({ page }) => {
    await page.setViewportSize(meret);
    await betolt(page, { ut: UT });
    const m = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      sh: document.documentElement.scrollHeight,
      w: innerWidth,
      h: innerHeight,
    }));
    expect(m.sw).toBeLessThanOrEqual(m.w);
    expect(m.sh).toBeLessThanOrEqual(m.h);
    const t = (await ter(page).boundingBox())!;
    for (const sel of ['.feny-tabla', '.feny-irany']) {
      for (const el of await page.locator(sel).all()) {
        const b = (await el.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(t.x);
        expect(b.y).toBeGreaterThanOrEqual(t.y);
        expect(b.x + b.width).toBeLessThanOrEqual(t.x + t.width + 0.5);
        expect(b.y + b.height).toBeLessThanOrEqual(t.y + t.height + 0.5);
        if (sel === '.feny-irany') {
          expect(b.width).toBeGreaterThanOrEqual(48);
          expect(b.height).toBeGreaterThanOrEqual(48);
        }
      }
    }
    if (KEPEK) await page.screenshot({ path: `${KEPEK}/fenysugar-${nev}.png` });
  });
}

test('a feladványoldalon nincs hivatkozás (KH13)', async ({ page }) => {
  await betolt(page, { ut: UT });
  await expect(page.locator('a')).toHaveCount(0);
});

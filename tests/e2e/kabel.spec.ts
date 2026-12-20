/**
 * Kábelkövetés e2e (gyors változat a rendtől eltérve): betölt, a helyes aljzatra
 * koppintva jutalmat ad, a rossz aljzat kábele felvillan és nincs jutalom, és
 * görgetés nélkül elfér mindkét tájolásban.
 */
import { ALLO, FEKVO, betolt, expect, kiadas, test } from './segedek';

interface Kiadas {
  palya: { kabelek: number[][]; kiemelt: number };
  /** A helyes aljzat indexe (0–4). */
  megoldas: number;
  generalasok: number;
}

const UT = 'kabel/';
const KEPEK = process.env.QRF_KEPEK;
const aljzat = (i: number) => `.kabel-aljzat[data-i="${i}"]`;

test('a kábelkövetés betölt: 5 kábel, 5 dugó, egy kiemelt, 5 aljzat', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  await expect(page.locator('.kabel-kabel')).toHaveCount(5);
  await expect(page.locator('.kabel-dugo')).toHaveCount(5);
  await expect(page.locator('.kabel-dugo.kiemelt')).toHaveAttribute('data-i', String(k.palya.kiemelt));
  await expect(page.locator('.kabel-aljzat')).toHaveCount(5);
  await expect(page.locator('.jutalom')).toBeHidden();
});

test('a helyes aljzatra koppintva jutalmat ad; utána zárolt', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  await page.locator(aljzat(k.megoldas)).tap();
  await expect(page.locator('.jutalom')).toBeVisible();
  await expect(page.locator(aljzat(k.megoldas))).toHaveClass(/\bjo\b/);
});

test('rossz aljzat: a kábele felvillan, nincs jutalom, újra lehet próbálni', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  const rossz = (k.megoldas + 1) % 5;
  const rosszKabel = k.palya.kabelek.findIndex((x) => x[x.length - 1] === 50 + rossz * 100);
  await page.locator(aljzat(rossz)).tap();
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-probak', '1');
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-villan', String(rosszKabel));
  await expect(page.locator('.jutalom')).toBeHidden();
  if (KEPEK) await page.screenshot({ path: `${KEPEK}/kabel-rossz-proba.png` });
  await page.locator(aljzat(k.megoldas)).tap();
  await expect(page.locator('.jutalom')).toBeVisible();
});

test('az „Új pálya” új pályát ad, a jutalom eltűnik', async ({ page }) => {
  await betolt(page, { ut: UT });
  const a = await kiadas<Kiadas>(page);
  await page.locator(aljzat(a.megoldas)).tap();
  await expect(page.locator('.jutalom')).toBeVisible();
  await page.locator('.gomb-uj').tap();
  await expect.poll(async () => (await kiadas<Kiadas>(page)).generalasok).toBe(2);
  await expect(page.locator('.jutalom')).toBeHidden();
  await expect(page.locator('.kabel-aljzat.jo')).toHaveCount(0);
});

for (const [nev, meret] of [['allo', ALLO], ['fekvo', FEKVO]] as const) {
  test(`görgetés nélkül elfér (${nev}), az aljzatok legalább 48 px-esek`, async ({ page }) => {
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
    for (const sel of ['.kabel-aljzat', '.kabel-dugo', '.kabel-kabel']) {
      for (const el of await page.locator(sel).all()) {
        const b = (await el.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(ter.x);
        expect(b.y).toBeGreaterThanOrEqual(ter.y);
        expect(b.x + b.width).toBeLessThanOrEqual(ter.x + ter.width + 0.5);
        expect(b.y + b.height).toBeLessThanOrEqual(ter.y + ter.height + 0.5);
        if (sel === '.kabel-aljzat') {
          expect(b.width).toBeGreaterThanOrEqual(48);
          expect(b.height).toBeGreaterThanOrEqual(48);
        }
      }
    }
    if (KEPEK) await page.screenshot({ path: `${KEPEK}/kabel-${nev}.png` });
  });
}

test('a feladványoldalon nincs hivatkozás (KH13)', async ({ page }) => {
  await betolt(page, { ut: UT });
  await expect(page.locator('a')).toHaveCount(0);
});

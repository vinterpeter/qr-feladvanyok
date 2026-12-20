/**
 * Számzár e2e (U2a, gyors változat a rendtől eltérve – progress.md): betölt,
 * a megoldással kinyílik és jutalmat ad, a rossz próba rázkódik és a helyes
 * tárcsákat jelöli (B8), az „Új pálya” új pályát ad, és görgetés nélkül elfér.
 */
import type { Page } from '@playwright/test';
import { ALLO, FEKVO, betolt, expect, kiadas, test } from './segedek';

interface Kiadas {
  palya: { kod: number[]; kezdo: number[] };
  megoldas: Array<[number, 1 | -1]>;
  generalasok: number;
}

const UT = 'szamzar/';
const KEPEK = process.env.QRF_KEPEK;

async function forgat(page: Page, i: number, irany: 1 | -1) {
  await page.locator(`.zar-tarcsa[data-i="${i}"] ${irany === 1 ? '.zar-fel' : '.zar-le'}`).tap();
}

async function beallit(page: Page, cel: number[]) {
  const k = await kiadas<Kiadas>(page);
  const most = [...(await page.locator('[data-jatekter]').getAttribute('data-allas'))!].map(Number);
  for (let i = 0; i < 3; i++) {
    const lepes = ((cel[i]! - most[i]! + 9) % 9);
    for (let j = 0; j < lepes; j++) await forgat(page, i, 1);
  }
  expect(k).toBeTruthy();
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-allas', cel.join(''));
}

test('a számzár betölt, a nyomok és a kezdőállás látszik', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  await expect(page.locator('.zar-tarcsa')).toHaveCount(3);
  await expect(page.locator('.zar-nyom')).toHaveCount(3);
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-allas', k.palya.kezdo.join(''));
  await expect(page.locator('.utasitas')).toHaveText('Számold meg a nyomokat, és nyisd ki a lakatot!');
  await expect(page.locator('.jutalom')).toBeHidden();
});

test('a helyes kóddal kinyílik és jutalmat ad; utána zárolt', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  for (const [i, irany] of k.megoldas) await forgat(page, i, irany);
  await page.locator('.zar-nyitas').tap();
  await expect(page.locator('.zar')).toHaveAttribute('data-allapot', 'nyitva');
  await expect(page.locator('.jutalom')).toBeVisible();
  await expect(page.locator('.zar-tarcsa[data-helyes="1"]')).toHaveCount(3);
  const allas = await page.locator('[data-jatekter]').getAttribute('data-allas');
  await page.locator('.zar-tarcsa[data-i="0"] .zar-fel').tap({ force: true });
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-allas', allas!);
});

test('rossz próba: rázkódik, nincs jutalom, a helyes tárcsán pipa; forgatásra a pipa eltűnik (B8)', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  const kod = k.palya.kod;
  // Az első két tárcsa helyes, a harmadik egyel mellette.
  await beallit(page, [kod[0]!, kod[1]!, (kod[2]! % 9) + 1]);
  await page.locator('.zar-nyitas').tap();
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-probak', '1');
  await expect(page.locator('.jutalom')).toBeHidden();
  await expect(page.locator('.zar')).toHaveAttribute('data-allapot', 'zarva');
  await expect(page.locator('.zar-tarcsa[data-i="0"]')).toHaveAttribute('data-helyes', '1');
  await expect(page.locator('.zar-tarcsa[data-i="1"]')).toHaveAttribute('data-helyes', '1');
  await expect(page.locator('.zar-tarcsa[data-i="2"]')).not.toHaveAttribute('data-helyes', '1');
  await expect(page.locator('.zar-tarcsa[data-i="0"] .zar-pipa')).toBeVisible();
  await forgat(page, 0, 1);
  await expect(page.locator('.zar-tarcsa[data-i="0"]')).not.toHaveAttribute('data-helyes', '1');
  await expect(page.locator('.zar-tarcsa[data-i="1"]')).toHaveAttribute('data-helyes', '1');
  if (KEPEK) await page.screenshot({ path: `${KEPEK}/szamzar-rossz-proba-allo.png` });
});

test('az „Új pálya” új pályát ad, a jutalom eltűnik', async ({ page }) => {
  await betolt(page, { ut: UT });
  const a = await kiadas<Kiadas>(page);
  for (const [i, irany] of a.megoldas) await forgat(page, i, irany);
  await page.locator('.zar-nyitas').tap();
  await expect(page.locator('.jutalom')).toBeVisible();
  await page.locator('.gomb-uj').tap();
  await expect.poll(async () => (await kiadas<Kiadas>(page)).generalasok).toBe(2);
  await expect(page.locator('.jutalom')).toBeHidden();
  await expect(page.locator('.zar')).toHaveAttribute('data-allapot', 'zarva');
  await expect(page.locator('.zar-tarcsa[data-helyes="1"]')).toHaveCount(0);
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
    for (const sel of ['.zar-forgat', '.zar-nyitas', '.zar-nyom', '.zar-kengyel']) {
      for (const el of await page.locator(sel).all()) {
        const b = (await el.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(ter.x);
        expect(b.y).toBeGreaterThanOrEqual(ter.y);
        expect(b.x + b.width).toBeLessThanOrEqual(ter.x + ter.width + 0.5);
        expect(b.y + b.height).toBeLessThanOrEqual(ter.y + ter.height + 0.5);
        if (sel !== '.zar-nyom' && sel !== '.zar-kengyel') {
          expect(b.width).toBeGreaterThanOrEqual(48);
          expect(b.height).toBeGreaterThanOrEqual(48);
        }
      }
    }
    if (KEPEK) await page.screenshot({ path: `${KEPEK}/szamzar-${nev}.png` });
  });
}

test('a feladványoldalon nincs hivatkozás (KH13)', async ({ page }) => {
  await betolt(page, { ut: UT });
  await expect(page.locator('a')).toHaveCount(0);
});

/**
 * Szókitaláló e2e (U5, gyors változat): betölt, a kiadott megoldás betűivel
 * kitöltődik és jutalmat ad; a rossz betű áthúzott lesz (TC-SZO-02); ismétlődő
 * betű egy koppintással minden helyére kerül; görgetés nélkül elfér.
 */
import type { Page } from '@playwright/test';
import { ALLO, FEKVO, betolt, expect, kiadas, test } from './segedek';

interface Kiadas {
  palya: { id: string; szo: string; betuk: string[]; gombok: string[] };
  megoldas: string[];
  generalasok: number;
}

const UT = 'szokitalalo/';
const KEPEK = process.env.QRF_KEPEK;

const gomb = (page: Page, b: string) => page.locator(`.szo-gomb[data-betu="${b}"]`);

test('betölt: kép, üres helyek, 10–12 betűgomb', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  await expect(page.locator('.szo-kep svg')).toHaveCount(1);
  await expect(page.locator('.szo-hely')).toHaveCount(k.palya.betuk.length);
  await expect(page.locator('.szo-hely[data-kitoltve="1"]')).toHaveCount(0);
  await expect(page.locator('.szo-gomb')).toHaveCount(k.palya.gombok.length);
  expect(k.palya.gombok.length).toBeGreaterThanOrEqual(10);
  expect(k.palya.gombok.length).toBeLessThanOrEqual(12);
  await expect(page.locator('.utasitas')).toHaveText('Mi van a képen? Rakd ki a szót a betűkből!');
  await expect(page.locator('.jutalom')).toBeHidden();
});

test('a jó betűkkel kitöltődik és jutalmat ad (TC-SZO-01)', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  const [elso, ...tobbi] = k.megoldas;
  await gomb(page, elso!).tap();
  const helyek = k.palya.betuk.flatMap((b, i) => (b === elso ? [i] : []));
  for (const i of helyek) {
    await expect(page.locator(`.szo-hely[data-i="${i}"]`)).toHaveText(elso!);
  }
  await expect(page.locator('.szo-hely[data-kitoltve="1"]')).toHaveCount(helyek.length);
  for (const b of tobbi) await gomb(page, b).tap();
  await expect(page.locator('.jutalom')).toBeVisible();
  await expect(page.locator('.szo-hely[data-kitoltve="1"]')).toHaveCount(k.palya.betuk.length);
});

test('a rossz betű áthúzott, nem tölt ki helyet, nincs jutalom (TC-SZO-02, -03)', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  const rossz = k.palya.gombok.find((g) => !k.palya.betuk.includes(g))!;
  await gomb(page, rossz).tap();
  await gomb(page, rossz).tap({ force: true });
  await expect(gomb(page, rossz)).toHaveAttribute('data-allapot', 'athuzott');
  await expect(gomb(page, rossz)).toBeDisabled();
  await expect(page.locator('.szo-hely[data-kitoltve="1"]')).toHaveCount(0);
  // Részben kitöltve: az utolsó jó betű nélkül nincs jutalom.
  for (const b of k.megoldas.slice(0, -1)) await gomb(page, b).tap();
  await expect(page.locator('.jutalom')).toBeHidden();
  if (KEPEK) await page.screenshot({ path: `${KEPEK}/szokitalalo-rossz-betu.png` });
});

test('az „Új pálya” új szót ad, a jutalom eltűnik', async ({ page }) => {
  await betolt(page, { ut: UT });
  const a = await kiadas<Kiadas>(page);
  for (const b of a.megoldas) await gomb(page, b).tap();
  await expect(page.locator('.jutalom')).toBeVisible();
  await page.locator('.gomb-uj').tap();
  await expect.poll(async () => (await kiadas<Kiadas>(page)).generalasok).toBe(2);
  const b = await kiadas<Kiadas>(page);
  expect(b.palya.id).not.toBe(a.palya.id);
  await expect(page.locator('.jutalom')).toBeHidden();
  await expect(page.locator('.szo-hely[data-kitoltve="1"]')).toHaveCount(0);
});

for (const [nev, meret] of [['allo', ALLO], ['fekvo', FEKVO]] as const) {
  test(`görgetés nélkül elfér (${nev}), a betűgombok legalább 48 px`, async ({ page }) => {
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
    for (const sel of ['.szo-kep', '.szo-hely', '.szo-gomb']) {
      for (const el of await page.locator(sel).all()) {
        const b = (await el.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(ter.x);
        expect(b.y).toBeGreaterThanOrEqual(ter.y);
        expect(b.x + b.width).toBeLessThanOrEqual(ter.x + ter.width + 0.5);
        expect(b.y + b.height).toBeLessThanOrEqual(ter.y + ter.height + 0.5);
        if (sel === '.szo-gomb') {
          expect(b.width).toBeGreaterThanOrEqual(48);
          expect(b.height).toBeGreaterThanOrEqual(48);
        }
      }
    }
    if (KEPEK) await page.screenshot({ path: `${KEPEK}/szokitalalo-${nev}.png` });
  });
}

test('a feladványoldalon nincs hivatkozás és nincs külső képkérés (KH13, TC-SZO-08)', async ({ page }) => {
  const kulso: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost') && !r.url().startsWith('http://127.0.0.1')) kulso.push(r.url());
  });
  await betolt(page, { ut: UT });
  await expect(page.locator('a')).toHaveCount(0);
  expect(kulso).toEqual([]);
});

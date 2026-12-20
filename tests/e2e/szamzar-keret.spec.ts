/**
 * Az U1b-ből kimaradt, játszható feladványt igénylő esetek a számzáron, a fő build
 * preview-ján (U1c, a gyorsított menet szerint csak az olcsók): nyilvántartás és
 * meglepetés, TC-CIM-09, 13, TC-ISM-02, 03, 05, D7 tesztkapocs.
 */
import type { Page } from '@playwright/test';
import { betolt, expect, kiadas, test } from './segedek';

interface Kiadas {
  mag: number;
  tipus: string;
  palya: { kod: number[] };
  megoldas: Array<[number, 1 | -1]>;
  ujjlenyomat: string;
  generalasok: number;
}

const BASE = '/qr-feladvanyok/';

async function ujPalya(page: Page, elotte: number) {
  await page.waitForTimeout(320); // B15: 300 ms-os védelem két „Új pálya” között
  await page.locator('.gomb-uj').tap();
  await expect.poll(async () => (await kiadas<Kiadas>(page)).generalasok).toBe(elotte + 1);
}

async function tarolt(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const t = JSON.parse(localStorage.getItem('qrf.v1') ?? '{}') as { utolso?: Record<string, string[]> };
    return t.utolso?.szamzar ?? [];
  });
}

const veletlenMag = () => Math.floor(Math.random() * 2 ** 32);

test('a számzár a nyilvántartásból fut: a főoldalon nincs „(készül)”, a meglepetés számzárat ad', async ({ page }) => {
  await page.goto(BASE);
  const li = page.locator('#hivatkozasok li', { has: page.locator('a[data-feladvany="szamzar"]') });
  await expect(li.locator('.keszul')).toHaveCount(0);
  await betolt(page, { ut: `${BASE}meglepetes/` });
  await expect(page.locator('.zar')).toBeVisible();
  expect((await kiadas<Kiadas>(page)).tipus).toBe('szamzar');
  await expect(page).toHaveTitle('Számzár – QR-feladványok');
});

test('CIM-09: az „Új pálya” nem ír előzményt, a vissza az előző oldalra visz', async ({ page }) => {
  await page.goto(BASE);
  await betolt(page, { ut: `${BASE}szamzar/` });
  const h = await page.evaluate(() => history.length);
  for (let i = 1; i <= 3; i++) await ujPalya(page, i);
  expect(await page.evaluate(() => history.length)).toBe(h);
  await page.goBack();
  await expect(page).toHaveURL(`http://localhost:4318${BASE}`);
});

test('CIM-13: véletlen magú pálya végigjátszva jutalmat ad az éles builden', async ({ page }) => {
  for (let i = 0; i < 3; i++) {
    await betolt(page, { ut: `${BASE}szamzar/`, mag: veletlenMag() });
    const k = await kiadas<Kiadas>(page);
    for (const [t, irany] of k.megoldas) {
      await page.locator(`.zar-tarcsa[data-i="${t}"] ${irany === 1 ? '.zar-fel' : '.zar-le'}`).tap();
    }
    await page.locator('.zar-nyitas').tap();
    await expect(page.locator('.jutalom')).toBeVisible();
  }
});

test('D7: azonos mag azonos pályát ad; érvénytelen tesztkapocs hatástalan', async ({ page, context, browser }) => {
  await betolt(page, { ut: `${BASE}szamzar/`, mag: 777 });
  const a = await kiadas<Kiadas>(page);
  // Külön környezet: a közös tárolóban az első pálya már tiltott lenne (ismétlés-tilalom).
  const k2 = await browser.newContext({ baseURL: 'http://localhost:4318' });
  const p2 = await k2.newPage();
  await betolt(p2, { ut: `${BASE}szamzar/`, mag: 777 });
  expect((await kiadas<Kiadas>(p2)).palya).toEqual(a.palya);
  await k2.close();

  for (const rossz of [{ mag: 1, kiad: false }, { mag: '1', kiad: true }, { mag: -1, kiad: true }, { mag: 2 ** 32, kiad: true }, { mag: 1.5, kiad: true }]) {
    const p = await context.newPage();
    await p.addInitScript((r) => {
      (window as unknown as Record<string, unknown>).__QRF_TESZT__ = r;
    }, rossz);
    await p.goto(`${BASE}szamzar/`);
    await expect(p.locator('.zar')).toBeVisible();
    expect(await p.evaluate(() => '__QRF__' in window), JSON.stringify(rossz)).toBe(false);
    await p.close();
  }
});

test('ISM-03: 15 pálya után a tárolóban pontosan a 6.–15. azonosítója van', async ({ page }) => {
  await betolt(page, { ut: `${BASE}szamzar/`, mag: veletlenMag() });
  const ujj: string[] = [(await kiadas<Kiadas>(page)).ujjlenyomat];
  for (let i = 1; i < 15; i++) {
    await ujPalya(page, i);
    ujj.push((await kiadas<Kiadas>(page)).ujjlenyomat);
  }
  expect(new Set(ujj).size).toBe(15);
  expect([...(await tarolt(page))].sort()).toEqual(ujj.slice(5).sort());
});

test('ISM-02: újratöltések után is bármely 11 egymás utáni pálya különböző', async ({ page }) => {
  const ujj: string[] = [];
  for (let i = 0; i < 15; i++) {
    await betolt(page, { ut: `${BASE}szamzar/`, mag: veletlenMag() });
    ujj.push((await kiadas<Kiadas>(page)).ujjlenyomat);
  }
  for (let i = 0; i + 11 <= ujj.length; i++) expect(new Set(ujj.slice(i, i + 11)).size).toBe(11);
});

test('ISM-05: a meglepetés a számzár saját előzményét használja és bővíti', async ({ page }) => {
  await betolt(page, { ut: `${BASE}szamzar/`, mag: veletlenMag() });
  for (let i = 1; i < 10; i++) await ujPalya(page, i);
  const elotte = await tarolt(page);
  expect(elotte).toHaveLength(10);
  // Mind a 8 típus kész, ezért addig nyitjuk a meglepetést, amíg számzárat sorsol.
  let k: Kiadas | null = null;
  for (let i = 0; i < 60 && k?.tipus !== 'szamzar'; i++) {
    await betolt(page, { ut: `${BASE}meglepetes/`, mag: veletlenMag() });
    k = await kiadas<Kiadas>(page);
  }
  if (!k || k.tipus !== 'szamzar') throw new Error('a meglepetés 60 próbából sem adott számzárat');
  expect(elotte).not.toContain(k.ujjlenyomat);
  const utana = await tarolt(page);
  expect(utana).toHaveLength(10);
  expect(utana).toContain(k.ujjlenyomat);
});

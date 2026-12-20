/**
 * Labirintus e2e (gyors változat a rendtől eltérve): betölt, a megoldó lépéssorát a
 * nyílgombokkal végigjátszva a figura a kijáratra ér és jutalmat ad; falnak nem megy;
 * húzással (pointerType: 'touch', B16–B17) lép; görgetés nélkül elfér mindkét helyzetben.
 */
import type { Page } from '@playwright/test';
import { ALLO, FEKVO, betolt, expect, kiadas, test } from './segedek';

type Irany = 'fel' | 'jobb' | 'le' | 'bal';

interface Kiadas {
  palya: { meret: number; nyitva: number[]; start: [number, number]; kijarat: [number, number] };
  megoldas: Irany[];
  generalasok: number;
}

const UT = 'labirintus/';
const KEPEK = process.env.QRF_KEPEK;
const BIT: Record<Irany, number> = { fel: 1, jobb: 2, le: 4, bal: 8 };
const D: Record<Irany, [number, number]> = { fel: [-1, 0], jobb: [0, 1], le: [1, 0], bal: [0, -1] };

const nyil = (page: Page, ir: Irany) => page.locator(`.lab-nyil[data-irany="${ir}"]`).tap();
const pozicio = (page: Page) => page.locator('[data-jatekter]').getAttribute('data-pozicio');

test('a labirintus betölt, a figura a starton áll', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  expect([7, 8, 9]).toContain(k.palya.meret);
  await expect(page.locator('.lab-terkep')).toBeVisible();
  await expect(page.locator('.lab-nyil')).toHaveCount(4);
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-pozicio', k.palya.start.join(','));
  await expect(page.locator('.utasitas')).toHaveText('Vezesd az egeret a sajthoz!');
  await expect(page.locator('.jutalom')).toBeHidden();
});

test('a megoldás nyílgombokkal: a kijáratra ér, jutalom, utána zárolt', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  for (const ir of k.megoldas) await nyil(page, ir);
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-pozicio', k.palya.kijarat.join(','));
  await expect(page.locator('.jutalom')).toBeVisible();
  const ir = k.megoldas[k.megoldas.length - 1]!;
  const vissza: Irany = ir === 'fel' ? 'le' : ir === 'le' ? 'fel' : ir === 'bal' ? 'jobb' : 'bal';
  await page.locator(`.lab-nyil[data-irany="${vissza}"]`).tap({ force: true });
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-pozicio', k.palya.kijarat.join(','));
});

test('falnak nem megy: a pozíció és a lépésszám nem változik', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  const { meret: n, nyitva, start } = k.palya;
  const zart = (['fel', 'jobb', 'le', 'bal'] as Irany[]).find((ir) => (nyitva[start[0] * n + start[1]]! & BIT[ir]) === 0);
  expect(zart, 'tökéletes labirintusban a startnak van zárt oldala').toBeTruthy();
  await nyil(page, zart!);
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-pozicio', start.join(','));
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-lepesek', '0');
});

test('húzással (touch) egy mezőnyi elmozdulás egy lépés (B16, B17)', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  const ir = k.megoldas[0]!;
  const t = page.locator('.lab-terkep');
  const b = (await t.boundingBox())!;
  const mezo = (b.width / (k.palya.meret * 10 + 3)) * 10;
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  const alap = { pointerType: 'touch', pointerId: 7, isPrimary: true, bubbles: true };
  await t.dispatchEvent('pointerdown', { ...alap, clientX: x, clientY: y });
  await t.dispatchEvent('pointermove', {
    ...alap,
    clientX: x + D[ir][1] * mezo * 1.2,
    clientY: y + D[ir][0] * mezo * 1.2,
  });
  await t.dispatchEvent('pointerup', { ...alap, clientX: x, clientY: y });
  const [s, o] = k.palya.start;
  expect(await pozicio(page)).toBe(`${s + D[ir][0]},${o + D[ir][1]}`);
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-lepesek', '1');
});

test('az „Új pálya” új pályát ad, a figura a starton', async ({ page }) => {
  await betolt(page, { ut: UT });
  const a = await kiadas<Kiadas>(page);
  for (const ir of a.megoldas) await nyil(page, ir);
  await expect(page.locator('.jutalom')).toBeVisible();
  await page.locator('.gomb-uj').tap();
  await expect.poll(async () => (await kiadas<Kiadas>(page)).generalasok).toBe(2);
  const b = await kiadas<Kiadas>(page);
  await expect(page.locator('.jutalom')).toBeHidden();
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-pozicio', b.palya.start.join(','));
});

for (const [nev, meret] of [['allo', ALLO], ['fekvo', FEKVO]] as const) {
  test(`görgetés nélkül elfér (${nev}), a nyílgombok legalább 48 px`, async ({ page }) => {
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
    for (const sel of ['.lab-terkep', '.lab-nyil']) {
      for (const el of await page.locator(sel).all()) {
        const b = (await el.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(ter.x);
        expect(b.y).toBeGreaterThanOrEqual(ter.y);
        expect(b.x + b.width).toBeLessThanOrEqual(ter.x + ter.width + 0.5);
        expect(b.y + b.height).toBeLessThanOrEqual(ter.y + ter.height + 0.5);
        expect(b.width).toBeGreaterThanOrEqual(48);
        expect(b.height).toBeGreaterThanOrEqual(48);
      }
    }
    if (KEPEK) await page.screenshot({ path: `${KEPEK}/labirintus-${nev}.png` });
  });
}

test('a feladványoldalon nincs hivatkozás (KH13)', async ({ page }) => {
  await betolt(page, { ut: UT });
  await expect(page.locator('a')).toHaveCount(0);
});

/**
 * „Másik játék” gomb: típusoldalon a meglepetésre visz az épp nyitott típus nélkül,
 * a meglepetésen új típust sorsol; ott az „Új pálya” a típust megtartja.
 */
import type { Page } from '@playwright/test';
import { ALLO, betolt, expect, FEKVO, kiadas, test } from './segedek';

const BASE = '/qr-feladvanyok/';

interface Kiadas {
  tipus: string;
  generalasok: number;
}

async function koppint(page: Page, gomb: '.gomb-uj' | '.gomb-masik', elotte: number) {
  await page.waitForTimeout(320); // B15: 300 ms-os védelem
  await page.locator(gomb).tap();
  await expect.poll(async () => (await kiadas<Kiadas>(page)).generalasok).toBe(elotte + 1);
  return kiadas<Kiadas>(page);
}

test('típusoldalon a „Másik játék” a meglepetésre visz, más típussal', async ({ page }) => {
  for (const id of ['robot', 'szamzar', 'szokitalalo']) {
    await betolt(page, { ut: `${BASE}${id}/`, mag: Math.floor(Math.random() * 2 ** 32) });
    await page.locator('.gomb-masik').tap();
    await expect(page).toHaveURL(new RegExp(`${BASE}meglepetes/$`));
    await expect(page.locator('[data-jatekter]')).toBeVisible();
    expect((await kiadas<Kiadas>(page)).tipus).not.toBe(id);
  }
});

test('meglepetés: az „Új pálya” megtartja, a „Másik játék” cseréli a típust', async ({ page }) => {
  await betolt(page, { ut: `${BASE}meglepetes/` });
  let k = await kiadas<Kiadas>(page);
  for (let i = 0; i < 3; i++) {
    const elozo = k;
    k = await koppint(page, '.gomb-uj', k.generalasok);
    expect(k.tipus).toBe(elozo.tipus);
  }
  for (let i = 0; i < 5; i++) {
    const elozo = k;
    k = await koppint(page, '.gomb-masik', k.generalasok);
    expect(k.tipus).not.toBe(elozo.tipus);
    await expect(page).toHaveURL(new RegExp(`${BASE}meglepetes/$`));
  }
});

for (const [nev, meret] of [['álló', ALLO], ['fekvő', FEKVO]] as const) {
  test(`a fejléc három gombja elfér és ≥ 48 px (${nev})`, async ({ page }) => {
    await page.setViewportSize(meret);
    await betolt(page, { ut: `${BASE}robot/` });
    for (const g of ['.gomb-hang', '.gomb-uj', '.gomb-masik']) {
      const d = await page.locator(g).boundingBox();
      if (!d) throw new Error(`${g} nem látható`);
      expect(d.width).toBeGreaterThanOrEqual(48);
      expect(d.height).toBeGreaterThanOrEqual(48);
      expect(d.x + d.width).toBeLessThanOrEqual(meret.width);
    }
  });
}

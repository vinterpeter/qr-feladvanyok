/**
 * Vezetékösszekötés e2e (gyors változat a rendtől eltérve): betölt, a megoldó
 * útjait érintéses Pointer Events-szel (B17) végighúzva jutalmat ad, egérrel is
 * húzható, az idegen vezeték törlődik, és görgetés nélkül elfér.
 */
import type { Page } from '@playwright/test';
import { ALLO, FEKVO, betolt, expect, kiadas, test } from './segedek';

interface Kiadas {
  palya: { meret: number; parok: Array<[number, number]> };
  /** Páronként a mezősor (mezőindex = sor·5 + oszlop), az első végponttól a másodikig. */
  megoldas: number[][];
  generalasok: number;
}

const UT = 'vezetek/';
const KEPEK = process.env.QRF_KEPEK;

/** Érintéses húzás szintetikus Pointer Events-szel a mezők középpontjain át. */
async function erintesHuz(page: Page, mezok: number[]) {
  await page.evaluate((mezok) => {
    const tabla = document.querySelector('.vez-tabla')!;
    const r = tabla.getBoundingClientRect();
    const pont = (c: number) => ({
      clientX: r.left + ((c % 5) + 0.5) * (r.width / 5),
      clientY: r.top + (Math.floor(c / 5) + 0.5) * (r.height / 5),
    });
    const kuld = (tipus: string, c: number) => {
      const p = pont(c);
      const cel = document.elementFromPoint(p.clientX, p.clientY) ?? tabla;
      cel.dispatchEvent(
        new PointerEvent(tipus, { ...p, pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true }),
      );
    };
    kuld('pointerdown', mezok[0]!);
    for (const c of mezok.slice(1)) kuld('pointermove', c);
    kuld('pointerup', mezok[mezok.length - 1]!);
  }, mezok);
}

/** Egeres húzás (page.mouse) a mezők középpontjain át. */
async function egerHuz(page: Page, mezok: number[]) {
  const b = (await page.locator('.vez-tabla').boundingBox())!;
  const pont = (c: number) => [b.x + ((c % 5) + 0.5) * (b.width / 5), b.y + (Math.floor(c / 5) + 0.5) * (b.height / 5)] as const;
  await page.mouse.move(...pont(mezok[0]!));
  await page.mouse.down();
  for (const c of mezok.slice(1)) await page.mouse.move(...pont(c), { steps: 3 });
  await page.mouse.up();
}

test('a vezeték betölt, a végpontok látszanak', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  await expect(page.locator('.vez-mezo')).toHaveCount(25);
  await expect(page.locator('.vez-vegpont')).toHaveCount(k.palya.parok.length * 2);
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-osszekotve', '0');
  await expect(page.locator('.utasitas')).toHaveText('Kösd össze vezetékkel az egyforma jeleket!');
  await expect(page.locator('.jutalom')).toBeHidden();
});

test('a megoldás útjait érintéssel végighúzva jutalmat ad; utána zárolt', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  for (const [i, ut] of k.megoldas.entries()) {
    await erintesHuz(page, ut);
    if (i < k.megoldas.length - 1) {
      await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-osszekotve', String(i + 1));
    }
  }
  await expect(page.locator('.jutalom')).toBeVisible();
  const allas = await page.locator('[data-jatekter]').getAttribute('data-vezetekek');
  await erintesHuz(page, [k.megoldas[0]![0]!]);
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-vezetekek', allas!);
});

test('egérrel is húzható; a félkész vezeték megmarad', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  const ut = k.megoldas[0]!;
  await egerHuz(page, ut.slice(0, 2));
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-vezetekek', new RegExp(`^${ut.slice(0, 2).join('\\.')}\\|`));
  await egerHuz(page, ut.slice(1));
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-osszekotve', '1');
});

test('az „Új pálya” új pályát ad, a jutalom eltűnik', async ({ page }) => {
  await betolt(page, { ut: UT });
  const a = await kiadas<Kiadas>(page);
  for (const ut of a.megoldas) await erintesHuz(page, ut);
  await expect(page.locator('.jutalom')).toBeVisible();
  await page.locator('.gomb-uj').tap();
  await expect.poll(async () => (await kiadas<Kiadas>(page)).generalasok).toBe(2);
  await expect(page.locator('.jutalom')).toBeHidden();
  await expect(page.locator('[data-jatekter]')).toHaveAttribute('data-osszekotve', '0');
});

for (const [nev, meret] of [['allo', ALLO], ['fekvo', FEKVO]] as const) {
  test(`görgetés nélkül elfér (${nev}), a mezők legalább 48 px`, async ({ page }) => {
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
    const t = (await page.locator('.vez-tabla').boundingBox())!;
    expect(t.x).toBeGreaterThanOrEqual(ter.x);
    expect(t.y).toBeGreaterThanOrEqual(ter.y);
    expect(t.x + t.width).toBeLessThanOrEqual(ter.x + ter.width + 0.5);
    expect(t.y + t.height).toBeLessThanOrEqual(ter.y + ter.height + 0.5);
    expect(t.width / 5).toBeGreaterThanOrEqual(48);
    expect(t.height / 5).toBeGreaterThanOrEqual(48);
    if (KEPEK) await page.screenshot({ path: `${KEPEK}/vezetek-${nev}.png` });
  });
}

test('a feladványoldalon nincs hivatkozás (KH13)', async ({ page }) => {
  await betolt(page, { ut: UT });
  await expect(page.locator('a')).toHaveCount(0);
});

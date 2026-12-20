/**
 * Robotprogramozás e2e (U3, gyors változat): a megoldó parancssorát nyílgombokkal
 * beviszi, „Indítás” → a robot célba ér, jutalom; görgetés nélkül elfér.
 */
import { ALLO, FEKVO, betolt, expect, kiadas, test } from './segedek';

interface Kiadas {
  palya: { start: { x: number; y: number }; cel: { x: number; y: number } };
  megoldas: Array<'fel' | 'le' | 'bal' | 'jobb'>;
}

const UT = 'robot/';

test('a megoldás parancssorával a robot célba ér és jutalmat ad', async ({ page }) => {
  await betolt(page, { ut: UT });
  const k = await kiadas<Kiadas>(page);
  const ter = page.locator('[data-jatekter]');
  await expect(ter).toHaveAttribute('data-robot', `${k.palya.start.x},${k.palya.start.y}`);
  // Üres parancssornál az Indítás nem csinál semmit.
  await page.locator('.robot-inditas').tap();
  await expect(ter).not.toHaveAttribute('data-eredmeny', /.+/);
  for (const irany of k.megoldas) await page.locator(`.robot-nyil[data-irany="${irany}"]`).tap();
  await expect(ter).toHaveAttribute('data-program', k.megoldas.join(','));
  await page.locator('.robot-inditas').tap();
  await expect(page.locator('.jutalom')).toBeVisible({ timeout: 15_000 });
  await expect(ter).toHaveAttribute('data-robot', `${k.palya.cel.x},${k.palya.cel.y}`);
  await expect(page.locator('a')).toHaveCount(0);
});

for (const [nev, meret] of [['allo', ALLO], ['fekvo', FEKVO]] as const) {
  test(`görgetés nélkül elfér (${nev}), az érintési célok legalább 48 px`, async ({ page }) => {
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
    const ter = (await page.locator('[data-jatekter]').boundingBox())!;
    for (const sel of ['.robot-racs', '.robot-program', '.robot-nyil', '.robot-muveletek .gomb']) {
      for (const el of await page.locator(sel).all()) {
        const b = (await el.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(ter.x);
        expect(b.y).toBeGreaterThanOrEqual(ter.y);
        expect(b.x + b.width).toBeLessThanOrEqual(ter.x + ter.width + 0.5);
        expect(b.y + b.height).toBeLessThanOrEqual(ter.y + ter.height + 0.5);
        if (sel === '.robot-nyil' || sel === '.robot-muveletek .gomb') {
          expect(b.width).toBeGreaterThanOrEqual(48);
          expect(b.height).toBeGreaterThanOrEqual(48);
        }
      }
    }
  });
}

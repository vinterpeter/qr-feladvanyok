/**
 * Nyomtatóoldal (U1c, terv 9.; TC-NYOM-01–05): Chromiumban egy A4-es PDF-oldal,
 * 9 kártya; a QR-ek `jsqr`-rel dekódolva a végleges címre mutatnak, akárhonnan
 * nyitottuk az oldalt; a QR-jel oldala ≥ 40 mm, 4 modulos csendes zónával.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { BrowserContext, Page } from '@playwright/test';
import { expect, test } from './segedek';

const SITE = 'https://vinterpeter.github.io/qr-feladvanyok/';
const IDK = ['robot', 'aramkor', 'vezetek', 'labirintus', 'kabel', 'fenysugar', 'szamzar', 'szokitalalo', 'meglepetes'];
const NEVEK = ['Robotprogramozás', 'Áramkör', 'Vezetékösszekötés', 'Labirintus', 'Kábelkövetés', 'Fénysugár', 'Számzár', 'Szókitalálás', 'Meglepetés'];
const KEPEK = process.env.QRF_KEPEK;
const PX_PER_MM = 96 / 25.4;
const jsqrUt = createRequire(import.meta.url).resolve('jsqr/dist/jsQR.js');

/** PNG → szöveg a böngészőben, egy CSP nélküli üres lapon. */
async function dekodolo(context: BrowserContext) {
  const p = await context.newPage();
  await p.setContent('<canvas></canvas>');
  await p.addScriptTag({ content: readFileSync(jsqrUt, 'utf8') });
  return async (png: Buffer): Promise<string | null> =>
    p.evaluate(async (b64) => {
      const img = new Image();
      const bajtok = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      img.src = URL.createObjectURL(new Blob([bajtok], { type: 'image/png' }));
      await img.decode();
      const c = document.querySelector('canvas')!;
      c.width = img.width + 40;
      c.height = img.height + 40;
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 20, 20);
      const d = g.getImageData(0, 0, c.width, c.height);
      const jsQR = (window as unknown as { jsQR: (a: Uint8ClampedArray, w: number, h: number) => { data: string } | null }).jsQR;
      return jsQR(d.data, d.width, d.height)?.data ?? null;
    }, png.toString('base64'));
}

async function kartyak(page: Page, url: string) {
  await page.goto(url);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.kartya')).toHaveCount(9);
}

test('NYOM-01: egy A4-es oldal, 9 kártya névvel, ikonnal és QR-rel', async ({ page }) => {
  const kulso: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== 'http://localhost:4318') kulso.push(r.url());
  });
  await kartyak(page, 'nyomtatas/');
  await expect(page.locator('.kartya-nev')).toHaveText(NEVEK);
  await expect(page.locator('.kartya .kartya-ikon')).toHaveCount(9);
  await expect(page.locator('.kartya svg.qr')).toHaveCount(9);
  await expect(page.locator('#nyomtat')).toBeHidden();
  const pdf = await page.pdf({
    format: 'A4',
    preferCSSPageSize: true,
    printBackground: true,
    margin: { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' },
  });
  const szoveg = pdf.toString('latin1');
  expect(szoveg.match(/\/Type\s*\/Page(?![s\w])/g)?.length, 'PDF-oldalak').toBe(1);
  const mb = szoveg.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
  expect(Math.abs(Number(mb?.[1]) - 595)).toBeLessThanOrEqual(1);
  expect(Math.abs(Number(mb?.[2]) - 842)).toBeLessThanOrEqual(1);
  if (KEPEK) writeFileSync(`${KEPEK}/nyomtatas.pdf`, pdf);
  expect(kulso, 'NYOM-02: csak saját eredet').toEqual([]);
});

test('NYOM-05: QR-jel ≥ 40 mm, 4 modulos csendes zóna, M szint', async ({ page }) => {
  await kartyak(page, 'nyomtatas/');
  for (const qr of await page.locator('svg.qr').all()) {
    const b = (await qr.boundingBox())!;
    const n = Number(await qr.getAttribute('data-modulok'));
    const vb = (await qr.getAttribute('viewBox'))!.split(' ').map(Number);
    expect(vb).toEqual([-4, -4, n + 8, n + 8]);
    const jelMm = (b.width * n) / (n + 8) / PX_PER_MM;
    expect(jelMm).toBeGreaterThanOrEqual(40);
    // A kártya kerete (vágóvonal) a csendes zónán kívül van.
    const k = (await qr.locator('xpath=..').boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(k.x);
    expect(b.x + b.width).toBeLessThanOrEqual(k.x + k.width);
  }
});

for (const nyitas of ['http://localhost:4318/qr-feladvanyok/nyomtatas/', 'http://localhost:4318/qr-feladvanyok/nyomtatas/?x=1#y']) {
  test(`NYOM-03, 04: a QR-ek a végleges címre mutatnak (${nyitas})`, async ({ page, context }) => {
    const dekodol = await dekodolo(context);
    await kartyak(page, nyitas);
    const kartya = page.locator('.kartya');
    for (let i = 0; i < 9; i++) {
      const k = kartya.nth(i);
      const png = await k.locator('svg.qr').screenshot();
      expect(await dekodol(png), NEVEK[i]).toBe(`${SITE}${IDK[i]}/`);
      await expect(k).toHaveAttribute('data-feladvany', IDK[i]!);
    }
    if (KEPEK && !nyitas.includes('?')) await page.screenshot({ path: `${KEPEK}/nyomtatas-print.png`, fullPage: true });
  });
}

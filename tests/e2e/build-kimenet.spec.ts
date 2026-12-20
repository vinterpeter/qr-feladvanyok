/**
 * TC-HALO-02, TC-GIT-04 (build-rész): a kirakandó `dist` statikus átnézése. A
 * `http(s)://` előfordulások csak a végleges saját cím, szabványos névtér-cím
 * vagy a licencoldal (nem betöltött) hivatkozásai lehetnek. Az e2e előtt a
 * Playwright webServer-e friss buildet készít.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const DIST = resolve(import.meta.dirname, '../../dist');
const SAJAT = 'https://vinterpeter.github.io/qr-feladvanyok/';
const NEVTEREK = ['http://www.w3.org/2000/svg', 'http://www.w3.org/1999/xlink', 'http://www.w3.org/1999/xhtml'];

function fajlok(d: string): string[] {
  return readdirSync(d).flatMap((n) => {
    const f = join(d, n);
    return statSync(f).isDirectory() ? fajlok(f) : [f];
  });
}

test('HALO-02: a build-kimenetben nincs külső cím, CDN, analitika, gépi útvonal', () => {
  const rossz: string[] = [];
  for (const f of fajlok(DIST)) {
    const s = readFileSync(f, 'utf8');
    const licencoldal = f.endsWith(join('licencek', 'index.html'));
    for (const [url] of s.matchAll(/https?:\/\/[^"'\s)<>`]*/g)) {
      const ok = url.startsWith(SAJAT) || NEVTEREK.includes(url) || (licencoldal && url.startsWith('https://'));
      if (!ok) rossz.push(`${f}: ${url}`);
    }
    for (const minta of [/fonts\.googleapis/, /\bcdn\b/i, /analytics/i, /gtag/, /\/Users\//, /\/home\//, /C:\\\\/]) {
      if (minta.test(s)) rossz.push(`${f}: ${minta}`);
    }
  }
  expect(rossz).toEqual([]);
});

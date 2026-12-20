/**
 * TC-CI-05: a füstpróba helyi álszerveren, rövidített határidővel. (a) hiányzó szkript,
 * (b) hiányzó feladványcím, (c) végig régi build → a határidő után 1, előtte nem;
 * (d) a 2. próbától jó build → 0.
 */
import { spawn } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';

const SZKRIPT = new URL('../../scripts/fustproba.mjs', import.meta.url).pathname;
const OLDALAK = ['', 'nyomtatas/', 'licencek/', 'robot/', 'aramkor/', 'vezetek/', 'labirintus/', 'kabel/', 'fenysugar/', 'szamzar/', 'szokitalalo/', 'meglepetes/'];
const HATARIDO = 700;
const KOZ = 150;

interface Hiba { nincsSzkript?: boolean; nincsOldal?: string; build?: (fookeres: number) => string }

let szerver: Server | null = null;
afterEach(() => {
  szerver?.close();
  szerver = null;
});

async function indit(h: Hiba = {}): Promise<string> {
  let fookeres = 0;
  szerver = createServer((req, res) => {
    const ut = new URL(req.url ?? '/', 'http://x').pathname;
    const html = (build: string, script: string) =>
      `<!doctype html><meta name="qrf-build" content="${build}"><link rel="stylesheet" href="/q/assets/a.css"><script type="module" src="/q/assets/${script}"></script>`;
    if (ut === '/q/assets/a.css' || ut === '/q/assets/nemtalalt.js' || (ut === '/q/assets/f.js' && !h.nincsSzkript)) {
      res.writeHead(200).end('x');
      return;
    }
    const oldal = OLDALAK.find((o) => ut === `/q/${o}`);
    if (oldal !== undefined && oldal !== h.nincsOldal) {
      if (oldal === '') fookeres++;
      res.writeHead(200, { 'content-type': 'text/html' }).end(html(h.build?.(fookeres) ?? 'jo', 'f.js'));
      return;
    }
    res.writeHead(404, { 'content-type': 'text/html' }).end(html('jo', 'nemtalalt.js'));
  });
  await new Promise<void>((r) => szerver!.listen(0, '127.0.0.1', r));
  return `http://127.0.0.1:${(szerver!.address() as AddressInfo).port}/q/`;
}

function futtat(alap: string): Promise<{ kod: number | null; ms: number }> {
  const kezdet = Date.now();
  return new Promise((r) => {
    const p = spawn(process.execPath, [SZKRIPT, alap], {
      env: { ...process.env, ELVART_BUILD: 'jo', FUST_HATARIDO_MS: String(HATARIDO), FUST_KOZ_MS: String(KOZ) },
      stdio: 'ignore',
    });
    p.on('exit', (kod) => r({ kod, ms: Date.now() - kezdet }));
  });
}

describe('füstpróba (TC-CI-04, 05)', () => {
  it('ép oldal → 0 az első próbán', async () => {
    expect((await futtat(await indit())).kod).toBe(0);
  });

  for (const [nev, h] of [
    ['(a) hiányzó szkriptfájl', { nincsSzkript: true }],
    ['(b) hiányzó feladványcím', { nincsOldal: 'szamzar/' }],
    ['(c) végig régi qrf-build', { build: () => 'regi' }],
  ] as const) {
    it(`${nev} → a határidő után 1`, async () => {
      const { kod, ms } = await futtat(await indit(h));
      expect(kod).toBe(1);
      expect(ms).toBeGreaterThanOrEqual(HATARIDO - KOZ);
    });
  }

  it('(d) a 2. próbától jó build → 0', async () => {
    expect((await futtat(await indit({ build: (n) => (n < 2 ? 'regi' : 'jo') }))).kod).toBe(0);
  });

  it('ELVART_BUILD nélkül → 2', async () => {
    const kod = await new Promise<number | null>((r) => {
      const env = { ...process.env };
      delete env.ELVART_BUILD;
      spawn(process.execPath, [SZKRIPT, 'http://127.0.0.1:1/'], { env, stdio: 'ignore' }).on('exit', r);
    });
    expect(kod).toBe(2);
  });
});

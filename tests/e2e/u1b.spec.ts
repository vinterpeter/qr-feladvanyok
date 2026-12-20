/**
 * U1b: főoldal, címek, 404-átirányítás, tároló, licencoldal, hálózat és CSP a fő
 * build preview-ján (TC-FO, TC-CIM, TC-HALO, TC-LIC, TC-ISM részben). A
 * feladványoldalak itt még a „készül” lapot mutatják; a játékos esetek az U2–U5-ben jönnek.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './segedek';

const BASE = '/qr-feladvanyok/';
const TIPUSOK = ['robot', 'aramkor', 'vezetek', 'labirintus', 'kabel', 'fenysugar', 'szamzar', 'szokitalalo'];
const ELKESZULT_LAPOK = TIPUSOK.filter((t) => t !== 'szamzar'); // a számzár külön ágon készül

/** CSP-sértések és nem saját eredetű kérések gyűjtése. */
/**
 * A 404.html dokumentumot a szerver (élesben a Pages is) 404-es státusszal adja; ezt
 * a WebKit konzolhibaként naplózza. Csak ezt az egy bejegyzést engedjük el, és
 * ellenőrizzük, hogy a 404 csak a dokumentumé volt.
 */
async function atiranyitas(page: Page, hibak: string[], ut: string) {
  const rossz: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400) rossz.push(`${r.status()} ${r.request().resourceType()}`);
  });
  await page.goto(ut);
  await expect(page).toHaveURL(`http://localhost:4318${BASE}`);
  await expect(page.locator('#hivatkozasok a')).toHaveCount(9);
  expect(rossz).toEqual(['404 document']);
  const i = hibak.findIndex((h) => h.includes('status of 404'));
  if (i >= 0) hibak.splice(i, 1);
}

async function figyel(page: Page) {
  const kulso: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol !== 'data:' && u.origin !== 'http://localhost:4318') kulso.push(r.url());
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __CSP__: string[] };
    w.__CSP__ = [];
    document.addEventListener('securitypolicyviolation', (e) => w.__CSP__.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  return {
    async ellenoriz() {
      expect(kulso, 'külső kérés').toEqual([]);
      expect(await page.evaluate(() => (window as unknown as { __CSP__: string[] }).__CSP__)).toEqual([]);
    },
  };
}

test.describe('főoldal (TC-FO)', () => {
  test('FO-01: 9 belépési pont + nyomtatóoldal, mind betölt', async ({ page }) => {
    const f = await figyel(page);
    const v = await page.goto('./');
    expect(v?.status()).toBe(200);
    const hiv = page.locator('#hivatkozasok a');
    await expect(hiv).toHaveCount(9);
    const celok = [...(await hiv.evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).pathname))), new URL(await page.locator('a.nyomtatas-hiv').evaluate((a) => (a as HTMLAnchorElement).href)).pathname];
    expect(celok).toEqual([...TIPUSOK.map((t) => `${BASE}${t}/`), `${BASE}meglepetes/`, `${BASE}nyomtatas/`]);
    await f.ellenoriz();
    await page.locator('a[data-feladvany="robot"]').click();
    await expect(page).toHaveURL(`${BASE}robot/`);
    await expect(page.locator('main[data-feladvany="robot"]')).toBeVisible();
  });

  test('FO-02, LIC-02: Irányított hozzáférés sor, licencoldal elérhető és md-ből készült', async ({ page }) => {
    const f = await figyel(page);
    await page.goto('./');
    await expect(page.locator('[data-tipp="iranyitott"]')).toContainText('Irányított hozzáférés');
    await page.getByRole('link', { name: /Licencek/ }).click();
    await expect(page).toHaveURL(`${BASE}licencek/`);
    await expect(page.locator('main.licencek h2')).toHaveText('Harmadik felek összetevői');
    await expect(page.locator('main.licencek')).toContainText('MIT');
    await f.ellenoriz();
  });

  test('FO-03: nincs magyar hang → 3 s után tájékoztató sor, előtte nem', async ({ page }) => {
    await page.addInitScript(() => {
      const synth = { getVoices: () => [{ lang: 'en-US' }], speak() {}, cancel() {}, addEventListener() {}, removeEventListener() {} };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {}, configurable: true });
    });
    await page.goto('./');
    const sor = page.locator('[data-tipp="hang"]');
    await page.waitForTimeout(2000);
    await expect(sor).toBeHidden();
    await expect(sor).toBeVisible({ timeout: 3000 });
    await expect(sor).toContainText('Magyar');
  });

  test('FO-04: késleltetett magyar hang → nincs tájékoztató sor', async ({ page }) => {
    await page.addInitScript(() => {
      let hangok: unknown[] = [];
      const figy: Array<() => void> = [];
      const synth = {
        getVoices: () => hangok,
        speak() {},
        cancel() {},
        addEventListener: (_n: string, cb: () => void) => figy.push(cb),
        removeEventListener() {},
      };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {}, configurable: true });
      setTimeout(() => {
        hangok = [{ lang: 'hu-HU' }];
        figy.forEach((cb) => cb());
      }, 1500);
    });
    await page.goto('./');
    await page.waitForTimeout(5000);
    await expect(page.locator('[data-tipp="hang"]')).toBeHidden();
  });

  test('FO-05: build-azonosító a metában (40 hexa) és röviden a láblécben', async ({ page }) => {
    await page.goto('./');
    const sha = await page.locator('meta[name="qrf-build"]').getAttribute('content');
    expect(sha).toMatch(/^[0-9a-f]{40}$/);
    await expect(page.locator('#build')).toHaveText(sha!.slice(0, 7));
  });
});

test.describe('címek (TC-CIM)', () => {
  test('CIM-01, 10: a rögzített címek közvetlenül betöltenek, 404 nélkül', async ({ page }) => {
    const f = await figyel(page);
    const rossz: string[] = [];
    page.on('response', (r) => {
      if (r.status() >= 400) rossz.push(`${r.status()} ${r.url()}`);
    });
    for (const t of [...ELKESZULT_LAPOK, 'meglepetes']) {
      const v = await page.goto(`${BASE}${t}/`);
      expect(v?.status(), t).toBe(200);
      await expect(page).toHaveURL(`${BASE}${t}/`);
      await expect(page.locator(`main[data-feladvany="${t}"]`)).not.toBeEmpty();
    }
    expect(rossz).toEqual([]);
    await f.ellenoriz();
  });

  test('CIM-11: nyomtatóoldal és licencoldal betölt', async ({ page }) => {
    for (const t of ['nyomtatas', 'licencek']) {
      expect((await page.goto(`${BASE}${t}/`))?.status()).toBe(200);
      await expect(page.locator('h1')).toBeVisible();
    }
  });

  test('CIM-02: ismeretlen cím → főoldal, előzmény nélkül', async ({ page, hibak }) => {
    await page.goto('about:blank');
    await atiranyitas(page, hibak, `${BASE}robotx/`);
    expect(await page.evaluate(() => history.length)).toBe(2);
    await page.goBack();
    await expect(page).toHaveURL('about:blank');
  });

  const FOOLDALRA = [
    'Robot/', 'ROBOT/', 'robot/extra/', 'szam%20zar/', 'szamz%C3%A1r/', 'robot%2F..%2Fszamzar/',
    '%3Cscript%3Ealert(1)%3C%2Fscript%3E/', '/evil.example/', '%2F%2Fevil.example/',
    '%00/', '%0A/', '%E2%80%AE/', '%FF/', '%25%32%65/', '..%2F..%2F/', `${'a'.repeat(1500)}/`,
  ];
  for (const ut of FOOLDALRA) {
    test(`CIM-03–07: ${ut.slice(0, 40)} → főoldal`, async ({ page, hibak }) => {
      const f = await figyel(page);
      let parbeszed = false;
      page.on('dialog', (d) => {
        parbeszed = true;
        void d.dismiss();
      });
      await atiranyitas(page, hibak, `${BASE}${ut}`);
      expect(parbeszed).toBe(false);
      await expect(page.locator('script:not([src]), img[onerror], svg[onload]')).toHaveCount(0);
      await f.ellenoriz();
    });
  }

  const MARAD = [
    ['robot/index.html', 'robot'],
    ['robot/?x=1', 'robot'],
    ['robot/#abc', 'robot'],
    ['robot/#<img src=x onerror=alert(1)>', 'robot'],
    [`robot/#${'x'.repeat(100_000)}`, 'robot'],
    [`robot/?q=${'x'.repeat(8000)}`, 'robot'],
    ['?<svg onload=alert(1)>', null],
    ['?/https://evil.example', null],
    ['?p=//evil.example', null],
    ['#//evil.example', null],
  ] as const;
  for (const [ut, cel] of MARAD) {
    test(`CIM-03–07: ${ut.slice(0, 40)} → ${cel ?? 'főoldal'}, a cím hatástalan`, async ({ page }) => {
      const f = await figyel(page);
      let parbeszed = false;
      page.on('dialog', (d) => {
        parbeszed = true;
        void d.dismiss();
      });
      await page.goto(`${BASE}${ut}`);
      if (cel) await expect(page.locator(`main[data-feladvany="${cel}"]`)).not.toBeEmpty();
      else await expect(page.locator('#hivatkozasok a')).toHaveCount(9);
      expect(new URL(page.url()).host).toBe('localhost:4318');
      expect(parbeszed).toBe(false);
      await expect(page.locator('img[onerror], svg[onload]')).toHaveCount(0);
      await f.ellenoriz();
    });
  }

  test('CIM-08: a meglepetés nem irányít át, nem ír előzményt', async ({ page }) => {
    await page.goto('about:blank');
    await page.goto(`${BASE}meglepetes/`);
    await expect(page.locator('main[data-feladvany="meglepetes"]')).not.toBeEmpty();
    await expect(page).toHaveURL(`http://localhost:4318${BASE}meglepetes/`);
    expect(await page.evaluate(() => history.length)).toBe(2);
  });

  test('CIM-12: a tesztmód címből és tárolóból nem kapcsolható be', async ({ page }) => {
    for (const ut of ['robot/?mag=1', 'robot/#mag=1', 'robot/?seed=1', 'meglepetes/?mag=1']) {
      await page.goto(`${BASE}${ut}`);
      await page.evaluate(() => {
        localStorage.setItem('mag', '1');
        localStorage.setItem('seed', '1');
      });
      await page.reload();
      expect(await page.evaluate(() => ['__QRF__', '__QRF_TESZT__'].filter((k) => k in window))).toEqual([]);
    }
  });
});

test.describe('tároló és hálózat (TC-ISM, TC-HALO)', () => {
  for (const nyers of ['{', '42', 'null', '[]', 'x'.repeat(1_000_000), '{"v":1,"utolso":{"robot":["<img src=x onerror=alert(1)>"]},"utolsoTipus":"<script>"}']) {
    test(`ISM-06: sérült tároló (${nyers.slice(0, 20)}) → hiba nélkül betölt`, async ({ page }) => {
      await page.addInitScript((n) => localStorage.setItem('qrf.v1', n), nyers);
      for (const t of ['robot', 'meglepetes']) {
        await page.goto(`${BASE}${t}/`);
        await expect(page.locator(`main[data-feladvany="${t}"]`)).not.toBeEmpty();
        await expect(page.locator('img[onerror]')).toHaveCount(0);
      }
    });
  }

  test('ISM-07: elérhetetlen tároló mellett is betölt', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('SecurityError'); } });
    });
    for (const t of ['robot', 'meglepetes']) {
      await page.goto(`${BASE}${t}/`);
      await expect(page.locator(`main[data-feladvany="${t}"]`)).not.toBeEmpty();
    }
  });

  test('HALO-01, 03, ISM-04: minden oldal csak saját eredet, nincs süti, nincs más tároló', async ({ page, context }) => {
    const f = await figyel(page);
    for (const t of ['', 'nyomtatas/', 'licencek/', ...ELKESZULT_LAPOK.map((x) => `${x}/`), 'meglepetes/']) {
      await page.goto(`${BASE}${t}`);
      const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
      expect(csp, t).toContain("connect-src 'none'");
    }
    await f.ellenoriz();
    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
    const ls = await page.evaluate(() => Object.keys(localStorage));
    expect(ls.every((k) => k === 'qrf.v1')).toBe(true);
  });
});

import { expect, type Page, test as alap } from '@playwright/test';

export type HangMod = 'hu' | 'en' | 'kesleltetett' | 'nincs';

/** Böngészőhibák gyűjtése: minden V-esetnél a konzol hibamentes (tesztesetek, Közös megállapodások). */
export const test = alap.extend<{ hibak: string[] }>({
  hibak: [
    async ({ page }, use) => {
      const hibak: string[] = [];
      page.on('pageerror', (e) => hibak.push(`pageerror: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') hibak.push(`console.error: ${m.text()}`);
      });
      await use(hibak);
      expect(hibak, 'konzolhibák').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/**
 * Ál-beszédszintézis az oldal betöltése előtt (terv 9.: a Linuxos/emulált
 * WebKitben nincs magyar hang). A kimondott szövegek a window.__HANG_NAPLO__-ba kerülnek.
 */
function alHang(mod: HangMod) {
  const w = window as unknown as Record<string, unknown>;
  const naplo: Array<{ esemeny: string; szoveg?: string; lang?: string }> = [];
  w.__HANG_NAPLO__ = naplo;
  if (mod === 'nincs') {
    Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
    return;
  }
  const HU = { lang: 'hu-HU', name: 'Tünde', default: false, localService: true, voiceURI: 'hu' };
  const EN = { lang: 'en-US', name: 'Samantha', default: true, localService: true, voiceURI: 'en' };
  let hangok: unknown[] = mod === 'hu' ? [EN, HU] : mod === 'en' ? [EN] : [];
  const figyelok: Array<() => void> = [];
  const synth = {
    getVoices: () => hangok,
    speak(u: { text: string; lang: string }) {
      naplo.push({ esemeny: 'speak', szoveg: u.text, lang: u.lang });
    },
    cancel() {
      naplo.push({ esemeny: 'cancel' });
    },
    addEventListener(n: string, cb: () => void) {
      if (n === 'voiceschanged') figyelok.push(cb);
    },
    removeEventListener(n: string, cb: () => void) {
      const i = figyelok.indexOf(cb);
      if (n === 'voiceschanged' && i >= 0) figyelok.splice(i, 1);
    },
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  class Utterance {
    lang = '';
    voice: unknown = null;
    constructor(public text: string) {}
  }
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true });
  if (mod === 'kesleltetett') {
    setTimeout(() => {
      hangok = [EN, HU];
      for (const cb of [...figyelok]) cb();
    }, 1500);
  }
}

export interface Betoltes {
  mag?: number | null; // null → nincs tesztkapocs
  hang?: HangMod;
  ut?: string;
}

export async function betolt(page: Page, { mag = 1234, hang = 'hu', ut = '' }: Betoltes = {}) {
  await page.addInitScript(alHang, hang);
  if (mag !== null) {
    await page.addInitScript((m) => {
      (window as unknown as Record<string, unknown>).__QRF_TESZT__ = { mag: m, kiad: true };
    }, mag);
  }
  await page.goto(ut);
  await expect(page.locator('[data-jatekter]')).toBeVisible();
}

export interface QrfKiadas {
  mag: number;
  tipus: string;
  palya: { lampak: boolean[] };
  megoldas: number[];
  ujjlenyomat: string;
  generalasok: number;
  elozmeny: string[];
}

export const kiadas = (page: Page) =>
  page.evaluate(() => (window as unknown as { __QRF__: unknown }).__QRF__) as Promise<QrfKiadas>;

export const allapot = (page: Page) => page.locator('.proba-racs').getAttribute('data-allapot');

/** Koppintás egy lámpára; `zarolt` esetén a hozzáférhetőség-várakozás nélkül (a zárolt játéktér nem fogad érintést). */
export async function koppint(page: Page, i: number, zarolt = false) {
  await page.locator(`.proba-lampa[data-i="${i}"]`).tap(zarolt ? { force: true } : {});
}

export async function megold(page: Page) {
  const { megoldas } = await kiadas(page);
  for (const i of megoldas) await koppint(page, i);
}

export const ALLO = { width: 744, height: 1000 };
export const FEKVO = { width: 1133, height: 640 };

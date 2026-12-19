import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ujFelolvaso, type FelolvasoKornyezet } from '../../src/core/felolvasas';

type Hang = { lang: string; name: string };

/** Ál-beszédszintézis: a hanglista és az események kívülről vezérelhetők. */
function alKornyezet(kezdoHangok: Hang[] | 'dob' = []) {
  let hangok = kezdoHangok;
  const synthFigyelok: Array<() => void> = [];
  const docFigyelok = new Map<string, Array<() => void>>();
  const naplo: string[] = [];
  const kimondott: Array<{ text: string; lang: string; voice: Hang | null }> = [];
  class Utterance {
    lang = '';
    voice: Hang | null = null;
    constructor(public text: string) {}
  }
  const speechSynthesis = {
    getVoices() {
      if (hangok === 'dob') throw new Error('nem elérhető');
      return hangok;
    },
    speak(u: Utterance) {
      naplo.push('speak');
      kimondott.push({ text: u.text, lang: u.lang, voice: u.voice });
    },
    cancel() {
      naplo.push('cancel');
    },
    addEventListener(nev: string, cb: () => void) {
      if (nev === 'voiceschanged') synthFigyelok.push(cb);
    },
    removeEventListener(nev: string, cb: () => void) {
      const i = synthFigyelok.indexOf(cb);
      if (nev === 'voiceschanged' && i >= 0) synthFigyelok.splice(i, 1);
    },
  };
  const document = {
    addEventListener(nev: string, cb: () => void) {
      docFigyelok.set(nev, [...(docFigyelok.get(nev) ?? []), cb]);
    },
    removeEventListener(nev: string, cb: () => void) {
      docFigyelok.set(nev, (docFigyelok.get(nev) ?? []).filter((x) => x !== cb));
    },
  };
  const kornyezet = {
    speechSynthesis,
    SpeechSynthesisUtterance: Utterance,
    document,
  } as unknown as FelolvasoKornyezet;
  return {
    kornyezet,
    naplo,
    kimondott,
    beallit(h: Hang[]) {
      hangok = h;
    },
    voiceschanged() {
      for (const cb of [...synthFigyelok]) cb();
    },
    docEsemeny(nev: string) {
      for (const cb of [...(docFigyelok.get(nev) ?? [])]) cb();
    },
    figyelokSzama: () => synthFigyelok.length + [...docFigyelok.values()].reduce((a, l) => a + l.length, 0),
  };
}

const HU: Hang = { lang: 'hu-HU', name: 'Tünde' };
const EN: Hang = { lang: 'en-US', name: 'Samantha' };

describe('felolvasás – magyar hang keresése (D11, KH8, KH9)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('van magyar hang → elérhető, és magyar hanggal olvas fel', () => {
    const k = alKornyezet([EN, HU]);
    const f = ujFelolvaso(k.kornyezet);
    expect(f.van()).toBe(true);
    f.felolvas('Vezesd el a robotot a zászlóig!');
    expect(k.kimondott).toEqual([{ text: 'Vezesd el a robotot a zászlóig!', lang: 'hu-HU', voice: HU }]);
  });

  it('a nyelvkód kis-nagybetűtől és elválasztótól függetlenül hu-val kezdődik', () => {
    for (const lang of ['HU-hu', 'hu_HU', 'hu']) {
      expect(ujFelolvaso(alKornyezet([{ lang, name: 'x' }]).kornyezet).van()).toBe(true);
    }
    expect(ujFelolvaso(alKornyezet([{ lang: 'de-HU', name: 'x' }]).kornyezet).van()).toBe(false);
  });

  it('csak angol hang → nem elérhető, felolvasás nem szól (TC-UTAS-04)', () => {
    const k = alKornyezet([EN]);
    const f = ujFelolvaso(k.kornyezet);
    vi.advanceTimersByTime(3500);
    expect(f.van()).toBe(false);
    f.felolvas('szöveg');
    expect(k.kimondott).toEqual([]);
  });

  it('nincs beszédszintézis-felület → nem elérhető, nem dob (TC-UTAS-05)', () => {
    const f = ujFelolvaso({} as FelolvasoKornyezet);
    expect(f.van()).toBe(false);
    expect(() => f.felolvas('x')).not.toThrow();
    expect(() => f.leallit()).not.toThrow();
  });

  it('a getVoices() hibája nem elérhető állapotot ad, nem kivételt', () => {
    expect(ujFelolvaso(alKornyezet('dob').kornyezet).van()).toBe(false);
  });

  it('késleltetett betöltés: voiceschanged után elérhető, a figyelő értesül (TC-UTAS-03)', () => {
    const k = alKornyezet([]);
    const f = ujFelolvaso(k.kornyezet);
    const figyelo = vi.fn();
    f.figyel(figyelo);
    expect(f.van()).toBe(false);
    vi.advanceTimersByTime(1500);
    k.beallit([HU]);
    k.voiceschanged();
    expect(f.van()).toBe(true);
    expect(figyelo).toHaveBeenLastCalledWith(true);
  });

  it('esemény nélkül is észreveszi 3 mp-en belül (250 ms-os újranézés)', () => {
    const k = alKornyezet([]);
    const f = ujFelolvaso(k.kornyezet);
    const figyelo = vi.fn();
    f.figyel(figyelo);
    vi.advanceTimersByTime(1000);
    k.beallit([HU]);
    vi.advanceTimersByTime(250);
    expect(f.van()).toBe(true);
    expect(figyelo).toHaveBeenCalledWith(true);
  });

  it('3 mp után már nem kérdez időzítővel, de láthatóság-váltásra és első érintésre újranéz', () => {
    const k = alKornyezet([]);
    const f = ujFelolvaso(k.kornyezet);
    vi.advanceTimersByTime(3100);
    k.beallit([HU]);
    vi.advanceTimersByTime(1000);
    expect(f.van()).toBe(false);
    k.docEsemeny('visibilitychange');
    expect(f.van()).toBe(true);

    const k2 = alKornyezet([]);
    const f2 = ujFelolvaso(k2.kornyezet);
    vi.advanceTimersByTime(3100);
    k2.beallit([HU]);
    k2.docEsemeny('pointerdown');
    expect(f2.van()).toBe(true);
  });

  it('ismételt felolvasás: előbb leállítja a futót, egyszerre egy szól (TC-UTAS-07)', () => {
    const k = alKornyezet([HU]);
    const f = ujFelolvaso(k.kornyezet);
    f.felolvas('egy');
    f.felolvas('egy');
    expect(k.naplo).toEqual(['cancel', 'speak', 'cancel', 'speak']);
  });

  it('a hang eltűnése után a figyelő false-t kap', () => {
    const k = alKornyezet([HU]);
    const f = ujFelolvaso(k.kornyezet);
    const figyelo = vi.fn();
    f.figyel(figyelo);
    k.beallit([EN]);
    k.voiceschanged();
    expect(f.van()).toBe(false);
    expect(figyelo).toHaveBeenLastCalledWith(false);
  });

  it('megszüntetéskor minden eseménykezelőt és időzítőt levesz', () => {
    const k = alKornyezet([]);
    const f = ujFelolvaso(k.kornyezet);
    expect(k.figyelokSzama()).toBeGreaterThan(0);
    f.megszuntet();
    expect(k.figyelokSzama()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { Vel } from '../../src/core/vel';
import {
  elfogadasiArany,
  ellenorzottGeneralas,
  type Ellenorzes,
  type GeneraloForras,
} from '../../src/core/general';

/** Sorszámozott pályákat adó álgenerátor: a k-adik próbára a `minta(k)` dönt. */
function alGenerator(
  minta: (k: number) => Partial<Ellenorzes> & { uj?: string; jo?: boolean },
): GeneraloForras<{ k: number; r: number }> & { hivasok: number } {
  const f = {
    id: 'al',
    hivasok: 0,
    general(v: Vel) {
      f.hivasok++;
      return { k: f.hivasok, r: v.kovetkezo() };
    },
    ellenoriz(p: { k: number }): Ellenorzes {
      const m = minta(p.k);
      return {
        megoldhato: m.megoldhato ?? true,
        korlatonBelul: m.korlatonBelul ?? true,
        kezdetbenMegoldott: m.kezdetbenMegoldott ?? false,
        meroszamok: { k: p.k },
        megoldas: `m${p.k}`,
      };
    },
    visszajatszik(p: { k: number }, megoldas: unknown) {
      return megoldas === `m${p.k}` && (minta(p.k).jo ?? true);
    },
    ujjlenyomat(p: { k: number }) {
      return minta(p.k).uj ?? `u${p.k}`;
    },
  };
  return f;
}

const allora = () => 0;

/**
 * Felület nélküli álgenerátor a tulajdonságteszthez: három kocka; elfogadható, ha az
 * összeg 8–12 és nem három egyforma. A „megoldás” az összeg, a visszajátszás újraszámolja.
 */
const kockaForras: GeneraloForras<{ dobas: number[] }> = {
  id: 'kocka',
  general: (v) => ({ dobas: [v.egesz(1, 6), v.egesz(1, 6), v.egesz(1, 6)] }),
  ellenoriz(p) {
    const osszeg = p.dobas.reduce((a, b) => a + b, 0);
    return {
      megoldhato: true,
      korlatonBelul: osszeg >= 8 && osszeg <= 12,
      kezdetbenMegoldott: new Set(p.dobas).size === 1,
      meroszamok: { osszeg },
      megoldas: osszeg,
    };
  },
  visszajatszik: (p, m) => m === p.dobas.reduce((a, b) => a + b, 0),
  ujjlenyomat: (p) => p.dobas.join('-'),
};

describe('general – ellenőrzött generálás szerződése (terv 4.)', () => {
  it('az első megfelelő pályát adja, és mindet a megoldóval ellenőrzi', () => {
    const f = alGenerator((k) => ({ megoldhato: k >= 3 }));
    const e = ellenorzottGeneralas(f, new Vel(1), { ora: allora });
    expect(e.palya.k).toBe(3);
    expect(e.proba).toBe(3);
    expect(e.ismetlesTiltasNelkul).toBe(false);
    expect(e.ellenorzes.meroszamok).toEqual({ k: 3 });
  });

  it('elveti a korláton kívüli és a kezdetben megoldott pályát', () => {
    const f = alGenerator((k) => ({ korlatonBelul: k !== 1, kezdetbenMegoldott: k === 2 }));
    expect(ellenorzottGeneralas(f, new Vel(1), { ora: allora }).palya.k).toBe(3);
  });

  it('kihagyja az utolsó 10 között szereplő ujjlenyomatot', () => {
    const f = alGenerator(() => ({}));
    const e = ellenorzottGeneralas(f, new Vel(1), { tiltott: ['u1', 'u2'], ora: allora });
    expect(e.palya.k).toBe(3);
    expect(e.ujjlenyomat).toBe('u3');
  });

  it('200 próba után figyelmeztet a maggal, de a tartalékot csak 900 ms után adja (terv 4.)', () => {
    let t = 0;
    const ora = () => (t += 1);
    const f = alGenerator((k) => ({ uj: 'mindig', megoldhato: k !== 1 }));
    const figyelmeztet = vi.fn();
    const e = ellenorzottGeneralas(f, new Vel(77), { tiltott: ['mindig'], ora, figyelmeztet });
    expect(e.proba).toBeGreaterThan(200);
    expect(e.idoMs).toBeGreaterThanOrEqual(900);
    expect(e.palya.k).toBe(2);
    expect(e.ismetlesTiltasNelkul).toBe(true);
    expect(e.ellenorzes.megoldhato).toBe(true);
    expect(figyelmeztet).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(figyelmeztet.mock.calls[0])).toContain('77');
  });

  it('900 ms után is a tartalékot adja, ha az ismétlés-tiltás miatt nincs friss pálya', () => {
    let t = 0;
    const ora = () => (t += 100);
    const f = alGenerator(() => ({ uj: 'mindig' }));
    const e = ellenorzottGeneralas(f, new Vel(1), { tiltott: ['mindig'], ora, figyelmeztet: () => {} });
    expect(e.ismetlesTiltasNelkul).toBe(true);
    expect(e.proba).toBeLessThan(200);
    expect(e.proba).toBeGreaterThanOrEqual(8);
  });

  it('a megoldó konkrét megoldását visszajátssza (D6): hamis „megoldható” állítást elvet', () => {
    const f = alGenerator((k) => ({ jo: k >= 4 }));
    const e = ellenorzottGeneralas(f, new Vel(1), { ora: allora });
    expect(e.palya.k).toBe(4);
  });

  it('megoldás nélküli „megoldható” ellenőrzést sem fogad el', () => {
    const f = alGenerator(() => ({}));
    const ell = f.ellenoriz.bind(f);
    f.ellenoriz = (p) => ({ ...ell(p), megoldas: undefined });
    expect(() => ellenorzottGeneralas(f, new Vel(1), { ora: allora, vegsoKorlat: 50, figyelmeztet: () => {} })).toThrow();
  });

  it('ha nincs tartalék, a korlátok után is tovább keres, és soha nem ad ellenőrizetlen pályát', () => {
    let t = 0;
    const ora = () => (t += 50);
    const f = alGenerator((k) => ({ megoldhato: k > 450 }));
    const figyelmeztet = vi.fn();
    const e = ellenorzottGeneralas(f, new Vel(5), { ora, figyelmeztet });
    expect(e.palya.k).toBe(451);
    expect(e.ellenorzes.megoldhato).toBe(true);
    expect(e.ismetlesTiltasNelkul).toBe(false);
    expect(figyelmeztet).toHaveBeenCalledTimes(1);
  });

  it('végtelen ciklus helyett hibát dob, ha soha nincs megfelelő pálya (a maggal)', () => {
    const f = alGenerator(() => ({ megoldhato: false }));
    expect(() =>
      ellenorzottGeneralas(f, new Vel(31337), { ora: allora, vegsoKorlat: 1000, figyelmeztet: () => {} }),
    ).toThrow(/31337/);
    expect(f.hivasok).toBe(1000);
  });

  it('egyetlen PRNG-folyamból dolgozik: azonos mag → azonos pálya', () => {
    const a = ellenorzottGeneralas(kockaForras, new Vel(424242), {});
    const b = ellenorzottGeneralas(kockaForras, new Vel(424242), {});
    expect(a.ujjlenyomat).toBe(b.ujjlenyomat);
    expect(a.palya).toEqual(b.palya);
  });

  it('az eredmény méri a generálás idejét', () => {
    let t = 1000;
    const e = ellenorzottGeneralas(alGenerator(() => ({})), new Vel(1), { ora: () => (t += 7) });
    expect(e.idoMs).toBe(7);
  });

  it('tulajdonságteszt egy álgenerátoron: 1000 pálya, mind megfelel, elfogadási arány ≥ 5 %', () => {
    const magok = Array.from({ length: 1000 }, (_, i) => 1_000_003 * i + 17);
    for (const mag of magok) {
      const e = ellenorzottGeneralas(kockaForras, new Vel(mag >>> 0), {});
      const ell = kockaForras.ellenoriz(e.palya);
      expect(ell.megoldhato && ell.korlatonBelul && !ell.kezdetbenMegoldott).toBe(true);
    }
    const m = elfogadasiArany(kockaForras, magok.map((m) => m >>> 0));
    expect(m.proba).toBeGreaterThanOrEqual(1000);
    expect(m.arany).toBeGreaterThanOrEqual(0.05);
  });

  it('elfogadasiArany() bukik (arány < 5 %) egy gyakran elvető generátornál', () => {
    const f = alGenerator((k) => ({ megoldhato: k % 50 === 0 }));
    const m = elfogadasiArany(f, [1, 2, 3]);
    expect(m.arany).toBeLessThan(0.05);
  });
});

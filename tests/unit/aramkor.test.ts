import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { elfogadasiArany, elfogadhato, ellenorzottGeneralas } from '../../src/core/general';
import { Vel } from '../../src/core/vel';
import { general } from '../../src/puzzles/aramkor/generator';
import { ellenoriz, megold, visszajatszik } from '../../src/puzzles/aramkor/megoldo';
import { bejar, eg, forgat, koppint, vegek, type AramkorPalya, type Mezo } from '../../src/puzzles/aramkor/szabalyok';

const forras = { id: 'aramkor', general, ellenoriz, visszajatszik, ujjlenyomat: (p: AramkorPalya) => JSON.stringify(p) };

const U: Mezo = { t: 'ures' };
const E = (f: number): Mezo => ({ t: 'egyenes', f });
const K = (f: number): Mezo => ({ t: 'kanyar', f });

/**
 * Ismert 4×4 pálya, megoldott állapotban. Az elem (0,0): + jobbra, − lefelé.
 * Hurok: (0,1)→(0,2)→(0,3)↓(1,3)↓(2,3)↓(3,3)←(3,2)←(3,1)←(3,0)↑(2,0)↑(1,0)↑ elem.
 * Izzó a (0,3)-ban (balra–le).
 */
const kesz: AramkorPalya = {
  meret: 4,
  mezok: [
    [{ t: 'elem', plusz: 1, minusz: 2 }, E(1), E(3), { t: 'izzo', a: 3, b: 2 }],
    [E(0), U, U, E(2)],
    [E(0), U, U, E(0)],
    [K(0), E(1), E(1), K(3)],
  ],
};

describe('áramkör szabályai', () => {
  it('forgatás 90°-kal, egyenes 0° = 180°; a rögzített darab nem fordul', () => {
    expect(forgat(E(3))).toEqual(E(0));
    expect(vegek(E(0))).toEqual([0, 2]);
    expect(vegek(E(2))).toEqual([0, 2]);
    expect(vegek(K(3))).toEqual([3, 0]);
    expect(forgat({ t: 'izzo', a: 0, b: 1 })).toEqual({ t: 'izzo', a: 0, b: 1 });
  });

  it('zárt hurok az izzón át: ég', () => {
    expect(bejar(kesz).allapot).toBe('eg');
    expect(bejar(kesz).ut).toHaveLength(11);
  });

  it('elfordított darab: nyitott, nem ég', () => {
    const p = koppint(kesz, 3, 3);
    expect(bejar(p).allapot).toBe('nyitott');
    expect(eg(p)).toBe(false);
  });

  it('rövidzár: izzó nélkül ér a − pólusba, nem ég', () => {
    // Az elem + jobbra, − lefelé; három kanyar izzó nélkül visszaköt.
    const p: AramkorPalya = {
      meret: 4,
      mezok: [
        [{ t: 'elem', plusz: 1, minusz: 2 }, K(2), U, { t: 'izzo', a: 0, b: 2 }],
        [K(0), K(3), U, U],
        [U, U, U, U],
        [U, U, U, U],
      ],
    };
    expect(bejar(p).allapot).toBe('rovidzar');
    expect(eg(p)).toBe(false);
  });
});

describe('áramkör megoldója (ismert bemenetek)', () => {
  it('megoldott pálya: 10 vezeték, 0 rossz, kezdetben megoldott', () => {
    const m = megold(kesz)!;
    expect(m.legrovidebb).toBe(10);
    expect(m.rossz).toBe(0);
    expect(ellenoriz(kesz).kezdetbenMegoldott).toBe(true);
  });

  it('elforgatott darabok: a legkevesebb forgatást adja, visszajátszva ég', () => {
    let p = koppint(kesz, 0, 1); // egyenes 1→2: rossz
    p = koppint(p, 3, 0, 2); // kanyar 0→2: rossz
    p = koppint(p, 2, 3, 2); // egyenes 0→2: egyenértékű, nem rossz
    p = koppint(p, 1, 0, 3); // egyenes 0→3: rossz
    const e = ellenoriz(p);
    expect(e.megoldhato).toBe(true);
    expect(e.meroszamok.rossz).toBe(3);
    expect(e.korlatonBelul).toBe(true);
    expect(e.kezdetbenMegoldott).toBe(false);
    expect(visszajatszik(p, e.megoldas)).toBe(true);
  });

  it('a visszajátszás elutasítja a hibás koppintásokat', () => {
    const p = koppint(kesz, 0, 1);
    expect(visszajatszik(p, [])).toBe(false);
    expect(visszajatszik(p, 'x')).toBe(false);
    expect(visszajatszik(p, [[0, 0, 1]])).toBe(false); // az elem nem forog
    expect(visszajatszik(p, [[0, 1, 4]])).toBe(false);
    expect(visszajatszik(p, [[0, 1, 1]])).toBe(true);
  });
});

describe('áramkör generátor – 200 pályás tulajdonságteszt', () => {
  it('minden ellenőrzötten generált pálya megoldható, korláton belüli, kezdetben nem ég', () => {
    let leglassabb = 0;
    for (let mag = 0; mag < 200; mag++) {
      const e = ellenorzottGeneralas(forras, new Vel(mag), { figyelmeztet: () => {} });
      leglassabb = Math.max(leglassabb, e.idoMs);
      const p = e.palya;
      const ell = ellenoriz(p);
      expect(elfogadhato(forras, p, ell)).toBe(true);
      expect([4, 5]).toContain(p.meret);
      expect(eg(p)).toBe(false);
      expect(ell.meroszamok.legrovidebb).toBeGreaterThanOrEqual(6);
      expect(ell.meroszamok.legrovidebb).toBeLessThanOrEqual(14);
      expect(ell.meroszamok.rossz).toBeGreaterThanOrEqual(3);
      expect(ell.meroszamok.rossz).toBeLessThanOrEqual(8);
      expect(visszajatszik(p, ell.megoldas)).toBe(true);
    }
    expect(leglassabb).toBeLessThan(200);
  });

  it('mindkét méret előfordul; az elfogadási arány 5 % fölött', () => {
    const meretek = new Set<number>();
    for (let mag = 0; mag < 50; mag++) meretek.add(general(new Vel(mag)).meret);
    expect(meretek).toEqual(new Set([4, 5]));
    const magok = Array.from({ length: 100 }, (_, i) => i);
    expect(elfogadasiArany(forras, magok).arany).toBeGreaterThan(0.05);
  });
});

describe('TC-GEN-12 (áramkör): a megoldó csak a szabályokat importálja', () => {
  it('a megoldo.ts nem importálja a generátort vagy a nézetet', () => {
    const forrasKod = readFileSync(resolve(import.meta.dirname, '../../src/puzzles/aramkor/megoldo.ts'), 'utf8');
    const importok = [...forrasKod.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    for (const i of importok) {
      const tiszta = i === './szabalyok' || /^import type/m.test(forrasKod.split('\n').find((s) => s.includes(`'${i}'`)) ?? '');
      expect(tiszta, `megengedetlen import: ${i}`).toBe(true);
    }
  });
});

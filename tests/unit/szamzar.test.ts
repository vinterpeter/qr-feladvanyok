import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { elfogadasiArany, elfogadhato, ellenorzottGeneralas } from '../../src/core/general';
import { Vel } from '../../src/core/vel';
import { general } from '../../src/puzzles/szamzar/generator';
import { ellenoriz, megold, visszajatszik } from '../../src/puzzles/szamzar/megoldo';
import { forgat, nyit, nyomErteke, type SzamzarPalya } from '../../src/puzzles/szamzar/szabalyok';

const forras = { id: 'szamzar', general, ellenoriz, visszajatszik, ujjlenyomat: (p: SzamzarPalya) => JSON.stringify(p) };

const ismert: SzamzarPalya = {
  kod: [3, 7, 1],
  nyomok: [
    { tipus: 'targy', targy: 'alma', db: 3 },
    { tipus: 'osszeg', a: 4, b: 3 },
    { tipus: 'targy', targy: 'hal', db: 1 },
  ],
  kezdo: [5, 2, 9],
};

describe('számzár szabályai', () => {
  it('a tárcsa körbefordul (9→1, 1→9)', () => {
    expect(forgat(9, 1)).toBe(1);
    expect(forgat(1, -1)).toBe(9);
    expect(forgat(4, 1)).toBe(5);
    expect(forgat(4, -1)).toBe(3);
  });

  it('nyom értéke: tárgyak száma, illetve a tagok összege', () => {
    expect(nyomErteke({ tipus: 'targy', targy: 'eper', db: 6 })).toBe(6);
    expect(nyomErteke({ tipus: 'osszeg', a: 2, b: 5 })).toBe(7);
  });

  it('nyitás: csak mindhárom helyes jegynél nyílik; a helyes tárcsákat jelzi', () => {
    expect(nyit([3, 7, 1], [3, 7, 1])).toEqual({ nyitva: true, helyes: [true, true, true] });
    expect(nyit([3, 7, 1], [3, 2, 1])).toEqual({ nyitva: false, helyes: [true, false, true] });
    expect(nyit([3, 7, 1], [1, 3, 7])).toEqual({ nyitva: false, helyes: [false, false, false] });
  });
});

describe('számzár megoldója (ismert bemenetek)', () => {
  it('a nyomokból kiolvassa a kódot, és a rövidebb irányba forgat', () => {
    const m = megold(ismert)!;
    expect(m.kod).toEqual([3, 7, 1]);
    // 5→3: két lépés le; 2→7: négy le (2,1,9,8,7) vs öt fel; 9→1: egy fel.
    expect(m.lepesek).toEqual([[0, -1], [0, -1], [1, -1], [1, -1], [1, -1], [1, -1], [2, 1]]);
    expect(visszajatszik(ismert, m.lepesek)).toBe(true);
  });

  it('ha a nyom mást mond, mint a kód, nem megoldható', () => {
    const rossz: SzamzarPalya = { ...ismert, nyomok: [{ tipus: 'targy', targy: 'alma', db: 4 }, ismert.nyomok[1], ismert.nyomok[2]] };
    expect(ellenoriz(rossz).megoldhato).toBe(false);
  });

  it('a kódjegyen álló kezdő tárcsa korláton kívül van; a teljes kódon álló kezdetben megoldott', () => {
    expect(ellenoriz({ ...ismert, kezdo: [3, 2, 9] }).korlatonBelul).toBe(false);
    expect(ellenoriz({ ...ismert, kezdo: [3, 7, 1] }).kezdetbenMegoldott).toBe(true);
  });

  it('korlát: összeadás tagja 1–8, összeg legfeljebb 9; tárgy 1–9 db', () => {
    const tag9: SzamzarPalya = { ...ismert, kod: [3, 9, 1], nyomok: [ismert.nyomok[0], { tipus: 'osszeg', a: 9, b: 0 }, ismert.nyomok[2]] };
    expect(ellenoriz(tag9).korlatonBelul).toBe(false);
    const sok: SzamzarPalya = { ...ismert, kod: [10, 7, 1], nyomok: [{ tipus: 'targy', targy: 'alma', db: 10 }, ismert.nyomok[1], ismert.nyomok[2]] };
    expect(ellenoriz(sok).korlatonBelul).toBe(false);
  });

  it('a visszajátszás elutasítja a hibás vagy rossz lépéssort', () => {
    expect(visszajatszik(ismert, [])).toBe(false);
    expect(visszajatszik(ismert, 'x')).toBe(false);
    expect(visszajatszik(ismert, [[3, 1]])).toBe(false);
    expect(visszajatszik(ismert, [[0, 2]])).toBe(false);
  });
});

describe('számzár generátor – 1000 pályás tulajdonságteszt (KH6, KH7)', () => {
  it('minden ellenőrzötten generált pálya megoldható, korláton belüli, kezdetben nem megoldott', () => {
    for (let mag = 0; mag < 1000; mag++) {
      const e = ellenorzottGeneralas(forras, new Vel(mag), { figyelmeztet: () => {} });
      const p = e.palya;
      expect(elfogadhato(forras, p, ellenoriz(p))).toBe(true);
      for (let i = 0; i < 3; i++) {
        const n = p.nyomok[i]!;
        expect(nyomErteke(n)).toBe(p.kod[i]);
        expect(p.kod[i]).toBeGreaterThanOrEqual(1);
        expect(p.kod[i]).toBeLessThanOrEqual(9);
        expect(p.kezdo[i]).not.toBe(p.kod[i]);
        if (n.tipus === 'targy') {
          expect(n.db).toBeGreaterThanOrEqual(1);
          expect(n.db).toBeLessThanOrEqual(9);
        } else {
          expect(n.a).toBeGreaterThanOrEqual(1);
          expect(n.b).toBeGreaterThanOrEqual(1);
          expect(n.a).toBeLessThanOrEqual(8);
          expect(n.b).toBeLessThanOrEqual(8);
          expect(n.a + n.b).toBeLessThanOrEqual(9);
        }
      }
    }
  });

  it('mindkét nyomtípus és többféle tárgy előfordul; az elfogadási arány 5 % fölött', () => {
    const tipusok = new Set<string>();
    const targyak = new Set<string>();
    for (let mag = 0; mag < 300; mag++) {
      for (const n of general(new Vel(mag)).nyomok) {
        tipusok.add(n.tipus);
        if (n.tipus === 'targy') targyak.add(n.targy);
      }
    }
    expect(tipusok).toEqual(new Set(['targy', 'osszeg']));
    expect(targyak.size).toBeGreaterThanOrEqual(6);
    const magok = Array.from({ length: 200 }, (_, i) => i);
    expect(elfogadasiArany(forras, magok).arany).toBeGreaterThan(0.05);
  });
});

describe('TC-GEN-12 (számzár): a megoldó csak a szabályokat importálja', () => {
  it('a megoldo.ts nem importálja a generátort vagy a nézetet', () => {
    const forrasKod = readFileSync(resolve(import.meta.dirname, '../../src/puzzles/szamzar/megoldo.ts'), 'utf8');
    const importok = [...forrasKod.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    for (const i of importok) {
      const tiszta = i === './szabalyok' || /^import type/m.test(forrasKod.split('\n').find((s) => s.includes(`'${i}'`)) ?? '');
      expect(tiszta, `megengedetlen import: ${i}`).toBe(true);
    }
  });
});

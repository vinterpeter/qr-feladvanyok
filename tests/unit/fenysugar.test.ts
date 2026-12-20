import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { elfogadasiArany, elfogadhato, ellenorzottGeneralas } from '../../src/core/general';
import { utasitasMegfelel } from '../../src/core/keret';
import { Vel } from '../../src/core/vel';
import { fenysugar } from '../../src/puzzles/fenysugar/index';
import { general } from '../../src/puzzles/fenysugar/generator';
import { ellenoriz, megold, visszajatszik } from '../../src/puzzles/fenysugar/megoldo';
import { csuszik, megoldott, peremen, type FenysugarPalya } from '../../src/puzzles/fenysugar/szabalyok';

const forras = { id: 'fenysugar', general, ellenoriz, visszajatszik, ujjlenyomat: (p: FenysugarPalya) => JSON.stringify(p) };

/*
 * 6×6, X = alkatrész, S = start (0,0), K = kijárat (5,3).
 *   . . . . X .
 *   . . . . . .
 *   X . . . . .
 *   . . . . . .
 *   . . . . . .
 *   . . . K . .
 * Lefelé a (0,0)-ból: (1,0)-ban megáll (alatta alkatrész).
 */
const ismert: FenysugarPalya = {
  meret: 6,
  akadalyok: [[0, 4], [2, 0]],
  start: [0, 0],
  kijarat: [5, 3],
};

describe('fénysugár szabályai', () => {
  it('a fény az alkatrészig, illetve a lap széléig csúszik', () => {
    expect(csuszik(ismert, [0, 0], 'le').cel).toEqual([1, 0]);
    expect(csuszik(ismert, [0, 0], 'jobb').cel).toEqual([0, 3]);
    expect(csuszik(ismert, [0, 0], 'jobb').ut).toEqual([[0, 1], [0, 2], [0, 3]]);
    expect(csuszik(ismert, [1, 0], 'jobb').cel).toEqual([1, 5]);
  });

  it('falnak vagy alkatrésznek nyomva nem mozdul', () => {
    const c = csuszik(ismert, [0, 0], 'fel');
    expect(c.cel).toEqual([0, 0]);
    expect(c.ut).toEqual([]);
    expect(csuszik(ismert, [0, 3], 'jobb').ut).toEqual([]);
  });

  it('a kijáraton átcsúszó, máshol megálló fény nem megoldás', () => {
    // A (5,0)-ból jobbra a fény átcsúszik a (5,3)-on és a (5,5)-ön áll meg.
    const c = csuszik(ismert, [5, 0], 'jobb');
    expect(c.ut).toContainEqual([5, 3]);
    expect(c.cel).toEqual([5, 5]);
    expect(megoldott(ismert, c.cel)).toBe(false);
    expect(visszajatszik({ ...ismert, start: [5, 0] }, ['jobb'])).toBe(false);
  });

  it('a kijárat mezőjén megálló fény megoldás', () => {
    expect(megoldott(ismert, [5, 3])).toBe(true);
    // (0,3)-ból lefelé a lap aljáig: a kijáraton áll meg.
    expect(csuszik(ismert, [0, 3], 'le').cel).toEqual([5, 3]);
  });
});

describe('fénysugár megoldója (ismert bemenet)', () => {
  it('a legrövidebb irány-sorozatot adja, és a visszajátszás megoldja', () => {
    const m = megold(ismert)!;
    expect(m).toEqual(['jobb', 'le']);
    expect(visszajatszik(ismert, m)).toBe(true);
    // Két lépés: a 3–6 korláton kívül van.
    expect(ellenoriz(ismert).korlatonBelul).toBe(false);
    expect(ellenoriz(ismert).megoldhato).toBe(true);
  });

  it('elzárt kijárat: nem megoldható', () => {
    const zart: FenysugarPalya = { meret: 6, akadalyok: [[4, 5], [5, 4]], start: [0, 0], kijarat: [5, 5] };
    expect(megold(zart)).toBeNull();
    expect(ellenoriz(zart).megoldhato).toBe(false);
  });

  it('a visszajátszás elutasítja a hibás bemenetet', () => {
    expect(visszajatszik(ismert, [])).toBe(false);
    expect(visszajatszik(ismert, 'jobb')).toBe(false);
    expect(visszajatszik(ismert, ['jobb', 'atlo'])).toBe(false);
    expect(visszajatszik(ismert, ['le', 'jobb'])).toBe(false);
  });

  it('start a kijáraton: kezdetben megoldott', () => {
    expect(ellenoriz({ ...ismert, start: [5, 3] }).kezdetbenMegoldott).toBe(true);
  });
});

describe('fénysugár generátor – 200 pályás tulajdonságteszt', () => {
  it('minden ellenőrzötten generált pálya megoldható, 6–8-as, 3–6 lépéses', () => {
    for (let mag = 0; mag < 200; mag++) {
      const e = ellenorzottGeneralas(forras, new Vel(mag), { figyelmeztet: () => {} });
      const p = e.palya;
      expect(elfogadhato(forras, p, ellenoriz(p))).toBe(true);
      expect(p.meret).toBeGreaterThanOrEqual(6);
      expect(p.meret).toBeLessThanOrEqual(8);
      expect(peremen(p.meret, p.start)).toBe(true);
      expect(peremen(p.meret, p.kijarat)).toBe(true);
      const m = megold(p)!;
      expect(m.length).toBeGreaterThanOrEqual(3);
      expect(m.length).toBeLessThanOrEqual(6);
      // A megoldás közben a fény nem áll meg korábban a kijáraton.
      let hol = p.start;
      m.forEach((irany, i) => {
        hol = csuszik(p, hol, irany).cel;
        expect(megoldott(p, hol)).toBe(i === m.length - 1);
      });
    }
  });

  it('az elfogadási arány 5 % fölött; többféle méret előfordul', () => {
    const meretek = new Set<number>();
    for (let mag = 0; mag < 100; mag++) meretek.add(general(new Vel(mag)).meret);
    expect(meretek).toEqual(new Set([6, 7, 8]));
    const magok = Array.from({ length: 200 }, (_, i) => i);
    expect(elfogadasiArany(forras, magok).arany).toBeGreaterThan(0.05);
  });
});

describe('fénysugár modul', () => {
  it('utasítás a korlátokon belül, „Újra” gombot kér', () => {
    expect(utasitasMegfelel(fenysugar.utasitas)).toBe(true);
    expect(fenysugar.ujraGomb).toBe(true);
    expect(fenysugar.id).toBe('fenysugar');
  });

  it('a megoldo.ts csak a szabályokat importálja', () => {
    const forrasKod = readFileSync(resolve(import.meta.dirname, '../../src/puzzles/fenysugar/megoldo.ts'), 'utf8');
    const importok = [...forrasKod.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    for (const i of importok) {
      const tiszta = i === './szabalyok' || /^import type/m.test(forrasKod.split('\n').find((s) => s.includes(`'${i}'`)) ?? '');
      expect(tiszta, `megengedetlen import: ${i}`).toBe(true);
    }
  });
});

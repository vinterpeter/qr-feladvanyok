import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { elfogadasiArany, elfogadhato, ellenorzottGeneralas } from '../../src/core/general';
import { utasitasMegfelel } from '../../src/core/keret';
import { Vel } from '../../src/core/vel';
import { vezetek } from '../../src/puzzles/vezetek/index';
import { general } from '../../src/puzzles/vezetek/generator';
import { ellenoriz, legrovidebbUtak, megold, visszajatszik } from '../../src/puzzles/vezetek/megoldo';
import {
  kezd,
  lep,
  manhattan,
  megoldott,
  osszekotve,
  uresVezetekek,
  type VezetekPalya,
  type Vezetekek,
} from '../../src/puzzles/vezetek/szabalyok';

const forras = { id: 'vezetek', general, ellenoriz, visszajatszik, ujjlenyomat: (p: VezetekPalya) => JSON.stringify(p) };

/*
 * Mezőindexek (sor·5 + oszlop):
 *  0  1  2  3  4
 *  5  6  7  8  9
 * 10 11 12 13 14
 * 15 16 17 18 19
 * 20 21 22 23 24
 */
const ismert: VezetekPalya = {
  meret: 5,
  parok: [
    [0, 4], // felső sor
    [10, 14], // középső sor
    [20, 24], // alsó sor
  ],
};

function huz(p: VezetekPalya, v: Vezetekek, ut: number[]): Vezetekek {
  const k = kezd(p, v, ut[0]!);
  if (!k) return v;
  let ki = k.v;
  for (const c of ut.slice(1)) ki = lep(p, ki, k.par, c);
  return ki;
}

describe('vezeték szabályai', () => {
  it('végpontról húzva összeköti a párt; üres mezőről nem indul húzás', () => {
    const v = huz(ismert, uresVezetekek(ismert), [0, 1, 2, 3, 4]);
    expect(v[0]).toEqual([0, 1, 2, 3, 4]);
    expect(osszekotve(ismert, v, 0)).toBe(true);
    expect(kezd(ismert, v, 7)).toBeNull();
  });

  it('nem szomszédos mezőre nem lép; kész vezeték nem nyúlik tovább', () => {
    let v = huz(ismert, uresVezetekek(ismert), [0, 1]);
    expect(lep(ismert, v, 0, 3)).toBe(v);
    v = huz(ismert, uresVezetekek(ismert), [0, 1, 2, 3, 4]);
    expect(lep(ismert, v, 0, 9)).toBe(v);
  });

  it('idegen végponton nem lehet áthúzni', () => {
    const v = huz(ismert, uresVezetekek(ismert), [0, 5]);
    expect(lep(ismert, v, 0, 10)).toBe(v);
  });

  it('más vezetéken áthúzva a régi vezeték törlődik', () => {
    let v = huz(ismert, uresVezetekek(ismert), [10, 11, 12, 13, 14]);
    expect(osszekotve(ismert, v, 1)).toBe(true);
    v = huz(ismert, v, [0, 1, 6, 11]);
    expect(v[0]).toEqual([0, 1, 6, 11]);
    expect(v[1]).toEqual([]);
  });

  it('visszahúzva a saját vezeték rövidül', () => {
    let v = huz(ismert, uresVezetekek(ismert), [0, 1, 2, 7]);
    const k = kezd(ismert, v, 7)!;
    v = lep(ismert, k.v, 0, 2);
    expect(v[0]).toEqual([0, 1, 2]);
    v = lep(ismert, v, 0, 0);
    expect(v[0]).toEqual([0]);
  });

  it('a félkész vezeték megmarad, a végéről folytatható', () => {
    let v = huz(ismert, uresVezetekek(ismert), [0, 1, 2]);
    expect(v[0]).toEqual([0, 1, 2]);
    v = huz(ismert, v, [2, 3, 4]);
    expect(v[0]).toEqual([0, 1, 2, 3, 4]);
    expect(osszekotve(ismert, v, 0)).toBe(true);
  });

  it('végpontról újra húzva a pár vezetéke újraindul (A8), a másik végpontról is', () => {
    let v = huz(ismert, uresVezetekek(ismert), [0, 1, 2, 3, 4]);
    v = kezd(ismert, v, 4)!.v;
    expect(v[0]).toEqual([4]);
    expect(osszekotve(ismert, v, 0)).toBe(false);
  });

  it('megoldott, ha minden pár össze van kötve', () => {
    let v = uresVezetekek(ismert);
    v = huz(ismert, v, [0, 1, 2, 3, 4]);
    v = huz(ismert, v, [10, 11, 12, 13, 14]);
    expect(megoldott(ismert, v)).toBe(false);
    v = huz(ismert, v, [24, 23, 22, 21, 20]);
    expect(megoldott(ismert, v)).toBe(true);
  });
});

describe('vezeték megoldója', () => {
  it('ismert pályán diszjunkt utakat ad, és visszajátszva megoldott', () => {
    const m = megold(ismert)!;
    expect(m).not.toBeNull();
    expect(visszajatszik(ismert, m)).toBe(true);
    expect(legrovidebbUtak(ismert)).toEqual([5, 5, 5]);
    const e = ellenoriz(ismert);
    expect(e).toMatchObject({ megoldhato: true, korlatonBelul: true, kezdetbenMegoldott: false });
  });

  it('elzárt pár: nem megoldható', () => {
    // Az 1-es pár a sarokban (0), a 2-es pár végpontjai elzárják (1 és 5).
    const zart: VezetekPalya = { meret: 5, parok: [[0, 12], [1, 5], [20, 24]] };
    expect(megold(zart)).toBeNull();
    expect(ellenoriz(zart).megoldhato).toBe(false);
  });

  it('korlát: szomszédos pár, rövid utak, rossz párszám', () => {
    expect(ellenoriz({ meret: 5, parok: [[0, 1], [10, 14], [20, 24]] }).korlatonBelul).toBe(false);
    expect(ellenoriz({ meret: 5, parok: [[0, 2], [10, 12], [20, 22]] }).korlatonBelul).toBe(false);
    expect(ellenoriz({ meret: 5, parok: [[0, 4], [20, 24]] }).korlatonBelul).toBe(false);
  });

  it('a visszajátszás elutasítja a hibás útvonalat', () => {
    expect(visszajatszik(ismert, 'x')).toBe(false);
    expect(visszajatszik(ismert, [[0, 2, 4]])).toBe(false);
    expect(visszajatszik(ismert, [[0, 1, 2, 3, 4], [10, 11, 12, 13, 14]])).toBe(false);
    // A második út átvágja az elsőt: az első törlődik → nem megoldott.
    expect(visszajatszik(ismert, [[0, 1, 2, 3, 4], [10, 11, 12, 13, 14], [20, 21, 22, 23, 24], [10, 5, 0]])).toBe(false);
  });
});

describe('vezeték generátor – 200 pályás tulajdonságteszt', () => {
  it('minden ellenőrzötten generált pálya megoldható, korláton belüli', () => {
    for (let mag = 0; mag < 200; mag++) {
      const e = ellenorzottGeneralas(forras, new Vel(mag), { figyelmeztet: () => {} });
      const p = e.palya;
      expect(elfogadhato(forras, p, ellenoriz(p))).toBe(true);
      expect(p.parok.length).toBeGreaterThanOrEqual(3);
      expect(p.parok.length).toBeLessThanOrEqual(4);
      for (const [a, b] of p.parok) expect(manhattan(a, b)).toBeGreaterThan(1);
      expect(Math.max(...legrovidebbUtak(p))).toBeGreaterThanOrEqual(4);
      expect(visszajatszik(p, e.ellenorzes.megoldas)).toBe(true);
    }
  });

  it('3 és 4 pár is előfordul; az elfogadási arány 5 % fölött; gyors', () => {
    const db = new Set<number>();
    for (let mag = 0; mag < 100; mag++) db.add(general(new Vel(mag)).parok.length);
    expect(db).toEqual(new Set([3, 4]));
    const magok = Array.from({ length: 200 }, (_, i) => i);
    const t0 = performance.now();
    expect(elfogadasiArany(forras, magok).arany).toBeGreaterThan(0.05);
    expect((performance.now() - t0) / magok.length).toBeLessThan(200);
  });

  it('az utasítás megfelel a szabályoknak', () => {
    expect(utasitasMegfelel(vezetek.utasitas)).toBe(true);
  });
});

describe('TC-GEN-12 (vezeték): a megoldó csak a szabályokat importálja', () => {
  it('a megoldo.ts nem importálja a generátort vagy a nézetet', () => {
    const forrasKod = readFileSync(resolve(import.meta.dirname, '../../src/puzzles/vezetek/megoldo.ts'), 'utf8');
    const importok = [...forrasKod.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    for (const i of importok) {
      const tiszta = i === './szabalyok' || /^import type/m.test(forrasKod.split('\n').find((s) => s.includes(`'${i}'`)) ?? '');
      expect(tiszta, `megengedetlen import: ${i}`).toBe(true);
    }
  });
});

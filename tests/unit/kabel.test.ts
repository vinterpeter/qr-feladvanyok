import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { utasitasMegfelel } from '../../src/core/keret';
import { elfogadasiArany, elfogadhato, ellenorzottGeneralas } from '../../src/core/general';
import { Vel } from '../../src/core/vel';
import { general } from '../../src/puzzles/kabel/generator';
import { ellenoriz, geometria, megold, metszes, szog, visszajatszik } from '../../src/puzzles/kabel/megoldo';
import { aljzatKabele, helyX, valaszt, vegAljzat, type KabelPalya } from '../../src/puzzles/kabel/szabalyok';

const forras = { id: 'kabel', general, ellenoriz, visszajatszik, ujjlenyomat: (p: KabelPalya) => JSON.stringify(p) };

const X = [50, 150, 250, 350, 450];
const egyenes = (i: number) => Array.from({ length: 6 }, () => X[i]!);

/**
 * Ismert pálya: a 0. kábel kétszer cserél (az 1.-vel, majd a 2.-vel), így a 2. aljzatba
 * fut; az 1. és 2. kábel egy-egy sávot balra lép. Minden keresztezés ~100°-os.
 */
const ismert: KabelPalya = {
  kabelek: [
    [50, 150, 250, 250, 250, 250],
    [150, 50, 50, 50, 50, 50],
    [250, 250, 150, 150, 150, 150],
    egyenes(3),
    egyenes(4),
  ],
  kiemelt: 0,
};

const seg = (ax: number, ay: number, bx: number, by: number) => ({ a: { x: ax, y: ay }, b: { x: bx, y: by }, kabel: 0 });

describe('kábel geometriai alapok', () => {
  it('metszés: csak a szakaszok belsejében; érintés és párhuzamos nem metszés', () => {
    expect(metszes(seg(0, 0, 100, 100), seg(100, 0, 0, 100))).toEqual({ x: 50, y: 50 });
    expect(metszes(seg(0, 0, 100, 100), seg(100, 100, 200, 0))).toBeNull(); // közös végpont
    expect(metszes(seg(0, 0, 0, 100), seg(10, 0, 10, 100))).toBeNull();
  });

  it('a metszésszög hegyesszögben mérve', () => {
    expect(szog(seg(0, 0, 0, 100), seg(-50, 50, 50, 50))).toBeCloseTo(90);
    expect(szog(seg(0, 0, 0, 100), seg(0, 0, 100, 100))).toBeCloseTo(45);
  });
});

describe('kábel megoldója (ismert bemenetek)', () => {
  it('a helyes aljzat a kiemelt vonal végpontjából jön; a visszajátszás a szabályokon ellenőriz', () => {
    expect(megold(ismert)).toBe(2);
    const e = ellenoriz(ismert);
    expect(e).toMatchObject({ megoldhato: true, korlatonBelul: true, kezdetbenMegoldott: false, megoldas: 2 });
    expect(e.meroszamok.keresztezes).toBe(2);
    expect(visszajatszik(ismert, 2)).toBe(true);
    expect(visszajatszik(ismert, 1)).toBe(false);
    expect(visszajatszik(ismert, '2')).toBe(false);
    expect(visszajatszik(ismert, 7)).toBe(false);
    expect(valaszt(ismert, 2)).toBe(true);
    expect(aljzatKabele(ismert, 0)).toBe(1);
    expect(vegAljzat(ismert.kabelek[2]!)).toBe(1);
  });

  it('elvet, ha a kiemelt kevesebb mint 2 másikat keresztez', () => {
    expect(ellenoriz({ ...ismert, kiemelt: 2 }).korlatonBelul).toBe(false); // a 2. csak a 0.-t keresztezi
  });

  it('elvet, ha a kiemelt a közvetlenül alatta lévő aljzatba fut', () => {
    const p: KabelPalya = { kabelek: [egyenes(0), egyenes(1), egyenes(2), egyenes(3), egyenes(4)], kiemelt: 3 };
    const e = ellenoriz(p);
    expect(e.megoldas).toBe(3);
    expect(e.korlatonBelul).toBe(false);
  });

  // A geometriai vizsgálat bármennyi kábelen fut; itt 2–3 kábellel szemléltetünk.
  const geo = (...kabelek: number[][]) => geometria({ kabelek, kiemelt: 0 });
  const tovabb = (x: number, y: number) => [x, y, y, y, y, y];

  it('elvet 45°-nál laposabb keresztezést', () => {
    // Egy irányba dőlő szakaszok: ~75° és ~51° a függőlegestől → ~24° a metszésszög.
    expect(geo(tovabb(50, 350), tovabb(150, 250)).hiba).toBe('szog');
    // Szomszédcsere: ~102° → hegyesszögben ~78°, elfogadott.
    expect(geo(tovabb(50, 150), tovabb(150, 50)).hiba).toBeNull();
  });

  it('elvet közös / érintő szakaszt (6 egységen belül metszés nélkül)', () => {
    expect(geo(tovabb(50, 100), tovabb(150, 104)).hiba).toBe('erinto');
    expect(geo(tovabb(50, 100), tovabb(150, 100)).hiba).toBe('erinto');
    expect(geo(tovabb(50, 100), tovabb(150, 110)).hiba).toBeNull();
  });

  it('elvet, ha három kábel egy pontban metsződik', () => {
    // Csere 100↔200 között, a harmadik egyenesen a 150-en: mindhárom a (150, 40)-ben.
    expect(geo(tovabb(100, 200), tovabb(150, 150), tovabb(200, 100)).hiba).toBe('harmas');
  });

  it('a hibás szerkezetű pálya nem megoldható', () => {
    expect(ellenoriz({ ...ismert, kiemelt: 5 }).megoldhato).toBe(false);
    expect(ellenoriz({ ...ismert, kabelek: ismert.kabelek.slice(0, 4) }).megoldhato).toBe(false);
    const ketszer: KabelPalya = { ...ismert, kabelek: [...ismert.kabelek.slice(0, 4), [450, 450, 450, 450, 450, 50]] };
    expect(ellenoriz(ketszer).megoldhato).toBe(false); // két kábel ugyanabba az aljzatba
    const nemAljzat: KabelPalya = { ...ismert, kabelek: [...ismert.kabelek.slice(0, 4), [450, 450, 450, 450, 450, 440]] };
    expect(ellenoriz(nemAljzat).megoldhato).toBe(false);
  });
});

describe('kábel generátor – 200 pályás tulajdonságteszt (KH6, KH7)', () => {
  it('minden ellenőrzötten generált pálya megfelel a geometriai korlátoknak', () => {
    for (let mag = 0; mag < 200; mag++) {
      const { palya: p } = ellenorzottGeneralas(forras, new Vel(mag), { figyelmeztet: () => {} });
      expect(elfogadhato(forras, p, ellenoriz(p))).toBe(true);
      const g = geometria(p);
      expect(g.hiba).toBeNull();
      expect(g.keresztezett[p.kiemelt]).toBeGreaterThanOrEqual(2);
      const veg = megold(p)!;
      expect(veg).not.toBe(p.kiemelt);
      expect(p.kabelek.map((k, i) => k[0] === helyX(i))).toEqual([true, true, true, true, true]);
      expect(new Set(p.kabelek.map((k) => vegAljzat(k))).size).toBe(5);
    }
  });

  it('többféle végső aljzat és kiemelt dugó; az elfogadási arány 5 % fölött', () => {
    const vegek = new Set<number>();
    const kiemeltek = new Set<number>();
    for (let mag = 0; mag < 100; mag++) {
      const { palya: p } = ellenorzottGeneralas(forras, new Vel(mag), { figyelmeztet: () => {} });
      vegek.add(megold(p)!);
      kiemeltek.add(p.kiemelt);
    }
    expect(vegek.size).toBe(5);
    expect(kiemeltek.size).toBe(5);
    expect(elfogadasiArany(forras, Array.from({ length: 200 }, (_, i) => i)).arany).toBeGreaterThan(0.05);
  });
});

describe('kábel: utasítás és függetlenség', () => {
  it('az utasítás ≤ 2 mondat, ≤ 12 szó', async () => {
    const { kabel } = await import('../../src/puzzles/kabel/index');
    expect(utasitasMegfelel(kabel.utasitas)).toBe(true);
  });

  it('a megoldo.ts nem importálja a generátort vagy a nézetet', () => {
    const forrasKod = readFileSync(resolve(import.meta.dirname, '../../src/puzzles/kabel/megoldo.ts'), 'utf8');
    const importok = [...forrasKod.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    for (const i of importok) {
      const tiszta = i === './szabalyok' || /^import type/m.test(forrasKod.split('\n').find((s) => s.includes(`'${i}'`)) ?? '');
      expect(tiszta, `megengedetlen import: ${i}`).toBe(true);
    }
  });
});

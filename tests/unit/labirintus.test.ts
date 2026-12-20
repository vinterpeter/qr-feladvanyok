import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { elfogadasiArany, elfogadhato, ellenorzottGeneralas } from '../../src/core/general';
import { Vel } from '../../src/core/vel';
import { general } from '../../src/puzzles/labirintus/generator';
import { ellenoriz, megold, visszajatszik } from '../../src/puzzles/labirintus/megoldo';
import { BIT, IRANYOK, celban, lep, peremen, type LabirintusPalya } from '../../src/puzzles/labirintus/szabalyok';

const forras = { id: 'labirintus', general, ellenoriz, visszajatszik, ujjlenyomat: (p: LabirintusPalya) => JSON.stringify(p) };

/**
 * 7×7 kígyó: a sorok váltakozva jobbra/balra nyitottak, a sorvégeken le. Minden mező
 * egy úton van: a (s,o) mező sorszáma s*7 + (páros sornál o, páratlannál 6-o), két mező
 * távolsága a sorszámok különbsége.
 */
function kigyo(kijarat: [number, number], start: [number, number] = [0, 0]): LabirintusPalya {
  const n = 7;
  const nyitva = new Array<number>(n * n).fill(0);
  const nyit = (s: number, o: number, b: number) => {
    nyitva[s * n + o]! |= b;
  };
  for (let s = 0; s < n; s++) {
    for (let o = 0; o < n - 1; o++) {
      nyit(s, o, BIT.jobb);
      nyit(s, o + 1, BIT.bal);
    }
    if (s < n - 1) {
      const o = s % 2 === 0 ? n - 1 : 0;
      nyit(s, o, BIT.le);
      nyit(s + 1, o, BIT.fel);
    }
  }
  return { meret: n, nyitva, start, kijarat };
}

describe('labirintus szabályai', () => {
  const p = kigyo([2, 6]);
  it('falon és a rácson kívülre nem lép', () => {
    expect(lep(p, [0, 0], 'fel')).toBeNull();
    expect(lep(p, [0, 0], 'bal')).toBeNull();
    expect(lep(p, [0, 0], 'le')).toBeNull(); // fal a (0,0) és (1,0) között
    expect(lep(p, [0, 0], 'jobb')).toEqual([0, 1]);
    expect(lep(p, [0, 6], 'le')).toEqual([1, 6]);
    expect(lep(p, [6, 3], 'le')).toBeNull();
  });
  it('megoldva, ha a figura a kijáraton áll', () => {
    expect(celban(p, [2, 6])).toBe(true);
    expect(celban(p, [2, 5])).toBe(false);
  });
});

describe('labirintus megoldója (ismert bemenetek)', () => {
  it('a legrövidebb út pontos hossza és lépései', () => {
    // (2,6) sorszáma 2*7 + 6 = 20.
    const p = kigyo([2, 6]);
    const ut = megold(p)!;
    expect(ut).toHaveLength(20);
    expect(ut.slice(0, 7)).toEqual(['jobb', 'jobb', 'jobb', 'jobb', 'jobb', 'jobb', 'le']);
    expect(visszajatszik(p, ut)).toBe(true);
    const e = ellenoriz(p);
    expect(e.megoldhato).toBe(true);
    expect(e.korlatonBelul).toBe(true);
    expect(e.meroszamok.lepesek).toBe(20);
  });
  it('határértékek: 10 és 25 lépés még jó, 9 és 26 nem (peremes kijárattal)', () => {
    const eset = (kij: [number, number], start: [number, number]) => ellenoriz(kigyo(kij, start));
    expect(eset([1, 0], [0, 3]).meroszamok.lepesek).toBe(10);
    expect(eset([1, 0], [0, 3]).korlatonBelul).toBe(true);
    expect(eset([4, 0], [0, 3]).meroszamok.lepesek).toBe(25);
    expect(eset([4, 0], [0, 3]).korlatonBelul).toBe(true);
    expect(eset([1, 0], [0, 4]).meroszamok.lepesek).toBe(9);
    expect(eset([1, 0], [0, 4]).korlatonBelul).toBe(false);
    expect(eset([4, 0], [0, 2]).meroszamok.lepesek).toBe(26);
    expect(eset([4, 0], [0, 2]).korlatonBelul).toBe(false);
    // Nem peremes kijárat 17 lépésre: korláton kívül.
    expect(eset([2, 3], [0, 0]).meroszamok.lepesek).toBe(17);
    expect(eset([2, 3], [0, 0]).korlatonBelul).toBe(false);
  });
  it('a kijáratra nem vezető vagy hibás falú pálya nem megoldható', () => {
    const p = kigyo([2, 6]);
    const zart = { ...p, nyitva: [...p.nyitva] };
    zart.nyitva[0 * 7 + 6]! &= ~BIT.le; // egyoldalú fal → hibás szerkezet
    expect(ellenoriz(zart).megoldhato).toBe(false);
    const kifele = { ...p, nyitva: [...p.nyitva] };
    kifele.nyitva[0]! |= BIT.fel; // a külső falon kifelé nyitott
    expect(ellenoriz(kifele).korlatonBelul).toBe(false);
    expect(ellenoriz({ ...p, meret: 6 }).korlatonBelul).toBe(false);
  });
  it('a starton álló kijárat kezdetben megoldott', () => {
    expect(ellenoriz(kigyo([0, 0])).kezdetbenMegoldott).toBe(true);
  });
  it('a visszajátszás elutasítja a hibás vagy rossz lépéssort', () => {
    const p = kigyo([2, 6]);
    expect(visszajatszik(p, [])).toBe(false);
    expect(visszajatszik(p, 'x')).toBe(false);
    expect(visszajatszik(p, ['le'])).toBe(false);
    expect(visszajatszik(p, ['jobb', 'atlos'])).toBe(false);
    expect(visszajatszik(p, ['jobb', 'bal'])).toBe(false);
  });
});

describe('labirintus generátor – 200 pályás tulajdonságteszt (B13)', () => {
  it('minden ellenőrzötten generált pálya négyzetes 7–9, tökéletes, a kijárat peremen, út 10–25', () => {
    const meretek = new Set<number>();
    for (let mag = 0; mag < 200; mag++) {
      const e = ellenorzottGeneralas(forras, new Vel(mag), { figyelmeztet: () => {} });
      const p = e.palya;
      expect(elfogadhato(forras, p, ellenoriz(p))).toBe(true);
      expect([7, 8, 9]).toContain(p.meret);
      meretek.add(p.meret);
      expect(p.nyitva).toHaveLength(p.meret * p.meret);
      expect(peremen(p.meret, p.kijarat)).toBe(true);
      const ut = megold(p)!;
      expect(ut.length).toBeGreaterThanOrEqual(10);
      expect(ut.length).toBeLessThanOrEqual(25);
      // Tökéletes labirintus: n²−1 átjáró (fa).
      let atjarok = 0;
      for (let s = 0; s < p.meret; s++)
        for (let o = 0; o < p.meret; o++) for (const ir of IRANYOK) if (lep(p, [s, o], ir)) atjarok++;
      expect(atjarok / 2).toBe(p.meret * p.meret - 1);
    }
    expect(meretek).toEqual(new Set([7, 8, 9]));
  });

  it('az elfogadási arány 5 % fölött', () => {
    const magok = Array.from({ length: 200 }, (_, i) => i);
    expect(elfogadasiArany(forras, magok).arany).toBeGreaterThan(0.05);
  });
});

describe('TC-GEN-12 (labirintus): a megoldó csak a szabályokat importálja', () => {
  it('a megoldo.ts nem importálja a generátort vagy a nézetet', () => {
    const forrasKod = readFileSync(resolve(import.meta.dirname, '../../src/puzzles/labirintus/megoldo.ts'), 'utf8');
    const importok = [...forrasKod.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    for (const i of importok) {
      const tiszta = i === './szabalyok' || /^import type/m.test(forrasKod.split('\n').find((s) => s.includes(`'${i}'`)) ?? '');
      expect(tiszta, `megengedetlen import: ${i}`).toBe(true);
    }
  });
});

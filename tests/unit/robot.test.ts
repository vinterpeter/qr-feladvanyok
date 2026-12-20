import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { elfogadhato, ellenorzottGeneralas } from '../../src/core/general';
import { Vel } from '../../src/core/vel';
import { general } from '../../src/puzzles/robot/generator';
import { ellenoriz, megold, visszajatszik } from '../../src/puzzles/robot/megoldo';
import { futtat, hozzaad, torol, urit, type Irany, type RobotPalya } from '../../src/puzzles/robot/szabalyok';
import { robot } from '../../src/puzzles/robot/index';
import { utasitasMegfelel } from '../../src/core/keret';

const forras = { id: 'robot', general, ellenoriz, visszajatszik, ujjlenyomat: (p: RobotPalya) => JSON.stringify(p) };

// S . . . .
// # # . . .
// . . . # .
// . . . . C
// . . . . .
const ismert: RobotPalya = {
  start: { x: 0, y: 0 },
  cel: { x: 4, y: 3 },
  akadalyok: [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 3, y: 2 }],
};

describe('robot szabályai', () => {
  it('célba érve megáll (a további parancs nem fut)', () => {
    const f = futtat(ismert, ['jobb', 'jobb', 'jobb', 'jobb', 'le', 'le', 'le', 'bal']);
    expect(f.eredmeny).toBe('cel');
    expect(f.lepesek).toHaveLength(7);
    expect(f.vege).toEqual({ x: 4, y: 3 });
  });

  it('akadály felé: a lépés elmarad, a futás véget ér, vissza a startra', () => {
    const f = futtat(ismert, ['jobb', 'le', 'le', 'jobb']);
    expect(f.eredmeny).toBe('utkozes');
    expect(f.lepesek.at(-1)).toEqual({ i: 1, irany: 'le', hova: { x: 1, y: 0 }, utkozes: true });
    expect(f.lepesek).toHaveLength(2);
    expect(f.vege).toEqual(ismert.start);
  });

  it('a rács széle felé: ütközés', () => {
    expect(futtat(ismert, ['fel']).eredmeny).toBe('utkozes');
    expect(futtat(ismert, ['bal', 'jobb']).lepesek).toHaveLength(1);
  });

  it('elfogyott parancsok: vissza a startra; üres program nem indul', () => {
    const f = futtat(ismert, ['jobb', 'jobb']);
    expect(f.eredmeny).toBe('elfogyott');
    expect(f.vege).toEqual(ismert.start);
    expect(futtat(ismert, []).eredmeny).toBe('ures');
    expect(futtat(ismert, Array<Irany>(13).fill('jobb')).eredmeny).toBe('ures');
  });

  it('szerkesztés: legfeljebb 12 parancs, utolsó törlése, ürítés', () => {
    let p: Irany[] = [];
    for (let i = 0; i < 15; i++) p = hozzaad(p, 'fel');
    expect(p).toHaveLength(12);
    expect(torol(['fel', 'le'])).toEqual(['fel']);
    expect(torol([])).toEqual([]);
    expect(urit()).toEqual([]);
  });
});

describe('robot megoldója', () => {
  it('BFS: a legrövidebb parancssor, visszajátszva célba ér', () => {
    const m = megold(ismert)!;
    expect(m).toHaveLength(7);
    expect(visszajatszik(ismert, m)).toBe(true);
    const e = ellenoriz(ismert);
    expect(e.megoldhato && e.korlatonBelul && !e.kezdetbenMegoldott).toBe(true);
    expect(elfogadhato(forras, ismert, e)).toBe(true);
  });

  it('egyenes legrövidebb út, túl rövid út, elzárt cél: elvet', () => {
    const egyenes: RobotPalya = { start: { x: 0, y: 4 }, cel: { x: 4, y: 4 }, akadalyok: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }] };
    expect(ellenoriz(egyenes).korlatonBelul).toBe(false);
    const rovid: RobotPalya = { ...ismert, cel: { x: 2, y: 1 } };
    expect(ellenoriz(rovid).korlatonBelul).toBe(false);
    const zart: RobotPalya = { start: { x: 0, y: 0 }, cel: { x: 4, y: 4 }, akadalyok: [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 3, y: 3 }] };
    expect(ellenoriz(zart).megoldhato).toBe(false);
  });

  it('a visszajátszás elutasítja a hibás vagy rossz parancssort', () => {
    expect(visszajatszik(ismert, [])).toBe(false);
    expect(visszajatszik(ismert, 'x')).toBe(false);
    expect(visszajatszik(ismert, ['jobb', 'atlo'])).toBe(false);
    expect(visszajatszik(ismert, ['le'])).toBe(false);
  });

  it('az utasítás megfelel (≤ 2 mondat, ≤ 12 szó)', () => {
    expect(utasitasMegfelel(robot.utasitas)).toBe(true);
  });
});

describe('robot generátor – 200 pályás tulajdonságteszt (KH6, KH7)', () => {
  it('minden ellenőrzötten generált pálya elfogadott és korláton belüli', () => {
    const iranySzamok = new Set<number>();
    for (let mag = 0; mag < 200; mag++) {
      const e = ellenorzottGeneralas(forras, new Vel(mag), { figyelmeztet: () => {} });
      const p = e.palya;
      expect(elfogadhato(forras, p, ellenoriz(p))).toBe(true);
      const m = e.ellenorzes.megoldas as Irany[];
      expect(visszajatszik(p, m)).toBe(true);
      expect(m.length).toBeGreaterThanOrEqual(4);
      expect(m.length).toBeLessThanOrEqual(9);
      expect(new Set(m).size).toBeGreaterThanOrEqual(2);
      iranySzamok.add(new Set(m).size);
      expect(p.akadalyok.length).toBeGreaterThanOrEqual(3);
      expect(p.akadalyok.length).toBeLessThanOrEqual(6);
      const mezok = [p.start, p.cel, ...p.akadalyok].map((a) => `${a.x},${a.y}`);
      expect(new Set(mezok).size).toBe(mezok.length);
      for (const a of [p.start, p.cel, ...p.akadalyok]) {
        expect(a.x >= 0 && a.x < 5 && a.y >= 0 && a.y < 5).toBe(true);
      }
    }
    expect(iranySzamok.size).toBeGreaterThanOrEqual(2);
  });
});

describe('TC-GEN-12 (robot): a megoldó csak a szabályokat importálja', () => {
  it('a megoldo.ts nem importálja a generátort vagy a nézetet', () => {
    const kod = readFileSync(resolve(import.meta.dirname, '../../src/puzzles/robot/megoldo.ts'), 'utf8');
    const importok = [...kod.matchAll(/^import[\s\S]*?from ['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    for (const i of importok) expect(['./szabalyok', '../../core/general']).toContain(i);
  });
});

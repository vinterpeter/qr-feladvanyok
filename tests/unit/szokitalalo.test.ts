import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { elfogadasiArany, elfogadhato, ellenorzottGeneralas } from '../../src/core/general';
import { Vel } from '../../src/core/vel';
import { general } from '../../src/puzzles/szokitalalo/generator';
import { ellenoriz, megold, visszajatszik } from '../../src/puzzles/szokitalalo/megoldo';
import {
  ALKOTOK,
  CSALADOK,
  ervenyesBetu,
  felbont,
  kezdoAllapot,
  koppint,
  megoldott,
  type SzokitalaloPalya,
} from '../../src/puzzles/szokitalalo/szabalyok';
import { SZOLISTA } from '../../src/szavak/szolista';

const GYOKER = resolve(import.meta.dirname, '../..');
const forras = { id: 'szokitalalo', general, ellenoriz, visszajatszik, ujjlenyomat: (p: SzokitalaloPalya) => p.id };

const palya = (szo: string, gombok: string[]): SzokitalaloPalya => ({
  id: szo.toLowerCase(),
  szo,
  betuk: felbont(szo)!,
  kep: '1f34e',
  gombok,
});

describe('TC-SZOL: szólista', () => {
  it('TC-SZOL-01: legalább 60 szó; felbontás = szó; 3–6 érvényes magyar betű', () => {
    expect(SZOLISTA.length).toBeGreaterThanOrEqual(60);
    for (const s of SZOLISTA) {
      expect(s.betuk.join(''), s.id).toBe(s.szo);
      expect(felbont(s.szo), s.id).toEqual([...s.betuk]);
      expect(s.betuk.length, s.id).toBeGreaterThanOrEqual(3);
      expect(s.betuk.length, s.id).toBeLessThanOrEqual(6);
      expect(s.betuk.every(ervenyesBetu), s.id).toBe(true);
      expect(s.id).toMatch(/^[a-z]+$/);
    }
    expect(new Set(SZOLISTA.map((s) => s.id)).size).toBe(SZOLISTA.length);
    expect(new Set(SZOLISTA.map((s) => s.szo)).size).toBe(SZOLISTA.length);
  });

  it('TC-SZOL-02: nincs hosszú kettős mássalhangzó és egymás melletti azonos betű', () => {
    const tiltott = /GGY|SSZ|CCS|NNY|TTY|LLY|ZZS|DDZ/;
    for (const s of SZOLISTA) {
      expect(tiltott.test(s.szo), s.szo).toBe(false);
      for (let i = 1; i < s.betuk.length; i++) expect(s.betuk[i], s.szo).not.toBe(s.betuk[i - 1]);
    }
    expect(tiltott.test('MEGGY')).toBe(true);
    expect(tiltott.test('HOSSZÚ')).toBe(true);
    expect(tiltott.test('NYUSZI')).toBe(false);
  });

  it('TC-SZOL-03: minden kép létező Twemoji SVG, külső href nélkül, nem ismétlődik; nincs emoji kódpont', () => {
    expect(new Set(SZOLISTA.map((s) => s.kep)).size).toBe(SZOLISTA.length);
    const kepekTs = readFileSync(resolve(GYOKER, 'src/szavak/kepek.ts'), 'utf8');
    for (const s of SZOLISTA) {
      const f = resolve(GYOKER, 'node_modules/@twemoji/svg', `${s.kep}.svg`);
      expect(existsSync(f), s.kep).toBe(true);
      const svg = readFileSync(f, 'utf8');
      expect(svg).toMatch(/^<svg[\s>]/);
      expect(svg).not.toMatch(/href\s*=\s*["']?\s*(?:https?:)?\/\//i);
      expect(kepekTs).toContain(`'@twemoji/svg/${s.kep}.svg?raw'`);
    }
    const lista = readFileSync(resolve(GYOKER, 'src/szavak/szolista.ts'), 'utf8');
    expect(lista).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe('szókitaláló szabályai', () => {
  it('TC-SZO-04/05: felbontás – kettős és hármas betű egy elem', () => {
    expect(felbont('CSIGA')).toEqual(['CS', 'I', 'G', 'A']);
    expect(felbont('DZSUNGEL')).toEqual(['DZS', 'U', 'N', 'G', 'E', 'L']);
    expect(felbont('KESZTYŰ')).toEqual(['K', 'E', 'SZ', 'TY', 'Ű']);
    expect(felbont('AB1')).toBeNull();
  });

  it('TC-SZO-01/02/03: ismétlődő betű egy koppintással, zavaró áthúzott, részben kitöltve nem megoldott', () => {
    const p = palya('ALMA', ['A', 'L', 'M', 'B', 'D', 'F', 'H', 'K', 'P', 'R']);
    let a = koppint(p, kezdoAllapot(p), 'A');
    expect(a.kitoltve).toEqual([true, false, false, true]);
    a = koppint(p, a, 'B');
    a = koppint(p, a, 'B');
    expect(a.athuzott).toEqual(['B']);
    expect(a.kitoltve).toEqual([true, false, false, true]);
    a = koppint(p, a, 'L');
    expect(megoldott(a)).toBe(false);
    a = koppint(p, a, 'M');
    expect(megoldott(a)).toBe(true);
  });

  it('a megoldó a jó betűket adja első előfordulás szerint; a visszajátszás ellenőriz', () => {
    const p = palya('ALMA', ['A', 'L', 'M', 'B', 'D', 'F', 'H', 'K', 'P', 'R']);
    expect(megold(p)).toEqual(['A', 'L', 'M']);
    expect(visszajatszik(p, ['A', 'L', 'M'])).toBe(true);
    expect(visszajatszik(p, ['A', 'L'])).toBe(false);
    expect(visszajatszik(p, ['A', 'L', 'Q'])).toBe(false);
    expect(visszajatszik(p, 'x')).toBe(false);
    const e = ellenoriz(p);
    expect(e.megoldhato && e.korlatonBelul && !e.kezdetbenMegoldott).toBe(true);
  });

  it('korláton kívül: ékezetes testvér vagy alkotó zavaróként, hiányzó jó betű, kevés gomb', () => {
    expect(ellenoriz(palya('ALMA', ['A', 'L', 'M', 'Á', 'D', 'F', 'H', 'K', 'P', 'R'])).korlatonBelul).toBe(false);
    expect(ellenoriz(palya('CSIGA', ['CS', 'I', 'G', 'A', 'C', 'F', 'H', 'K', 'P', 'R'])).korlatonBelul).toBe(false);
    expect(ellenoriz(palya('ALMA', ['A', 'L', 'B', 'D', 'F', 'H', 'K', 'P', 'R', 'T'])).megoldhato).toBe(false);
    expect(ellenoriz(palya('ALMA', ['A', 'L', 'M', 'B'])).korlatonBelul).toBe(false);
    expect(ellenoriz({ ...palya('ALMA', ['A', 'L', 'M', 'B', 'D', 'F', 'H', 'K', 'P', 'R']), betuk: ['AL', 'MA'] }).megoldhato).toBe(false);
  });
});

describe('szókitaláló generátor – tulajdonságteszt (TC-SZO-06, -07, -10)', () => {
  it('1000 ellenőrzött pálya: 10–12 egyedi nagybetűs gomb, minden jó betű egyszer, nincs kizárt zavaró', () => {
    const szavak = new Set<string>();
    for (let mag = 0; mag < 1000; mag++) {
      const e = ellenorzottGeneralas(forras, new Vel(mag), { figyelmeztet: () => {} });
      const p = e.palya;
      szavak.add(p.id);
      expect(elfogadhato(forras, p, ellenoriz(p))).toBe(true);
      expect(p.gombok.length).toBeGreaterThanOrEqual(10);
      expect(p.gombok.length).toBeLessThanOrEqual(12);
      expect(new Set(p.gombok).size).toBe(p.gombok.length);
      for (const g of p.gombok) expect(g).toBe(g.toLocaleUpperCase('hu'));
      for (const b of new Set(p.betuk)) expect(p.gombok.filter((g) => g === b)).toHaveLength(1);
      const zavarok = p.gombok.filter((g) => !p.betuk.includes(g));
      for (const b of p.betuk) {
        for (const cs of CSALADOK) if (cs.includes(b)) for (const t of cs) expect(zavarok).not.toContain(t);
        for (const a of ALKOTOK[b] ?? []) expect(zavarok).not.toContain(a);
      }
      expect(visszajatszik(p, e.ellenorzes.megoldas)).toBe(true);
    }
    expect(szavak.size).toBeGreaterThan(60);
  });

  it('az utolsó 10 szó nem ismétlődik; az elfogadási arány 5 % fölött', () => {
    const tiltott: string[] = [];
    const v = new Vel(42);
    for (let i = 0; i < 200; i++) {
      const e = ellenorzottGeneralas(forras, v, { tiltott, figyelmeztet: () => {} });
      expect(tiltott).not.toContain(e.ujjlenyomat);
      tiltott.push(e.ujjlenyomat);
      if (tiltott.length > 10) tiltott.shift();
    }
    expect(elfogadasiArany(forras, Array.from({ length: 200 }, (_, i) => i)).arany).toBeGreaterThan(0.05);
  });
});

describe('TC-GEN-12 (szókitaláló): a megoldó csak a szabályokat importálja', () => {
  it('a megoldo.ts nem importálja a generátort vagy a nézetet', () => {
    const forrasKod = readFileSync(resolve(GYOKER, 'src/puzzles/szokitalalo/megoldo.ts'), 'utf8');
    const importok = [...forrasKod.matchAll(/^import(?: type)?[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    for (const i of importok) expect(['./szabalyok', '../../core/general']).toContain(i);
  });
});

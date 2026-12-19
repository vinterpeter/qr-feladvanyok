import { describe, expect, it } from 'vitest';
import { Vel, ujMag } from '../../src/core/vel';

describe('vel – mulberry32, magolható véletlen (D5)', () => {
  it('azonos magból azonos sorozat, eltérőből eltérő', () => {
    const a = new Vel(12345);
    const b = new Vel(12345);
    const c = new Vel(12346);
    const sa = Array.from({ length: 20 }, () => a.kovetkezo());
    const sb = Array.from({ length: 20 }, () => b.kovetkezo());
    const sc = Array.from({ length: 20 }, () => c.kovetkezo());
    expect(sa).toEqual(sb);
    expect(sa).not.toEqual(sc);
  });

  it('a mag visszaolvasható, és abból a sorozat újra előáll', () => {
    const a = new Vel(4_000_000_000);
    expect(a.mag).toBe(4_000_000_000);
    const elso = [a.szam(), a.szam(), a.szam()];
    const b = new Vel(a.mag);
    expect([b.szam(), b.szam(), b.szam()]).toEqual(elso);
  });

  it('csak 32 bites előjel nélküli egész mag fogadható el', () => {
    for (const rossz of [-1, 1.5, 2 ** 32, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => new Vel(rossz)).toThrow(RangeError);
    }
    expect(() => new Vel(0)).not.toThrow();
    expect(() => new Vel(2 ** 32 - 1)).not.toThrow();
  });

  it('a szam() a [0, 1) tartományban marad', () => {
    const v = new Vel(1);
    for (let i = 0; i < 100_000; i++) {
      const x = v.szam();
      expect(x >= 0 && x < 1).toBe(true);
    }
  });

  it('egesz(min, max) zárt tartomány, mindkét végpont előfordul', () => {
    const v = new Vel(7);
    const lat = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const x = v.egesz(1, 6);
      expect(Number.isInteger(x) && x >= 1 && x <= 6).toBe(true);
      lat.add(x);
    }
    expect([...lat].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(new Vel(3).egesz(5, 5)).toBe(5);
    expect(() => v.egesz(3, 2)).toThrow(RangeError);
    expect(() => v.egesz(1.5, 3)).toThrow(RangeError);
  });

  it('valaszt() egyenletes (6 elem, 60 000 húzás, ±5 %)', () => {
    const v = new Vel(99);
    const elemek = ['a', 'b', 'c', 'd', 'e', 'f'] as const;
    const db = new Map<string, number>();
    for (let i = 0; i < 60_000; i++) {
      const x = v.valaszt(elemek);
      db.set(x, (db.get(x) ?? 0) + 1);
    }
    for (const e of elemek) {
      const n = db.get(e) ?? 0;
      expect(n).toBeGreaterThan(9500);
      expect(n).toBeLessThan(10500);
    }
  });

  it('valaszt() üres tömbre hibát dob', () => {
    expect(() => new Vel(1).valaszt([])).toThrow(RangeError);
  });

  it('egesz() nagy tartományon sem torzít (2^31 + 1 elemű tartomány, felső fél aránya)', () => {
    // Modulo-torzításnál a felső fél aránya jócskán 0,5 alatt maradna.
    const v = new Vel(2024);
    const max = 2 ** 31;
    let felso = 0;
    const n = 40_000;
    for (let i = 0; i < n; i++) if (v.egesz(0, max) > max / 2) felso++;
    expect(felso / n).toBeGreaterThan(0.48);
    expect(felso / n).toBeLessThan(0.52);
  });

  it('kever(): permutáció, a bemenetet nem módosítja, minden sorrend közel egyenletes', () => {
    const v = new Vel(5);
    const be = [1, 2, 3];
    const db = new Map<string, number>();
    for (let i = 0; i < 60_000; i++) {
      const ki = v.kever(be);
      expect([...ki].sort()).toEqual([1, 2, 3]);
      db.set(ki.join(','), (db.get(ki.join(',')) ?? 0) + 1);
    }
    expect(be).toEqual([1, 2, 3]);
    expect(db.size).toBe(6);
    for (const n of db.values()) {
      expect(n).toBeGreaterThan(9500);
      expect(n).toBeLessThan(10500);
    }
  });

  it('ujMag() a crypto.getRandomValues-ból vesz 32 bites magot', () => {
    let hivas = 0;
    const kamu = {
      getRandomValues<T extends ArrayBufferView>(t: T): T {
        hivas++;
        (t as unknown as Uint32Array)[0] = 0xdeadbeef;
        return t;
      },
    };
    expect(ujMag(kamu)).toBe(0xdeadbeef);
    expect(hivas).toBe(1);
    const valodi = ujMag();
    expect(Number.isInteger(valodi) && valodi >= 0 && valodi < 2 ** 32).toBe(true);
  });
});

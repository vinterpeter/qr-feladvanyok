import { describe, expect, it } from 'vitest';
import { FELADVANY_IDK, type FeladvanyId } from '../../src/core/feladvany';
import { NEVEK, NYILVANTARTAS, feladvany, keszTipusok, tipusSorsol } from '../../src/core/nyilvantartas';
import { Vel } from '../../src/core/vel';

describe('nyilvántartás', () => {
  it('mind a 8 cím szerepel, névvel; a bekötött feladvány azonosítója egyezik', () => {
    expect(Object.keys(NYILVANTARTAS).sort()).toEqual([...FELADVANY_IDK].sort());
    for (const id of FELADVANY_IDK) {
      expect(NEVEK[id].length).toBeGreaterThan(0);
      const f = NYILVANTARTAS[id];
      if (f) expect(f.id).toBe(id);
    }
    expect(keszTipusok().every((id) => NYILVANTARTAS[id] !== null)).toBe(true);
  });

  it('ismeretlen vagy torzított azonosító → null', () => {
    for (const x of ['Robot', 'robotx', '__proto__', 'constructor', '', null, 42]) expect(feladvany(x)).toBeNull();
  });
});

describe('meglepetés típussorsolása (M1, A6, KH20)', () => {
  it('8 típusnál 200 sorsolásból mind előfordul 10–40-szer, két egymás utáni sosem azonos', () => {
    const v = new Vel(4242);
    const db = new Map<FeladvanyId, number>();
    let utolso: FeladvanyId | null = null;
    for (let i = 0; i < 200; i++) {
      const t: FeladvanyId = tipusSorsol(v, FELADVANY_IDK, utolso)!;
      expect(t).not.toBe(utolso);
      db.set(t, (db.get(t) ?? 0) + 1);
      utolso = t;
    }
    expect(db.size).toBe(8);
    for (const n of db.values()) {
      expect(n).toBeGreaterThanOrEqual(10);
      expect(n).toBeLessThanOrEqual(40);
    }
  });

  it('ideiglenes állapot: üres lista → null, egyetlen kész típus → az', () => {
    const v = new Vel(1);
    expect(tipusSorsol(v, [], null)).toBeNull();
    expect(tipusSorsol(v, ['szamzar'], 'szamzar')).toBe('szamzar');
    expect(tipusSorsol(v, ['szamzar', 'kabel'], 'szamzar')).toBe('kabel');
  });
});

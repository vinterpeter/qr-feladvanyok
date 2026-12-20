import { describe, expect, it } from 'vitest';
import { ellenorzottGeneralas } from '../../src/core/general';
import { Vel } from '../../src/core/vel';
import { general } from '../../src/puzzles/szamzar/generator';
import { ellenoriz, visszajatszik } from '../../src/puzzles/szamzar/megoldo';

// KH6: a leglassabb pálya is 1 mp alatt kész iPad minin. A gépen mért időt
// arányosan becsüljük (az iPad mini kb. 4×-es szorzóval lassabb, terv 9.).
const IPAD_SZORZO = 4;

describe('számzár generálási ideje (lassú)', () => {
  it('1000 pályából a leglassabb is bőven 1 mp alatt kész (becsült iPad-idő)', () => {
    const forras = { id: 'szamzar', general, ellenoriz, visszajatszik, ujjlenyomat: (p: unknown) => JSON.stringify(p) };
    let max = 0;
    for (let mag = 0; mag < 1000; mag++) {
      const t0 = performance.now();
      ellenorzottGeneralas(forras, new Vel(mag), { figyelmeztet: () => {} });
      max = Math.max(max, performance.now() - t0);
    }
    expect(max * IPAD_SZORZO).toBeLessThan(1000);
  });
});

import { describe, expect, it } from 'vitest';
import { CSENDES_ZONA, qrMatrix } from '../../src/core/qr';
import { SITE_URL } from '../../src/core/build';

/** A formátum-információ 15 bitje a bal felső keresőminta mellől (ISO 18004, 7.9). */
function formatumBitek(m: boolean[][]): number {
  const poz: Array<[number, number]> = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  return poz.reduce((acc, [r, c]) => (acc << 1) | (m[r]![c] ? 1 : 0), 0);
}

describe('QR (TC-NYOM-05, terv D4)', () => {
  it('M szintű hibajavítás minden kártyacímen, 4 modulos csendes zóna', () => {
    expect(CSENDES_ZONA).toBe(4);
    for (const id of ['robot', 'szokitalalo', 'meglepetes']) {
      const m = qrMatrix(`${SITE_URL}${id}/`);
      const ecl = (formatumBitek(m) ^ 0b101010000010010) >> 13;
      expect(ecl, id).toBe(0b00); // 00 = M
      expect(m.length).toBeLessThanOrEqual(33); // legfeljebb 4-es verzió → ≥ 1,2 mm-es modul
    }
  });
});

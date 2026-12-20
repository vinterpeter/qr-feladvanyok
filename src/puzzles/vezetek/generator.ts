/**
 * Vezeték-generátor (terv 4.): 3–4 pár véletlen végponttal, a párok nem szomszédosak
 * (Manhattan-távolság > 1). A megoldhatóságot és a „≥4 mezős út” feltételt az
 * ellenőrzött generálás szűri a megoldóval.
 */
import type { Vel } from '../../core/vel';
import { MAX_PAR, MERET, MEZOK, MIN_PAR, manhattan, type Par, type VezetekPalya } from './szabalyok';

export function general(v: Vel): VezetekPalya {
  const db = v.egesz(MIN_PAR, MAX_PAR);
  const parok: Par[] = [];
  for (;;) {
    const mezok = v.kever(Array.from({ length: MEZOK }, (_, i) => i));
    parok.length = 0;
    // A kevert sorból páronként: az első szabad mezőhöz az első nem szomszédos társ.
    const szabad = [...mezok];
    while (parok.length < db && szabad.length >= 2) {
      const a = szabad.shift()!;
      const j = szabad.findIndex((b) => manhattan(a, b) > 1);
      if (j < 0) break;
      const [b] = szabad.splice(j, 1);
      parok.push([a, b!]);
    }
    if (parok.length === db) return { meret: MERET, parok };
  }
}

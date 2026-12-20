/**
 * Robot-generátor (terv 4.): véletlen start és cél, 3–6 akadály a maradék mezőkön.
 * A szűrést (legrövidebb út 4–9, legalább két irány) az ellenőrzött generálás végzi
 * a megoldóval.
 */
import type { Vel } from '../../core/vel';
import { MAX_AKADALY, MERET, MIN_AKADALY, type Mezo, type RobotPalya } from './szabalyok';

export function general(v: Vel): RobotPalya {
  const mezok: Mezo[] = [];
  for (let y = 0; y < MERET; y++) for (let x = 0; x < MERET; x++) mezok.push({ x, y });
  const kevert = v.kever(mezok);
  const db = v.egesz(MIN_AKADALY, MAX_AKADALY);
  return { start: kevert[0]!, cel: kevert[1]!, akadalyok: kevert.slice(2, 2 + db) };
}

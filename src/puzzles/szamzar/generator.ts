/**
 * Számzár-generátor (terv 4.): véletlen 3 jegyű kód 1–9-ből; tárcsánként tárgy-
 * vagy összeadásnyom, különböző tárgyakkal; a kezdőállás véletlen. A szűrést
 * (pl. kezdőállás = kódjegy) az ellenőrzött generálás végzi a megoldóval.
 */
import type { Vel } from '../../core/vel';
import { MAX_JEGY, MIN_JEGY, TARCSAK, TARGYAK, type Allas, type Nyom, type SzamzarPalya } from './szabalyok';

/** Ekkora eséllyel lesz egy nyom összeadás (ha a jegy legalább 2). */
const OSSZEG_ESELY = 0.35;

export function general(v: Vel): SzamzarPalya {
  const kod = Array.from({ length: TARCSAK }, () => v.egesz(MIN_JEGY, MAX_JEGY)) as Allas;
  const targyak = v.kever(TARGYAK);
  const nyomok = kod.map((k, i): Nyom => {
    if (k >= 2 && v.szam() < OSSZEG_ESELY) {
      const a = v.egesz(1, k - 1);
      return { tipus: 'osszeg', a, b: k - a };
    }
    return { tipus: 'targy', targy: targyak[i]!, db: k };
  }) as [Nyom, Nyom, Nyom];
  const kezdo = Array.from({ length: TARCSAK }, () => v.egesz(MIN_JEGY, MAX_JEGY)) as Allas;
  return { kod, nyomok, kezdo };
}

/**
 * Nyilvántartás: feladványcím → modul (terv 3.). **Statikus** importok, hogy egy
 * kirakás után nyitva maradt lap ne kérjen törölt chunkot.
 *
 * Ideiglenes állapot (U1b): a nyolc feladvány az U2–U5-ben készül. Amíg egy
 * bejegyzés `null`, a saját címén „Ez a feladvány még készül” lap jelenik meg
 * (betölt, nem hibázik), és a meglepetés csak a kész típusokból sorsol.
 * Egy feladvány bekötése: import a `src/puzzles/<id>/`-ből, és a `null` helyére.
 */
import { FELADVANY_IDK, type Feladvany, type FeladvanyId } from './feladvany';
import { feladvanyId } from './tarolo';
import type { Vel } from './vel';
import { szamzar } from '../puzzles/szamzar/index';
import { robot } from '../puzzles/robot/index';
import { aramkor } from '../puzzles/aramkor/index';
import { vezetek } from '../puzzles/vezetek/index';
import { labirintus } from '../puzzles/labirintus/index';
import { kabel } from '../puzzles/kabel/index';
import { fenysugar } from '../puzzles/fenysugar/index';
import { szokitalalo } from '../puzzles/szokitalalo/index';

export const NEVEK: Readonly<Record<FeladvanyId, string>> = {
  robot: 'Robotprogramozás',
  aramkor: 'Áramkör',
  vezetek: 'Vezetékösszekötés',
  labirintus: 'Labirintus',
  kabel: 'Kábelkövetés',
  fenysugar: 'Fénysugár',
  szamzar: 'Számzár',
  szokitalalo: 'Szókitalálás',
};

export const NYILVANTARTAS: Readonly<Record<FeladvanyId, Feladvany<unknown> | null>> = {
  robot,
  aramkor,
  vezetek,
  labirintus,
  kabel,
  fenysugar,
  szamzar,
  szokitalalo,
};

export function feladvany(id: unknown): Feladvany<unknown> | null {
  return feladvanyId(id) ? NYILVANTARTAS[id] : null;
}

export const keszTipusok = (): FeladvanyId[] => FELADVANY_IDK.filter((id) => NYILVANTARTAS[id] !== null);

/**
 * Meglepetés típussorsolása (M1, A6): egyenletesen a kész típusokból, az utolsó
 * kizárásával; ha csak az utolsó kész, azt adja. Üres listánál null.
 */
export function tipusSorsol(v: Vel, kesz: readonly FeladvanyId[], utolso: FeladvanyId | null): FeladvanyId | null {
  if (kesz.length === 0) return null;
  const jeloltek = kesz.length > 1 ? kesz.filter((id) => id !== utolso) : [...kesz];
  return jeloltek[v.egesz(0, jeloltek.length - 1)] ?? null;
}

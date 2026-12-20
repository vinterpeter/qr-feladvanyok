/**
 * Szókitaláló-generátor (terv 4.): szó a listából (az utolsó 10-et a keret az
 * ujjlenyomattal zárja ki), 10–12 gomb: a szó különböző betűi + zavaró betűk,
 * a kizárt betűk (ékezet-család, több jegyű betű alkotói) nélkül.
 */
import type { Vel } from '../../core/vel';
import { SZOLISTA } from '../../szavak/szolista';
import { ALKOTOK, MAX_GOMB, MIN_GOMB, kizartBetuk, kulonbozoBetuk, type SzokitalaloPalya } from './szabalyok';

/** Zavaró betűk jelöltjei: a ritka Q, W, X, Y és a DZ, DZS nélkül. */
const ZAVARO_JELOLTEK = [
  'A', 'Á', 'B', 'C', 'CS', 'D', 'E', 'É', 'F', 'G', 'GY', 'H', 'I', 'Í', 'J', 'K', 'L', 'LY', 'M', 'N', 'NY',
  'O', 'Ó', 'Ö', 'Ő', 'P', 'R', 'S', 'SZ', 'T', 'TY', 'U', 'Ú', 'Ü', 'Ű', 'V', 'Z', 'ZS',
];

export function general(v: Vel): SzokitalaloPalya {
  const szo = v.valaszt(SZOLISTA);
  const betuk = [...szo.betuk];
  const jok = kulonbozoBetuk(betuk);
  const kizart = kizartBetuk(betuk);
  // Szigorítás: több jegyű zavaró betű sem lehet, ha valamelyik alkotója a szóban van (pl. S mellett nincs SZ).
  const jeloltek = ZAVARO_JELOLTEK.filter(
    (b) => !kizart.has(b) && !(ALKOTOK[b] ?? []).some((a) => betuk.includes(a)),
  );
  const db = v.egesz(MIN_GOMB, MAX_GOMB);
  const zavarok = v.kever(jeloltek).slice(0, db - jok.length);
  return { id: szo.id, szo: szo.szo, betuk, kep: szo.kep, gombok: v.kever([...jok, ...zavarok]) };
}

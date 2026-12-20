/**
 * A robot független megoldója (KH5): csak a szabályokat használja. Szélességi
 * kereséssel (BFS) a legrövidebb parancssort adja a starttól a célig.
 */
import type { Ellenorzes } from '../../core/general';
import {
  IRANYOK,
  MAX_AKADALY,
  MAX_PROGRAM,
  MAX_UT,
  MERET,
  MIN_AKADALY,
  MIN_UT,
  akadaly,
  azonos,
  ervenyesIrany,
  futtat,
  lep,
  racsonBelul,
  type Irany,
  type RobotPalya,
} from './szabalyok';

const kulcs = (x: number, y: number) => y * MERET + x;

/** Legrövidebb parancssor a starttól a célig, vagy null, ha nem elérhető. */
export function megold(p: RobotPalya): Irany[] | null {
  if (azonos(p.start, p.cel)) return [];
  const elozo = new Map<number, { honnan: number; irany: Irany }>();
  const latott = new Set<number>([kulcs(p.start.x, p.start.y)]);
  const sor = [p.start];
  while (sor.length > 0) {
    const m = sor.shift()!;
    for (const irany of IRANYOK) {
      const uj = lep(p, m, irany);
      if (!uj) continue;
      const k = kulcs(uj.x, uj.y);
      if (latott.has(k)) continue;
      latott.add(k);
      elozo.set(k, { honnan: kulcs(m.x, m.y), irany });
      if (azonos(uj, p.cel)) {
        const ut: Irany[] = [];
        let c = k;
        const startK = kulcs(p.start.x, p.start.y);
        while (c !== startK) {
          const e = elozo.get(c)!;
          ut.push(e.irany);
          c = e.honnan;
        }
        return ut.reverse();
      }
      sor.push(uj);
    }
  }
  return null;
}

export function ellenoriz(p: RobotPalya): Ellenorzes {
  const m = megold(p);
  const kulonbozo = p.akadalyok.every((a, i) => p.akadalyok.findIndex((b) => azonos(a, b)) === i);
  const iranyok = new Set(m ?? []).size;
  const korlatonBelul =
    racsonBelul(p.start) &&
    racsonBelul(p.cel) &&
    p.akadalyok.every(racsonBelul) &&
    kulonbozo &&
    p.akadalyok.length >= MIN_AKADALY &&
    p.akadalyok.length <= MAX_AKADALY &&
    !akadaly(p, p.start) &&
    !akadaly(p, p.cel) &&
    m !== null &&
    m.length >= MIN_UT &&
    m.length <= MAX_UT &&
    // Ha a BFS egyenes utat ad, akkor minden legrövidebb út egyenes (terv 4.): elvet.
    iranyok >= 2;
  return {
    megoldhato: m !== null && m.length > 0,
    korlatonBelul,
    kezdetbenMegoldott: azonos(p.start, p.cel),
    meroszamok: { lepesek: m?.length ?? -1, iranyok },
    megoldas: m ?? undefined,
  };
}

/** A parancssort a szabályok léptetőjén visszajátssza (D6); igaz, ha a robot célba ér. */
export function visszajatszik(p: RobotPalya, megoldas: unknown): boolean {
  if (!Array.isArray(megoldas) || megoldas.length === 0 || megoldas.length > MAX_PROGRAM) return false;
  if (!megoldas.every(ervenyesIrany)) return false;
  return futtat(p, megoldas).eredmeny === 'cel';
}

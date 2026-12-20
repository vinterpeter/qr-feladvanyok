/**
 * Labirintus szabályai (spec „Feladványok” táblázat, terv 4. `labirintus` sor, B13, B16):
 * négyzetes, 7×7–9×9 mezős rács falakkal; a figura egy lépésben egy vízszintes vagy
 * függőleges szomszédos mezőre megy, falon és a rácson kívülre nem. Megoldva, ha a
 * figura a kijáraton áll. Ezt a fájlt a megoldó és a nézet is használja; DOM-ot nem érint.
 */

export const MIN_MERET = 7;
export const MAX_MERET = 9;
export const MIN_UT = 10;
export const MAX_UT = 25;

export const IRANYOK = ['fel', 'jobb', 'le', 'bal'] as const;
export type Irany = (typeof IRANYOK)[number];

/** Mezőnként bitmaszk: merre nyitott (nincs fal). */
export const BIT: Record<Irany, number> = { fel: 1, jobb: 2, le: 4, bal: 8 };
export const ELMOZDULAS: Record<Irany, Pont> = { fel: [-1, 0], jobb: [0, 1], le: [1, 0], bal: [0, -1] };
export const ELLENTETES: Record<Irany, Irany> = { fel: 'le', jobb: 'bal', le: 'fel', bal: 'jobb' };

/** [sor, oszlop] */
export type Pont = [number, number];

export interface LabirintusPalya {
  meret: number;
  /** Sorfolytonos, meret×meret elem; mezőnként a nyitott irányok bitjei. */
  nyitva: number[];
  start: Pont;
  kijarat: Pont;
}

export const racsonBelul = (n: number, [s, o]: Pont): boolean =>
  Number.isInteger(s) && Number.isInteger(o) && s >= 0 && o >= 0 && s < n && o < n;

export const peremen = (n: number, [s, o]: Pont): boolean => s === 0 || o === 0 || s === n - 1 || o === n - 1;

export const azonos = (a: Pont, b: Pont): boolean => a[0] === b[0] && a[1] === b[1];

export const index = (n: number, [s, o]: Pont): number => s * n + o;

/** Nyitott-e a mezőből az adott irány (és a szomszéd a rácson belül van-e). */
export function nyitottIrany(p: LabirintusPalya, hol: Pont, irany: Irany): boolean {
  const [ds, doo] = ELMOZDULAS[irany];
  const cel: Pont = [hol[0] + ds, hol[1] + doo];
  if (!racsonBelul(p.meret, hol) || !racsonBelul(p.meret, cel)) return false;
  return ((p.nyitva[index(p.meret, hol)] ?? 0) & BIT[irany]) !== 0;
}

/** Egy lépés: az új pozíció, vagy null, ha fal vagy a rács széle állja útját. */
export function lep(p: LabirintusPalya, hol: Pont, irany: Irany): Pont | null {
  if (!nyitottIrany(p, hol, irany)) return null;
  const [ds, doo] = ELMOZDULAS[irany];
  return [hol[0] + ds, hol[1] + doo];
}

export const celban = (p: LabirintusPalya, hol: Pont): boolean => azonos(hol, p.kijarat);

/** A kijárat melyik oldalon nyílik a peremen (a nézet itt hagy rést a külső falon). */
export function kijaratOldal(p: LabirintusPalya): Irany {
  const [s, o] = p.kijarat;
  const n = p.meret;
  if (o === n - 1) return 'jobb';
  if (s === n - 1) return 'le';
  if (o === 0) return 'bal';
  return 'fel';
}

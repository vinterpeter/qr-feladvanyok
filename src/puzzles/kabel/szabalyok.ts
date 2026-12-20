/**
 * Kábelkövetés szabályai (spec „Feladványok” táblázat, terv 4. `kabel` sor):
 * 5 tört vonalas kábel a felső dugósorból az alsó aljzatsorba, 4 köztes sorral;
 * egy dugó kiemelt. A gyerek azt az aljzatot választja, ahová a kiemelt kábel fut.
 * A geometriai korlátok állandói itt, egy helyen hangolhatók (terv 8.).
 * Ezt a fájlt a megoldó és a nézet is használja; DOM-ot nem érint.
 */

export const KABELEK = 5;
/** Pontsorok kábelenként: dugósor, 4 köztes sor, aljzatsor. */
export const SOROK = 6;
/** Két szomszédos dugó / aljzat távolsága (egység). */
export const OSZLOP_TAV = 100;
/** Két szomszédos pontsor függőleges távolsága (egység). */
export const SOR_TAV = 80;
export const SZELESSEG = KABELEK * OSZLOP_TAV;
export const MAGASSAG = (SOROK - 1) * SOR_TAV;
/** A köztes pontok x-tartománya. */
export const MIN_X = 15;
export const MAX_X = SZELESSEG - 15;

/** Geometriai korlátok (spec Kész, ha 7; terv 4.). */
export const MIN_SZOG = 45;
export const MIN_TAV = 6;
export const MIN_METSZES_TAV = 8;
export const MIN_KERESZTEZES = 2;

export interface KabelPalya {
  /** Kábelenként a pontsorok x-koordinátái (SOROK db); a `i`. kábel az `i`. dugóból indul. */
  kabelek: number[][];
  /** A kiemelt dugó (és kábel) indexe. */
  kiemelt: number;
}

export interface Pont {
  x: number;
  y: number;
}

/** Az `i`. dugó / aljzat x-koordinátája. */
export const helyX = (i: number): number => OSZLOP_TAV / 2 + i * OSZLOP_TAV;
/** Az `r`. pontsor y-koordinátája (0 = dugósor). */
export const sorY = (r: number): number => r * SOR_TAV;

/** Melyik dugó / aljzat van pontosan ezen az x-en; -1, ha egyik sem. */
export function helyIndex(x: number): number {
  for (let i = 0; i < KABELEK; i++) if (helyX(i) === x) return i;
  return -1;
}

/** A kábel töréspontjai. */
export function pontok(xek: readonly number[]): Pont[] {
  return xek.map((x, r) => ({ x, y: sorY(r) }));
}

/** Melyik aljzatba fut a kábel (a vonal végpontjából); -1, ha egyikbe sem. */
export function vegAljzat(xek: readonly number[]): number {
  const x = xek[xek.length - 1];
  return typeof x === 'number' ? helyIndex(x) : -1;
}

/** Az aljzatba futó kábel indexe; -1, ha nincs ilyen. */
export function aljzatKabele(p: KabelPalya, aljzat: number): number {
  return p.kabelek.findIndex((k) => vegAljzat(k) === aljzat);
}

/** A választás szabálya: helyes, ha a kiemelt kábel ebbe az aljzatba fut. */
export function valaszt(p: KabelPalya, aljzat: number): boolean {
  const k = p.kabelek[p.kiemelt];
  return k !== undefined && Number.isInteger(aljzat) && aljzat >= 0 && aljzat < KABELEK && vegAljzat(k) === aljzat;
}

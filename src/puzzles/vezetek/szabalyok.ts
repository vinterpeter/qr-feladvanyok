/**
 * Vezetékösszekötés szabályai (spec „Feladványok” táblázat, terv 4. `vezetek` sor,
 * A8): 5×5 rács, 3–4 végpontpár. A vezeték mezősorozat (mezőindex = sor·5 + oszlop),
 * mindig a pár egyik végpontjáról indul, és csak vízszintesen/függőlegesen lép.
 * - Más vezetéken áthúzva a régi vezeték törlődik.
 * - Más pár végpontjára nem lehet lépni.
 * - A saját vezetékre visszalépve a vezeték odáig rövidül.
 * - Felemelt ujjnál a félkész vezeték megmarad, a végéről (bármely mezőjéről) folytatható.
 * - Végpontról indulva a pár vezetéke újraindul (A8).
 * Megoldva: minden pár összekötve (nem kell minden mezőt kitölteni).
 * Ezt a fájlt a megoldó és a nézet is használja; DOM-ot nem érint.
 */

export const MERET = 5;
export const MEZOK = MERET * MERET;
export const MIN_PAR = 3;
export const MAX_PAR = 4;
/** „Legalább egy pár útja legalább 4 mező” (B9: a végpontokkal együtt). */
export const MIN_LEGHOSSZABB_UT = 4;

export type Par = [number, number];

export interface VezetekPalya {
  meret: number;
  /** Páronként a két végpont mezőindexe. */
  parok: Par[];
}

/** Páronként a vezeték mezői (üres: nincs vezeték). */
export type Vezetekek = number[][];

export const sor = (c: number) => Math.floor(c / MERET);
export const oszlop = (c: number) => c % MERET;

export const ervenyesMezo = (c: unknown): c is number =>
  typeof c === 'number' && Number.isInteger(c) && c >= 0 && c < MEZOK;

export function manhattan(a: number, b: number): number {
  return Math.abs(sor(a) - sor(b)) + Math.abs(oszlop(a) - oszlop(b));
}

export const szomszedos = (a: number, b: number) => manhattan(a, b) === 1;

export function szomszedok(c: number): number[] {
  const r = sor(c);
  const o = oszlop(c);
  const ki: number[] = [];
  if (r > 0) ki.push(c - MERET);
  if (r < MERET - 1) ki.push(c + MERET);
  if (o > 0) ki.push(c - 1);
  if (o < MERET - 1) ki.push(c + 1);
  return ki;
}

/** Melyik pár végpontja a mező (-1, ha egyiké sem). */
export function vegpontPar(p: VezetekPalya, c: number): number {
  return p.parok.findIndex(([a, b]) => a === c || b === c);
}

export function uresVezetekek(p: VezetekPalya): Vezetekek {
  return p.parok.map(() => []);
}

/** Össze van-e kötve az i. pár: a vezeték az egyik végpontból a másikba megy, szomszédos lépésekkel. */
export function osszekotve(p: VezetekPalya, v: Vezetekek, i: number): boolean {
  const ut = v[i];
  const par = p.parok[i];
  if (!ut || !par || ut.length < 2) return false;
  const eleje = ut[0]!;
  const vege = ut[ut.length - 1]!;
  if (!((eleje === par[0] && vege === par[1]) || (eleje === par[1] && vege === par[0]))) return false;
  for (let j = 1; j < ut.length; j++) if (!szomszedos(ut[j - 1]!, ut[j]!)) return false;
  return true;
}

export function megoldott(p: VezetekPalya, v: Vezetekek): boolean {
  return p.parok.every((_, i) => osszekotve(p, v, i));
}

/**
 * Húzás kezdete a mezőn. Végponton: a pár vezetéke onnan újraindul (A8).
 * Vezeték mezőjén: a vezeték odáig rövidül, és onnan folytatható.
 * Üres mezőn nincs húzás (null).
 */
export function kezd(p: VezetekPalya, v: Vezetekek, c: number): { v: Vezetekek; par: number } | null {
  if (!ervenyesMezo(c)) return null;
  const vp = vegpontPar(p, c);
  if (vp >= 0) {
    const uj = v.map((u) => [...u]);
    uj[vp] = [c];
    return { v: uj, par: vp };
  }
  const i = v.findIndex((u) => u.includes(c));
  if (i < 0) return null;
  const uj = v.map((u) => [...u]);
  uj[i] = uj[i]!.slice(0, uj[i]!.indexOf(c) + 1);
  return { v: uj, par: i };
}

/**
 * Az i. pár vezetékének következő lépése a `c` mezőre. Ha a lépés nem szabályos
 * (nem szomszédos, idegen végpont, már kész vezeték folytatása), ugyanazt a
 * tömböt adja vissza (azonosság szerint összehasonlítható).
 */
export function lep(p: VezetekPalya, v: Vezetekek, i: number, c: number): Vezetekek {
  const ut = v[i];
  const par = p.parok[i];
  if (!ut || !par || ut.length === 0 || !ervenyesMezo(c)) return v;
  // Visszahúzás a saját vezetékre: odáig rövidül.
  const hol = ut.indexOf(c);
  if (hol >= 0) {
    if (hol === ut.length - 1) return v;
    const uj = v.map((u) => [...u]);
    uj[i] = ut.slice(0, hol + 1);
    return uj;
  }
  const utolso = ut[ut.length - 1]!;
  if (!szomszedos(utolso, c)) return v;
  // A kész vezeték nem nyúlik tovább.
  if (ut.length >= 2 && (utolso === par[0] || utolso === par[1])) return v;
  const vp = vegpontPar(p, c);
  if (vp >= 0 && vp !== i) return v; // idegen végponton nem megy át
  const uj = v.map((u) => [...u]);
  // Más vezetéken áthúzva a régi vezeték törlődik.
  const masik = uj.findIndex((u, j) => j !== i && u.includes(c));
  if (masik >= 0) uj[masik] = [];
  uj[i] = [...ut, c];
  return uj;
}

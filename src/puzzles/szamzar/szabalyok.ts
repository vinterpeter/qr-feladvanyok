/**
 * Számzár szabályai (spec „Feladványok” táblázat, terv 4. `szamzar` sor):
 * 3 tárcsa, számjegyek 1–9, fel/le körbefordul (9→1, 1→9); „Nyitás”: ha mindhárom
 * helyes, kinyílik, különben a helyes tárcsák jelölődnek. Nyom: megszámolható
 * tárgyak (1–9 db) vagy két, 1–8 közötti tag összege legfeljebb 9-ig.
 * Ezt a fájlt a megoldó és a nézet is használja; DOM-ot nem érint.
 */

export const TARCSAK = 3;
export const MIN_JEGY = 1;
export const MAX_JEGY = 9;

/** A megszámolható tárgyak (Twemoji-ikonok a nézetben). */
export const TARGYAK = ['alma', 'csillag', 'labda', 'hal', 'virag', 'auto', 'lufi', 'katica', 'eper'] as const;
export type Targy = (typeof TARGYAK)[number];

export type Nyom =
  | { tipus: 'targy'; targy: Targy; db: number }
  | { tipus: 'osszeg'; a: number; b: number };

export type Allas = [number, number, number];

export interface SzamzarPalya {
  /** A zár kódja, tárcsánként egy számjegy. */
  kod: Allas;
  /** Tárcsánként egy nyom; a nyom értéke a tárcsa kódjegye. */
  nyomok: [Nyom, Nyom, Nyom];
  /** A tárcsák kezdőállása; tárcsánként eltér a kódjegytől. */
  kezdo: Allas;
}

export type Irany = 1 | -1;

/** Egy lépés: melyik tárcsát merre forgatjuk. */
export type Lepes = [tarcsa: number, irany: Irany];

export const ervenyesJegy = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= MIN_JEGY && n <= MAX_JEGY;

/** Egy tárcsa elforgatása eggyel, körbefordulva. */
export function forgat(jegy: number, irany: Irany): number {
  return ((jegy - MIN_JEGY + irany + MAX_JEGY) % MAX_JEGY) + MIN_JEGY;
}

/** Egy lépés alkalmazása az állásra (új tömb). */
export function lep(allas: Allas, [i, irany]: Lepes): Allas {
  const uj = [...allas] as Allas;
  uj[i] = forgat(allas[i] as number, irany);
  return uj;
}

/** A nyom értéke: a tárgyak száma, illetve a két tag összege. */
export function nyomErteke(n: Nyom): number {
  return n.tipus === 'targy' ? n.db : n.a + n.b;
}

/** Megfelel-e a nyom a korlátoknak (KH7): 1–9 tárgy, vagy 1–8 közötti tagok, összeg ≤ 9. */
export function nyomKorlatonBelul(n: Nyom): boolean {
  if (n.tipus === 'targy') return (TARGYAK as readonly string[]).includes(n.targy) && ervenyesJegy(n.db);
  return (
    Number.isInteger(n.a) && Number.isInteger(n.b) && n.a >= 1 && n.a <= 8 && n.b >= 1 && n.b <= 8 && n.a + n.b <= MAX_JEGY
  );
}

export interface NyitasEredmeny {
  nyitva: boolean;
  /** Tárcsánként: helyes-e az állás. */
  helyes: boolean[];
}

/** A „Nyitás” gomb szabálya: mindhárom tárcsa a kódon → nyitva. */
export function nyit(kod: Allas, allas: Allas): NyitasEredmeny {
  const helyes = kod.map((k, i) => allas[i] === k);
  return { nyitva: helyes.every(Boolean), helyes };
}

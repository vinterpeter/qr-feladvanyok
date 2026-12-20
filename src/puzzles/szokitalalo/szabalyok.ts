/**
 * Szókitaláló szabályai (spec „Feladványok” táblázat, terv 4. `szokitalalo` sor):
 * a szó graféma-tömb (CS, DZ, DZS, GY, LY, NY, SZ, TY, ZS egy betű); jó betű minden
 * előfordulási helyére bekerül, rossz betű gombja áthúzott lesz; megoldott, ha minden
 * hely ki van töltve. Ezt a fájlt a megoldó, a generátor és a nézet is használja; DOM-ot nem érint.
 */

/** A magyar ábécé 44 betűje (nagybetűvel). */
export const ABC = [
  'A', 'Á', 'B', 'C', 'CS', 'D', 'DZ', 'DZS', 'E', 'É', 'F', 'G', 'GY', 'H', 'I', 'Í', 'J', 'K', 'L', 'LY', 'M',
  'N', 'NY', 'O', 'Ó', 'Ö', 'Ő', 'P', 'Q', 'R', 'S', 'SZ', 'T', 'TY', 'U', 'Ú', 'Ü', 'Ű', 'V', 'W', 'X', 'Y', 'Z', 'ZS',
] as const;

const ABC_HALMAZ: ReadonlySet<string> = new Set(ABC);

export const ervenyesBetu = (b: unknown): b is string => typeof b === 'string' && ABC_HALMAZ.has(b);

/** Ékezet-családok (A4): egy családból a szóban nem szereplő tag sem lehet zavaró betű. */
export const CSALADOK: readonly (readonly string[])[] = [
  ['A', 'Á'],
  ['E', 'É'],
  ['I', 'Í'],
  ['O', 'Ó', 'Ö', 'Ő'],
  ['U', 'Ú', 'Ü', 'Ű'],
];

/** A több jegyű betűk alkotói (A5): DZS-nél a DZ és a ZS is. */
export const ALKOTOK: Readonly<Record<string, readonly string[]>> = {
  CS: ['C', 'S'],
  DZ: ['D', 'Z'],
  DZS: ['D', 'Z', 'S', 'DZ', 'ZS'],
  GY: ['G', 'Y'],
  LY: ['L', 'Y'],
  NY: ['N', 'Y'],
  SZ: ['S', 'Z'],
  TY: ['T', 'Y'],
  ZS: ['Z', 'S'],
};

export const MIN_BETU = 3;
export const MAX_BETU = 6;
export const MIN_GOMB = 10;
export const MAX_GOMB = 12;

/** Szó → betűk, a leghosszabb illeszkedő betűvel (DZS, majd kettős, majd egyes). Érvénytelen jelnél null. */
export function felbont(szo: string): string[] | null {
  const ki: string[] = [];
  let i = 0;
  while (i < szo.length) {
    const b = [3, 2, 1].map((h) => szo.slice(i, i + h)).find((d) => d.length > 0 && ABC_HALMAZ.has(d));
    if (!b) return null;
    ki.push(b);
    i += b.length;
  }
  return ki;
}

/** A szó betűi mellett kizárt zavaró betűk: a betűk ékezet-családja és a több jegyű betűk alkotói. */
export function kizartBetuk(betuk: readonly string[]): Set<string> {
  const ki = new Set<string>(betuk);
  for (const b of betuk) {
    for (const cs of CSALADOK) if (cs.includes(b)) for (const t of cs) ki.add(t);
    for (const a of ALKOTOK[b] ?? []) ki.add(a);
  }
  return ki;
}

/** A szó különböző betűi az első előfordulás sorrendjében. */
export const kulonbozoBetuk = (betuk: readonly string[]): string[] => [...new Set(betuk)];

export interface SzokitalaloPalya {
  /** A szó azonosítója a listából (ez az ujjlenyomat, D9). */
  id: string;
  szo: string;
  betuk: string[];
  /** Twemoji kódpont. */
  kep: string;
  /** A gombok feliratai, megjelenítési sorrendben. */
  gombok: string[];
}

export interface Allapot {
  /** Helyenként: kitöltve-e. */
  kitoltve: boolean[];
  /** Az áthúzott (rossz) gombok feliratai. */
  athuzott: string[];
}

export const kezdoAllapot = (p: SzokitalaloPalya): Allapot => ({
  kitoltve: p.betuk.map(() => false),
  athuzott: [],
});

/** Egy gomb megnyomása: jó betű minden helyére bekerül, rossz betű áthúzott lesz. */
export function koppint(p: SzokitalaloPalya, a: Allapot, betu: string): Allapot {
  if (!p.gombok.includes(betu)) return a;
  if (p.betuk.includes(betu)) {
    return { ...a, kitoltve: a.kitoltve.map((k, i) => k || p.betuk[i] === betu) };
  }
  return a.athuzott.includes(betu) ? a : { ...a, athuzott: [...a.athuzott, betu] };
}

export const megoldott = (a: Allapot): boolean => a.kitoltve.length > 0 && a.kitoltve.every(Boolean);

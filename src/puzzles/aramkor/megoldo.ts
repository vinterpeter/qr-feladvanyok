/**
 * Az áramkör független megoldója (KH5): csak a szabályokat használja. DFS az
 * önelkerülő utakon a + pólustól (egyenes továbbmegy, kanyar fordul, az izzó
 * rögzített): a legrövidebb megoldó hurok vezetékszáma, és az összes megoldó hurok
 * közül a legkevesebb forgatást igénylőé (egyenértékű állás nem rossz). A megoldás:
 * `[sor, oszlop, koppintás]` hármasok, a koppintás 1–3.
 */
import type { Ellenorzes } from '../../core/general';
import {
  DO,
  DS,
  MAX_ROSSZ,
  MAX_VEZETEK,
  MERETEK,
  MIN_ROSSZ,
  MIN_VEZETEK,
  eg,
  egyenerteku,
  elemHelye,
  koppint,
  szemben,
  type AramkorPalya,
  type Irany,
  type Mezo,
} from './szabalyok';

export type Koppintas = [sor: number, oszlop: number, db: number];

export interface Megoldas {
  /** A legrövidebb megoldó hurok vezetékdarabjainak száma. */
  legrovidebb: number;
  /** A legkevesebb forgatást igénylő hurokhoz elforgatandó darabok száma. */
  rossz: number;
  koppintasok: Koppintas[];
}

/** Ennyi DFS-csúcs után feladja (a generátor ilyenkor új pályát kér). */
export const CSUCS_KORLAT = 400_000;

/** A `t` típusú darab `f`-állásából ennyi koppintás kell a `cel` állásig (legkevesebb). */
function koppintasSzam(t: 'egyenes' | 'kanyar', f: number, cel: number): number {
  const d = (cel - f + 8) % 4;
  return t === 'egyenes' ? d % 2 : d;
}

export function megold(p: AramkorPalya): Megoldas | null {
  const hely = elemHelye(p);
  if (!hely) return null;
  const n = p.meret;
  const elem = p.mezok[hely[0]]![hely[1]] as Extract<Mezo, { t: 'elem' }>;
  const latott = new Uint8Array(n * n);
  latott[hely[0] * n + hely[1]] = 1;
  const valtas: Koppintas[] = [];
  let legrovidebb = Infinity;
  let legjobb: { rossz: number; hossz: number; koppintasok: Koppintas[] } | null = null;
  let csucs = 0;
  let tullepte = false;

  const dfs = (s: number, o: number, be: Irany, hossz: number, rossz: number, izzo: boolean): void => {
    if (tullepte) return;
    if (++csucs > CSUCS_KORLAT) {
      tullepte = true;
      return;
    }
    // Vágás: se rövidebb, se olcsóbb hurok nem jöhet már.
    if (hossz >= legrovidebb && legjobb && rossz >= legjobb.rossz) return;
    if (s < 0 || o < 0 || s >= n || o >= n) return;
    const m = p.mezok[s]![o]!;
    if (m.t === 'elem') {
      if (be === elem.minusz && izzo) {
        legrovidebb = Math.min(legrovidebb, hossz);
        if (!legjobb || rossz < legjobb.rossz || (rossz === legjobb.rossz && hossz < legjobb.hossz)) {
          legjobb = { rossz, hossz, koppintasok: valtas.map((k) => [...k] as Koppintas) };
        }
      }
      return;
    }
    const i = s * n + o;
    if (latott[i]) return;
    const tovabb = (ki: Irany, dh: number, dr: number, iz: boolean) =>
      dfs(s + DS[ki], o + DO[ki], szemben(ki), hossz + dh, rossz + dr, iz);
    latott[i] = 1;
    if (m.t === 'izzo') {
      if (be === m.a) tovabb(m.b, 0, 0, true);
      else if (be === m.b) tovabb(m.a, 0, 0, true);
    } else if (m.t === 'egyenes') {
      const ki = szemben(be);
      const cel = be % 2 === 0 ? 0 : 1;
      const db = koppintasSzam('egyenes', m.f, cel);
      if (db) valtas.push([s, o, db]);
      tovabb(ki, 1, egyenerteku('egyenes', m.f, cel) ? 0 : 1, izzo);
      if (db) valtas.pop();
    } else if (m.t === 'kanyar') {
      for (const ki of [((be + 1) % 4) as Irany, ((be + 3) % 4) as Irany]) {
        // A kanyar `f` állása az f és f+1 oldalt köti: a kisebbik „kezdő” oldal.
        const cel = (ki + 1) % 4 === be ? ki : be;
        const db = koppintasSzam('kanyar', m.f, cel);
        if (db) valtas.push([s, o, db]);
        tovabb(ki, 1, db ? 1 : 0, izzo);
        if (db) valtas.pop();
      }
    }
    latott[i] = 0;
  };

  dfs(hely[0] + DS[elem.plusz], hely[1] + DO[elem.plusz], szemben(elem.plusz), 0, 0, false);
  if (tullepte || !legjobb) return null;
  const lj = legjobb as { rossz: number; koppintasok: Koppintas[] };
  return { legrovidebb, rossz: lj.rossz, koppintasok: lj.koppintasok };
}

const ervenyesIrany = (x: unknown): x is Irany => x === 0 || x === 1 || x === 2 || x === 3;

/** Szerkezeti épség: méret, mezőtípusok, pontosan egy elem és egy izzó, pólusok a rácson belül felé. */
function epp(p: AramkorPalya): boolean {
  if (!(MERETEK as readonly number[]).includes(p.meret) || p.mezok.length !== p.meret) return false;
  let elem = 0;
  let izzo = 0;
  for (let s = 0; s < p.meret; s++) {
    const sor = p.mezok[s]!;
    if (sor.length !== p.meret) return false;
    for (let o = 0; o < p.meret; o++) {
      const m = sor[o]!;
      if (m.t === 'egyenes' || m.t === 'kanyar') {
        if (!Number.isInteger(m.f) || m.f < 0 || m.f > 3) return false;
      } else if (m.t === 'elem') {
        elem++;
        if (!ervenyesIrany(m.plusz) || !ervenyesIrany(m.minusz) || m.plusz === m.minusz) return false;
        for (const d of [m.plusz, m.minusz]) {
          const ss = s + DS[d];
          const oo = o + DO[d];
          if (ss < 0 || oo < 0 || ss >= p.meret || oo >= p.meret) return false;
        }
      } else if (m.t === 'izzo') {
        izzo++;
        if (!ervenyesIrany(m.a) || !ervenyesIrany(m.b) || m.a === m.b) return false;
      } else if (m.t !== 'ures') return false;
    }
  }
  return elem === 1 && izzo === 1;
}

export function ellenoriz(p: AramkorPalya): Ellenorzes {
  const ep = epp(p);
  const m = ep ? megold(p) : null;
  return {
    megoldhato: m !== null,
    korlatonBelul:
      ep &&
      m !== null &&
      m.legrovidebb >= MIN_VEZETEK &&
      m.legrovidebb <= MAX_VEZETEK &&
      m.rossz >= MIN_ROSSZ &&
      m.rossz <= MAX_ROSSZ,
    kezdetbenMegoldott: ep && eg(p),
    meroszamok: { legrovidebb: m?.legrovidebb ?? -1, rossz: m?.rossz ?? -1 },
    megoldas: m?.koppintasok,
  };
}

/** A koppintásokat a szabályok léptetőjén visszajátssza (D6); igaz, ha utána ég az izzó. */
export function visszajatszik(p: AramkorPalya, megoldas: unknown): boolean {
  if (!Array.isArray(megoldas)) return false;
  let q = p;
  for (const k of megoldas as unknown[]) {
    if (!Array.isArray(k) || k.length !== 3) return false;
    const [s, o, db] = k as unknown[];
    if (
      !Number.isInteger(s) ||
      !Number.isInteger(o) ||
      !Number.isInteger(db) ||
      (s as number) < 0 ||
      (o as number) < 0 ||
      (s as number) >= p.meret ||
      (o as number) >= p.meret ||
      (db as number) < 1 ||
      (db as number) > 3
    ) {
      return false;
    }
    const m = q.mezok[s as number]![o as number]!;
    if (m.t !== 'egyenes' && m.t !== 'kanyar') return false;
    q = koppint(q, s as number, o as number, db as number);
  }
  return eg(q);
}

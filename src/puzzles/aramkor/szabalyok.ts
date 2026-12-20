/**
 * Áramkör szabályai (spec „Feladványok” táblázat, terv 4. `aramkor` sor):
 * 4×4 vagy 5×5 csempe. Az elem (+ és − pólussal) és az izzó rögzített; az egyenes
 * és a kanyar vezeték koppintásra 90°-ot fordul. Az `eg()` a + pólustól
 * determinisztikusan bejárja az utat (minden darabnak két vége van, elágazás nincs):
 * ég, ha az út az izzón át a − pólusba ér; rövidzár, ha izzó nélkül ér oda; különben
 * nyitott. Ezt a fájlt a megoldó és a nézet is használja; DOM-ot nem érint.
 */

/** Irány / oldal: 0 = fel, 1 = jobbra, 2 = le, 3 = balra. */
export type Irany = 0 | 1 | 2 | 3;

export const DS = [-1, 0, 1, 0] as const;
export const DO = [0, 1, 0, -1] as const;

export const szemben = (i: Irany): Irany => ((i + 2) % 4) as Irany;

export type Mezo =
  | { t: 'ures' }
  /** f páros: fel–le, f páratlan: balra–jobbra (0° = 180°). */
  | { t: 'egyenes'; f: number }
  /** f: az `f` és az `f+1` oldalt köti össze (0: fel–jobbra, 1: jobbra–le, 2: le–balra, 3: balra–fel). */
  | { t: 'kanyar'; f: number }
  | { t: 'elem'; plusz: Irany; minusz: Irany }
  | { t: 'izzo'; a: Irany; b: Irany };

export interface AramkorPalya {
  meret: number;
  /** Soronként: mezok[sor][oszlop]. */
  mezok: Mezo[][];
}

export const MERETEK = [4, 5] as const;
export const MIN_VEZETEK = 6;
export const MAX_VEZETEK = 14;
export const MIN_ROSSZ = 3;
export const MAX_ROSSZ = 8;

export const forgathato = (m: Mezo): m is Extract<Mezo, { t: 'egyenes' | 'kanyar' }> =>
  m.t === 'egyenes' || m.t === 'kanyar';

/** Egy koppintás: 90° az óramutató irányába. */
export function forgat(m: Mezo): Mezo {
  return forgathato(m) ? { t: m.t, f: (m.f + 1) % 4 } : m;
}

/** A darab két vége (vagy null, ha nincs csatlakozója). */
export function vegek(m: Mezo): [Irany, Irany] | null {
  switch (m.t) {
    case 'egyenes':
      return m.f % 2 === 0 ? [0, 2] : [1, 3];
    case 'kanyar':
      return [(m.f % 4) as Irany, ((m.f + 1) % 4) as Irany];
    case 'elem':
      return [m.plusz, m.minusz];
    case 'izzo':
      return [m.a, m.b];
    default:
      return null;
  }
}

/** Egyenértékű-e két állás (egyenesnél 0° = 180°). */
export function egyenerteku(t: 'egyenes' | 'kanyar', f1: number, f2: number): boolean {
  return t === 'egyenes' ? f1 % 2 === f2 % 2 : f1 % 4 === f2 % 4;
}

export function elemHelye(p: AramkorPalya): [number, number] | null {
  for (let s = 0; s < p.meret; s++) for (let o = 0; o < p.meret; o++) if (p.mezok[s]?.[o]?.t === 'elem') return [s, o];
  return null;
}

export type Allapot = 'eg' | 'rovidzar' | 'nyitott';

export interface Bejaras {
  allapot: Allapot;
  /** A + pólustól bejárt mezők (az elem nélkül), sorrendben. */
  ut: Array<[number, number]>;
}

/** Determinisztikus bejárás a + pólustól (terv 4.: `eg()`). */
export function bejar(p: AramkorPalya): Bejaras {
  const hely = elemHelye(p);
  const ut: Array<[number, number]> = [];
  if (!hely) return { allapot: 'nyitott', ut };
  const elem = p.mezok[hely[0]]![hely[1]] as Extract<Mezo, { t: 'elem' }>;
  let [s, o] = hely;
  let ki: Irany = elem.plusz;
  let izzo = false;
  const korlat = p.meret * p.meret + 1;
  for (let lepes = 0; lepes <= korlat; lepes++) {
    s += DS[ki];
    o += DO[ki];
    const be = szemben(ki);
    const m = p.mezok[s]?.[o];
    if (!m) return { allapot: 'nyitott', ut };
    if (m.t === 'elem') {
      if (be !== m.minusz) return { allapot: 'nyitott', ut };
      return { allapot: izzo ? 'eg' : 'rovidzar', ut };
    }
    const v = vegek(m);
    if (!v || (v[0] !== be && v[1] !== be)) return { allapot: 'nyitott', ut };
    ut.push([s, o]);
    if (m.t === 'izzo') izzo = true;
    ki = v[0] === be ? v[1] : v[0];
  }
  return { allapot: 'nyitott', ut };
}

export const eg = (p: AramkorPalya): boolean => bejar(p).allapot === 'eg';

/** Egy mező elforgatása `db` koppintással (új pálya; a régi nem változik). */
export function koppint(p: AramkorPalya, s: number, o: number, db = 1): AramkorPalya {
  const mezok = p.mezok.map((sor) => [...sor]);
  let m = mezok[s]![o]!;
  for (let i = 0; i < db; i++) m = forgat(m);
  mezok[s]![o] = m;
  return { meret: p.meret, mezok };
}

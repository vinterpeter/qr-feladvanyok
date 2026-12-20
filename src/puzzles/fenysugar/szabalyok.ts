/**
 * Fénysugár szabályai (terv 4.): négyzetes rács (6×6–8×8), az alkatrészek akadályok.
 * Egy irány-gombra a fény addig csúszik, amíg alkatrésznek vagy a lap szélének nem
 * ütközik; csak a megállás helye számít. Megoldva, ha a fény a kijárat mezőjén áll meg
 * (átcsúszás a kijáraton nem megoldás).
 */

export const MIN_MERET = 6;
export const MAX_MERET = 8;
export const MIN_LEPES = 3;
export const MAX_LEPES = 6;

/** [sor, oszlop] */
export type Mezo = [number, number];

export type Irany = 'fel' | 'le' | 'bal' | 'jobb';
export const IRANYOK: readonly Irany[] = ['fel', 'le', 'bal', 'jobb'];

export const ELTOLAS: Record<Irany, Mezo> = { fel: [-1, 0], le: [1, 0], bal: [0, -1], jobb: [0, 1] };

export interface FenysugarPalya {
  meret: number;
  /** Alkatrészek mezői, sor-oszlop szerint rendezve. */
  akadalyok: Mezo[];
  /** A bemenet (a fény kezdőhelye) a peremen. */
  start: Mezo;
  /** A kijárat a peremen. */
  kijarat: Mezo;
}

export const kulcs = (m: Mezo): string => `${m[0]},${m[1]}`;
export const egyezik = (a: Mezo, b: Mezo): boolean => a[0] === b[0] && a[1] === b[1];

export function bent(meret: number, m: Mezo): boolean {
  return m[0] >= 0 && m[0] < meret && m[1] >= 0 && m[1] < meret;
}

export function peremen(meret: number, m: Mezo): boolean {
  return bent(meret, m) && (m[0] === 0 || m[1] === 0 || m[0] === meret - 1 || m[1] === meret - 1);
}

export function akadalyHalmaz(p: FenysugarPalya): Set<string> {
  return new Set(p.akadalyok.map(kulcs));
}

export interface Csuszas {
  /** A megállás helye (mozdulatlan csúszásnál a kiinduló mező). */
  cel: Mezo;
  /** A megtett út mezői a kiindulás után, a céllal együtt. */
  ut: Mezo[];
}

/** Egy gombnyomás: csúszás az ütközésig (alkatrész vagy a lap széle). */
export function csuszik(p: FenysugarPalya, honnan: Mezo, irany: Irany, akadaly = akadalyHalmaz(p)): Csuszas {
  const [ds, do_] = ELTOLAS[irany];
  let most: Mezo = [honnan[0], honnan[1]];
  const ut: Mezo[] = [];
  for (;;) {
    const kov: Mezo = [most[0] + ds, most[1] + do_];
    if (!bent(p.meret, kov) || akadaly.has(kulcs(kov))) break;
    most = kov;
    ut.push(kov);
  }
  return { cel: most, ut };
}

/** A „Megoldva, ha” feltétel: a fény a kijárat mezőjén áll. */
export function megoldott(p: FenysugarPalya, hol: Mezo): boolean {
  return egyezik(hol, p.kijarat);
}

/** Melyik oldalon van egy peremmező (a bemenet és a kijárat jelének rajzolásához). */
export function oldal(meret: number, m: Mezo): Irany {
  if (m[0] === 0) return 'fel';
  if (m[0] === meret - 1) return 'le';
  if (m[1] === 0) return 'bal';
  return 'jobb';
}

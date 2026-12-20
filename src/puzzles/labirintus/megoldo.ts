/**
 * A labirintus független megoldója (KH5): csak a szabályokat használja, a generátort
 * nem. Szélességi bejárással a legrövidebb utat adja a starttól a kijáratig, irányok listájaként.
 */
import type { Ellenorzes } from '../../core/general';
import {
  BIT,
  ELLENTETES,
  ELMOZDULAS,
  IRANYOK,
  MAX_MERET,
  MAX_UT,
  MIN_MERET,
  MIN_UT,
  celban,
  index,
  lep,
  peremen,
  racsonBelul,
  type Irany,
  type LabirintusPalya,
  type Pont,
} from './szabalyok';

const ervenyesPont = (n: number, p: unknown): p is Pont =>
  Array.isArray(p) && p.length === 2 && racsonBelul(n, p as Pont);

function szerkezetRendben(p: LabirintusPalya): boolean {
  const n = p.meret;
  if (!Number.isInteger(n) || n < MIN_MERET || n > MAX_MERET) return false;
  if (!Array.isArray(p.nyitva) || p.nyitva.length !== n * n) return false;
  if (!ervenyesPont(n, p.start) || !ervenyesPont(n, p.kijarat)) return false;
  for (let s = 0; s < n; s++) {
    for (let o = 0; o < n; o++) {
      const m = p.nyitva[s * n + o];
      if (!Number.isInteger(m) || (m as number) < 0 || (m as number) > 15) return false;
      for (const ir of IRANYOK) {
        if (((m as number) & BIT[ir]) === 0) continue;
        const c: Pont = [s + ELMOZDULAS[ir][0], o + ELMOZDULAS[ir][1]];
        // A külső fal zárt, a falak kétoldalt egyeznek.
        if (!racsonBelul(n, c)) return false;
        if (((p.nyitva[index(n, c)] ?? 0) & BIT[ELLENTETES[ir]]) === 0) return false;
      }
    }
  }
  return true;
}

/** Legrövidebb lépéssor a starttól a kijáratig, vagy null, ha nem érhető el. */
export function megold(p: LabirintusPalya): Irany[] | null {
  if (!szerkezetRendben(p)) return null;
  const n = p.meret;
  const elozo = new Map<number, [number, Irany]>();
  const kezd = index(n, p.start);
  const latott = new Set<number>([kezd]);
  const sor: Pont[] = [p.start];
  for (let i = 0; i < sor.length; i++) {
    const hol = sor[i]!;
    if (celban(p, hol)) {
      const ut: Irany[] = [];
      let k = index(n, hol);
      while (k !== kezd) {
        const [e, ir] = elozo.get(k)!;
        ut.push(ir);
        k = e;
      }
      return ut.reverse();
    }
    for (const ir of IRANYOK) {
      const uj = lep(p, hol, ir);
      if (!uj) continue;
      const k = index(n, uj);
      if (latott.has(k)) continue;
      latott.add(k);
      elozo.set(k, [index(n, hol), ir]);
      sor.push(uj);
    }
  }
  return null;
}

export function ellenoriz(p: LabirintusPalya): Ellenorzes {
  const ut = megold(p);
  const szerkezet = szerkezetRendben(p);
  const korlatonBelul =
    szerkezet && peremen(p.meret, p.kijarat) && ut !== null && ut.length >= MIN_UT && ut.length <= MAX_UT;
  return {
    megoldhato: ut !== null,
    korlatonBelul,
    kezdetbenMegoldott: szerkezet && celban(p, p.start),
    meroszamok: { lepesek: ut?.length ?? -1, meret: p.meret },
    megoldas: ut ?? undefined,
  };
}

/** A lépéssort a szabályok léptetőjén visszajátssza (D6); igaz, ha a figura a kijáratra ér. */
export function visszajatszik(p: LabirintusPalya, megoldas: unknown): boolean {
  if (!Array.isArray(megoldas) || !szerkezetRendben(p)) return false;
  let hol: Pont = [p.start[0], p.start[1]];
  for (const ir of megoldas as unknown[]) {
    if (typeof ir !== 'string' || !(IRANYOK as readonly string[]).includes(ir)) return false;
    const uj = lep(p, hol, ir as Irany);
    if (!uj) return false;
    hol = uj;
  }
  return celban(p, hol);
}

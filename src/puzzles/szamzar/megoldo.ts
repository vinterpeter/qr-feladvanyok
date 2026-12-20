/**
 * A számzár független megoldója (KH5): csak a szabályokat használja, a generátort
 * nem. A nyomokból kiszámolja a kódot, és a kezdőállásból a legrövidebb forgatás-
 * sorozatot adja (tárcsánként a rövidebb irányba).
 */
import type { Ellenorzes } from '../../core/general';
import {
  MAX_JEGY,
  TARCSAK,
  ervenyesJegy,
  lep,
  nyit,
  nyomErteke,
  nyomKorlatonBelul,
  type Allas,
  type Lepes,
  type SzamzarPalya,
} from './szabalyok';

/** Legrövidebb lépéssor egy tárcsán a `honnan` állásból a `hova` állásba. */
function tarcsaLepesei(i: number, honnan: number, hova: number): Lepes[] {
  const fel = (hova - honnan + MAX_JEGY) % MAX_JEGY;
  const le = MAX_JEGY - fel;
  if (fel === 0) return [];
  return fel <= le ? Array.from({ length: fel }, () => [i, 1]) : Array.from({ length: le }, () => [i, -1]);
}

export function megold(p: SzamzarPalya): { kod: Allas; lepesek: Lepes[] } | null {
  const kod = p.nyomok.map(nyomErteke) as Allas;
  if (kod.length !== TARCSAK || !kod.every(ervenyesJegy)) return null;
  // A nyomokból kiolvasott kódnak a zár kódjával kell egyeznie, különben nem nyitható ki.
  if (!nyit(p.kod, kod).nyitva) return null;
  const lepesek = kod.flatMap((k, i) => tarcsaLepesei(i, p.kezdo[i] as number, k));
  return { kod, lepesek };
}

export function ellenoriz(p: SzamzarPalya): Ellenorzes {
  const m = megold(p);
  const korlatonBelul =
    p.kod.length === TARCSAK &&
    p.kezdo.length === TARCSAK &&
    p.nyomok.length === TARCSAK &&
    p.kod.every(ervenyesJegy) &&
    p.kezdo.every(ervenyesJegy) &&
    p.nyomok.every(nyomKorlatonBelul) &&
    // A kezdőállás tárcsánként eltér a kódjegytől (KH7).
    p.kezdo.every((k, i) => k !== p.kod[i]);
  return {
    megoldhato: m !== null,
    korlatonBelul,
    kezdetbenMegoldott: nyit(p.kod, p.kezdo).nyitva,
    meroszamok: { lepesek: m?.lepesek.length ?? -1 },
    megoldas: m?.lepesek,
  };
}

/** A lépéssort a szabályok léptetőjén visszajátssza (D6); igaz, ha utána nyitható. */
export function visszajatszik(p: SzamzarPalya, megoldas: unknown): boolean {
  if (!Array.isArray(megoldas)) return false;
  let allas: Allas = [...p.kezdo];
  for (const l of megoldas as unknown[]) {
    if (
      !Array.isArray(l) ||
      l.length !== 2 ||
      !Number.isInteger(l[0]) ||
      l[0] < 0 ||
      l[0] >= TARCSAK ||
      (l[1] !== 1 && l[1] !== -1)
    ) {
      return false;
    }
    allas = lep(allas, l as Lepes);
  }
  return nyit(p.kod, allas).nyitva;
}

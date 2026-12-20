/**
 * A fénysugár független megoldója (KH5): csak a szabályokat használja. Szélességi
 * keresés a megállási pontokon; a legrövidebb gombnyomás-sorozatot adja. A kijáraton
 * átcsúszó, de máshol megálló fény nem megoldás (a szabályok `csuszik`-ja szerint).
 */
import type { Ellenorzes } from '../../core/general';
import {
  IRANYOK,
  MAX_LEPES,
  MAX_MERET,
  MIN_LEPES,
  MIN_MERET,
  akadalyHalmaz,
  bent,
  csuszik,
  egyezik,
  kulcs,
  megoldott,
  peremen,
  type FenysugarPalya,
  type Irany,
  type Mezo,
} from './szabalyok';

/** A legrövidebb irány-sorozat a startból a kijáratra (vagy null). */
export function megold(p: FenysugarPalya): Irany[] | null {
  const akadaly = akadalyHalmaz(p);
  const honnan = new Map<string, { elozo: string; irany: Irany } | null>();
  honnan.set(kulcs(p.start), null);
  let sor: Mezo[] = [p.start];
  while (sor.length > 0) {
    const kov: Mezo[] = [];
    for (const m of sor) {
      if (megoldott(p, m)) {
        const ut: Irany[] = [];
        let k = kulcs(m);
        for (let h = honnan.get(k); h; h = honnan.get(k)) {
          ut.unshift(h.irany);
          k = h.elozo;
        }
        return ut;
      }
      for (const irany of IRANYOK) {
        const { cel } = csuszik(p, m, irany, akadaly);
        const ck = kulcs(cel);
        if (honnan.has(ck)) continue;
        honnan.set(ck, { elozo: kulcs(m), irany });
        kov.push(cel);
      }
    }
    sor = kov;
  }
  return null;
}

export function ellenoriz(p: FenysugarPalya): Ellenorzes {
  const m = megold(p);
  const akadaly = akadalyHalmaz(p);
  const korlatonBelul =
    Number.isInteger(p.meret) &&
    p.meret >= MIN_MERET &&
    p.meret <= MAX_MERET &&
    akadaly.size === p.akadalyok.length &&
    p.akadalyok.every((a) => bent(p.meret, a)) &&
    peremen(p.meret, p.start) &&
    peremen(p.meret, p.kijarat) &&
    !akadaly.has(kulcs(p.start)) &&
    !akadaly.has(kulcs(p.kijarat)) &&
    m !== null &&
    m.length >= MIN_LEPES &&
    m.length <= MAX_LEPES;
  return {
    megoldhato: m !== null,
    korlatonBelul,
    kezdetbenMegoldott: egyezik(p.start, p.kijarat),
    meroszamok: { lepesek: m?.length ?? -1 },
    megoldas: m ?? undefined,
  };
}

/** Az irány-sorozatot a szabályok léptetőjén visszajátssza (D6); igaz, ha a fény a kijáraton áll. */
export function visszajatszik(p: FenysugarPalya, megoldas: unknown): boolean {
  if (!Array.isArray(megoldas) || megoldas.length === 0) return false;
  const akadaly = akadalyHalmaz(p);
  let hol: Mezo = p.start;
  for (const l of megoldas as unknown[]) {
    if (typeof l !== 'string' || !(IRANYOK as readonly string[]).includes(l)) return false;
    hol = csuszik(p, hol, l as Irany, akadaly).cel;
  }
  return megoldott(p, hol);
}

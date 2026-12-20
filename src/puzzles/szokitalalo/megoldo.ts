/**
 * A szókitaláló független megoldója (KH5): csak a szabályokat használja. Ellenőrzi a
 * felbontást (a betűk összefűzve a szót adják, és a szabály szerinti felbontással
 * egyeznek) és a gombkészlet-korlátokat; megoldásként a megnyomandó jó betűket adja
 * az első előfordulás sorrendjében.
 */
import type { Ellenorzes } from '../../core/general';
import {
  MAX_BETU,
  MAX_GOMB,
  MIN_BETU,
  MIN_GOMB,
  ervenyesBetu,
  felbont,
  kezdoAllapot,
  kizartBetuk,
  koppint,
  kulonbozoBetuk,
  megoldott,
  type SzokitalaloPalya,
} from './szabalyok';

function felbontasJo(p: SzokitalaloPalya): boolean {
  const f = felbont(p.szo);
  return (
    f !== null &&
    p.betuk.join('') === p.szo &&
    f.length === p.betuk.length &&
    f.every((b, i) => b === p.betuk[i])
  );
}

function gombokJok(p: SzokitalaloPalya): boolean {
  const g = p.gombok;
  if (g.length < MIN_GOMB || g.length > MAX_GOMB || new Set(g).size !== g.length) return false;
  if (!g.every((b) => ervenyesBetu(b) && b === b.toLocaleUpperCase('hu'))) return false;
  const jok = kulonbozoBetuk(p.betuk);
  if (!jok.every((b) => g.includes(b))) return false;
  const kizart = kizartBetuk(p.betuk);
  // Zavaró betű nem lehet a kizártak között (a szó saját betűi a kizárt halmazban vannak, ezért külön nézzük).
  return g.filter((b) => !jok.includes(b)).every((b) => !kizart.has(b));
}

export function megold(p: SzokitalaloPalya): string[] | null {
  if (!felbontasJo(p)) return null;
  const jok = kulonbozoBetuk(p.betuk);
  return jok.every((b) => p.gombok.includes(b)) ? jok : null;
}

export function ellenoriz(p: SzokitalaloPalya): Ellenorzes {
  const m = megold(p);
  const korlatonBelul =
    p.betuk.length >= MIN_BETU && p.betuk.length <= MAX_BETU && p.betuk.every(ervenyesBetu) && gombokJok(p);
  return {
    megoldhato: m !== null,
    korlatonBelul,
    kezdetbenMegoldott: megoldott(kezdoAllapot(p)),
    meroszamok: { betuk: p.betuk.length, gombok: p.gombok.length },
    megoldas: m ?? undefined,
  };
}

/** A gombnyomás-sort a szabályok léptetőjén visszajátssza (D6); igaz, ha minden hely kitöltve. */
export function visszajatszik(p: SzokitalaloPalya, megoldas: unknown): boolean {
  if (!Array.isArray(megoldas)) return false;
  let a = kezdoAllapot(p);
  for (const b of megoldas as unknown[]) {
    if (typeof b !== 'string' || !p.gombok.includes(b)) return false;
    a = koppint(p, a, b);
  }
  return megoldott(a);
}

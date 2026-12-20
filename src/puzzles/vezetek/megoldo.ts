/**
 * A vezetékösszekötés független megoldója (KH5): csak a szabályokat használja.
 * Visszalépéses keresés: létezik-e páronként diszjunkt útrendszer (nem kell minden
 * mezőt kitölteni). Mérőszám: páronként a többi végpontot kerülő legrövidebb út
 * hossza mezőben, a végpontokkal együtt (B9); legalább egy pár ≥ 4.
 */
import type { Ellenorzes } from '../../core/general';
import {
  MAX_PAR,
  MEZOK,
  MIN_LEGHOSSZABB_UT,
  MIN_PAR,
  ervenyesMezo,
  kezd,
  lep,
  manhattan,
  megoldott,
  szomszedok,
  uresVezetekek,
  type VezetekPalya,
  type Vezetekek,
  MERET,
} from './szabalyok';

/** A keresés lépéskorlátja: ennél többnél „nem megoldható”-nak vesszük (a generátor újrapróbál). */
export const KERESES_KORLAT = 200_000;

/** BFS: a legrövidebb út mezőszáma a-ból b-be a szabad mezőkön (b mindig belépehető); 0, ha nincs. */
function legrovidebb(a: number, b: number, foglalt: Uint8Array): number {
  const tav = new Int16Array(MEZOK).fill(-1);
  tav[a] = 1;
  const sor = [a];
  for (let k = 0; k < sor.length; k++) {
    const c = sor[k]!;
    for (const n of szomszedok(c)) {
      if (tav[n] !== -1) continue;
      if (n === b) return tav[c]! + 1;
      if (foglalt[n]) continue;
      tav[n] = tav[c]! + 1;
      sor.push(n);
    }
  }
  return 0;
}

function vegpontTerkep(p: VezetekPalya): Uint8Array {
  const f = new Uint8Array(MEZOK);
  for (const [a, b] of p.parok) {
    f[a] = 1;
    f[b] = 1;
  }
  return f;
}

/** Páronként a többi végpontot kerülő legrövidebb út hossza (mezőben, végpontokkal). */
export function legrovidebbUtak(p: VezetekPalya): number[] {
  const f = vegpontTerkep(p);
  return p.parok.map(([a, b]) => legrovidebb(a, b, f));
}

/** Egy diszjunkt útrendszer (páronként mezősor, az első végponttól a másodikig), vagy null. */
export function megold(p: VezetekPalya): number[][] | null {
  const foglalt = vegpontTerkep(p);
  const sorrend = p.parok.map((_, i) => i).sort((x, y) => manhattan(...p.parok[x]!) - manhattan(...p.parok[y]!));
  const utak: number[][] = p.parok.map(() => []);
  let lepesek = 0;
  let tullepve = false;

  const maradekOsszefuggo = (k: number) => {
    for (let j = k; j < sorrend.length; j++) {
      const [a, b] = p.parok[sorrend[j]!]!;
      if (legrovidebb(a, b, foglalt) === 0) return false;
    }
    return true;
  };

  function par(k: number): boolean {
    if (k === sorrend.length) return true;
    if (!maradekOsszefuggo(k)) return false;
    const i = sorrend[k]!;
    const [a, b] = p.parok[i]!;
    const ut = [a];
    const melyseg = (c: number): boolean => {
      if (++lepesek > KERESES_KORLAT) {
        tullepve = true;
        return false;
      }
      const nk = szomszedok(c).sort((x, y) => manhattan(x, b) - manhattan(y, b));
      for (const n of nk) {
        if (tullepve) return false;
        if (n === b) {
          ut.push(b);
          utak[i] = [...ut];
          if (par(k + 1)) return true;
          ut.pop();
          continue;
        }
        if (foglalt[n]) continue;
        foglalt[n] = 1;
        ut.push(n);
        if (melyseg(n)) return true;
        ut.pop();
        foglalt[n] = 0;
      }
      return false;
    };
    return melyseg(a);
  }

  return par(0) ? utak : null;
}

function korlatonBelul(p: VezetekPalya): boolean {
  if (p.meret !== MERET || !Array.isArray(p.parok) || p.parok.length < MIN_PAR || p.parok.length > MAX_PAR) return false;
  const mezok = p.parok.flat();
  if (!mezok.every(ervenyesMezo) || new Set(mezok).size !== mezok.length) return false;
  if (!p.parok.every(([a, b]) => manhattan(a, b) > 1)) return false;
  return Math.max(...legrovidebbUtak(p)) >= MIN_LEGHOSSZABB_UT;
}

export function ellenoriz(p: VezetekPalya): Ellenorzes {
  const m = korlatonBelul(p) ? megold(p) : null;
  const utak = legrovidebbUtak(p);
  return {
    megoldhato: m !== null,
    korlatonBelul: korlatonBelul(p),
    kezdetbenMegoldott: megoldott(p, uresVezetekek(p)),
    meroszamok: { leghosszabbLegrovidebb: Math.max(0, ...utak), parok: p.parok.length },
    megoldas: m ?? undefined,
  };
}

/** A páronkénti útvonalakat a szabályok léptetőjén visszajátssza (D6); igaz, ha utána megoldott. */
export function visszajatszik(p: VezetekPalya, megoldas: unknown): boolean {
  if (!Array.isArray(megoldas)) return false;
  let v: Vezetekek = uresVezetekek(p);
  for (const ut of megoldas as unknown[]) {
    if (!Array.isArray(ut) || ut.length === 0 || !ut.every(ervenyesMezo)) return false;
    const k = kezd(p, v, ut[0] as number);
    if (!k) return false;
    v = k.v;
    for (const c of (ut as number[]).slice(1)) {
      const uj = lep(p, v, k.par, c);
      if (uj === v) return false;
      v = uj;
    }
  }
  return megoldott(p, v);
}

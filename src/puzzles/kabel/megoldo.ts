/**
 * A kábelkövetés független geometriai ellenőrzője (KH5, terv 4.): csak a pálya
 * vonalait és a szabályokat használja, a generátort nem. Minden (különböző
 * kábelhez tartozó) szakaszpárt megvizsgál:
 * - valódi metszésnél a metszésszög legalább MIN_SZOG;
 * - metszés nélkül a két szakasz távolsága legalább MIN_TAV (nincs közös vagy érintő szakasz);
 * - két metszéspont legalább MIN_METSZES_TAV-ra van (egy pontban legfeljebb két kábel);
 * - a kiemelt kábel legalább MIN_KERESZTEZES másikat keresztez.
 * A helyes aljzatot a kiemelt vonal végpontjából számolja.
 */
import type { Ellenorzes } from '../../core/general';
import {
  KABELEK,
  MAX_X,
  MIN_KERESZTEZES,
  MIN_METSZES_TAV,
  MIN_SZOG,
  MIN_TAV,
  MIN_X,
  SOROK,
  helyX,
  pontok,
  valaszt,
  vegAljzat,
  type KabelPalya,
  type Pont,
} from './szabalyok';

interface Szakasz {
  a: Pont;
  b: Pont;
  kabel: number;
}

const kul = (p: Pont, q: Pont): Pont => ({ x: p.x - q.x, y: p.y - q.y });
const vekt = (u: Pont, w: Pont): number => u.x * w.y - u.y * w.x;
const skal = (u: Pont, w: Pont): number => u.x * w.x + u.y * w.y;
const hossz = (u: Pont): number => Math.hypot(u.x, u.y);
const EPS = 1e-9;

/** Valódi (mindkét szakasz belsejében lévő) metszéspont, különben null. */
export function metszes(s: Szakasz, t: Szakasz): Pont | null {
  const r = kul(s.b, s.a);
  const q = kul(t.b, t.a);
  const nev = vekt(r, q);
  if (Math.abs(nev) < EPS) return null; // párhuzamos vagy egy egyenesen
  const d = kul(t.a, s.a);
  const u = vekt(d, q) / nev;
  const v = vekt(d, r) / nev;
  if (u <= EPS || u >= 1 - EPS || v <= EPS || v >= 1 - EPS) return null;
  return { x: s.a.x + u * r.x, y: s.a.y + u * r.y };
}

function pontSzakaszTav(p: Pont, s: Szakasz): number {
  const r = kul(s.b, s.a);
  const l2 = skal(r, r);
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, skal(kul(p, s.a), r) / l2));
  return hossz(kul(p, { x: s.a.x + t * r.x, y: s.a.y + t * r.y }));
}

/** Két, egymást valódi módon nem metsző szakasz távolsága. */
export function szakaszTav(s: Szakasz, t: Szakasz): number {
  return Math.min(pontSzakaszTav(s.a, t), pontSzakaszTav(s.b, t), pontSzakaszTav(t.a, s), pontSzakaszTav(t.b, s));
}

/** A két szakasz által bezárt hegyesszög fokban (0–90). */
export function szog(s: Szakasz, t: Szakasz): number {
  const r = kul(s.b, s.a);
  const q = kul(t.b, t.a);
  const c = Math.abs(skal(r, q)) / (hossz(r) * hossz(q));
  return (Math.acos(Math.min(1, c)) * 180) / Math.PI;
}

/** Szerkezeti épség: 5 kábel, 6 véges pont, dugóból indul, különböző aljzatba fut. */
export function szerkezetEp(p: KabelPalya): boolean {
  if (!Array.isArray(p.kabelek) || p.kabelek.length !== KABELEK) return false;
  if (!Number.isInteger(p.kiemelt) || p.kiemelt < 0 || p.kiemelt >= KABELEK) return false;
  const vegek = new Set<number>();
  for (let i = 0; i < KABELEK; i++) {
    const k = p.kabelek[i];
    if (!Array.isArray(k) || k.length !== SOROK || !k.every((x) => typeof x === 'number' && Number.isFinite(x))) return false;
    if (k[0] !== helyX(i)) return false;
    if (!k.slice(1, -1).every((x) => x >= MIN_X && x <= MAX_X)) return false;
    const veg = vegAljzat(k);
    if (veg < 0) return false;
    vegek.add(veg);
  }
  return vegek.size === KABELEK;
}

export interface Geometria {
  /** Az első megsértett korlát neve; null, ha minden rendben. */
  hiba: 'szog' | 'erinto' | 'harmas' | null;
  /** Kábelenként: hány különböző másik kábelt keresztez. */
  keresztezett: number[];
}

/** Geometriai vizsgálat a vonalakon (a generátor adatait nem ismeri). */
export function geometria(p: KabelPalya): Geometria {
  const szakaszok: Szakasz[] = [];
  p.kabelek.forEach((k, kabel) => {
    const pt = pontok(k);
    for (let r = 0; r + 1 < pt.length; r++) szakaszok.push({ a: pt[r]!, b: pt[r + 1]!, kabel });
  });
  const parok = Array.from({ length: KABELEK }, () => new Set<number>());
  const metszespontok: Pont[] = [];
  let hiba: Geometria['hiba'] = null;
  for (let i = 0; i < szakaszok.length; i++) {
    for (let j = i + 1; j < szakaszok.length; j++) {
      const s = szakaszok[i]!;
      const t = szakaszok[j]!;
      if (s.kabel === t.kabel) continue;
      const m = metszes(s, t);
      if (m) {
        if (szog(s, t) < MIN_SZOG) hiba ??= 'szog';
        if (metszespontok.some((q) => hossz(kul(q, m)) < MIN_METSZES_TAV)) hiba ??= 'harmas';
        metszespontok.push(m);
        parok[s.kabel]!.add(t.kabel);
        parok[t.kabel]!.add(s.kabel);
      } else if (szakaszTav(s, t) < MIN_TAV) {
        hiba ??= 'erinto';
      }
    }
  }
  return { hiba, keresztezett: parok.map((s) => s.size) };
}

/** A helyes aljzat a kiemelt vonal végpontjából; null, ha a pálya szerkezete hibás. */
export function megold(p: KabelPalya): number | null {
  if (!szerkezetEp(p)) return null;
  const veg = vegAljzat(p.kabelek[p.kiemelt]!);
  return veg >= 0 ? veg : null;
}

export function ellenoriz(p: KabelPalya): Ellenorzes {
  const m = megold(p);
  if (m === null) {
    return { megoldhato: false, korlatonBelul: false, kezdetbenMegoldott: false, meroszamok: {} };
  }
  const g = geometria(p);
  const kereszt = g.keresztezett[p.kiemelt] ?? 0;
  return {
    megoldhato: true,
    korlatonBelul: g.hiba === null && kereszt >= MIN_KERESZTEZES && m !== p.kiemelt,
    // Választás előtt soha nincs megoldva.
    kezdetbenMegoldott: false,
    meroszamok: { keresztezes: kereszt },
    megoldas: m,
  };
}

/** A választott aljzatot a szabályok `valaszt`-ján ellenőrzi (D6). */
export function visszajatszik(p: KabelPalya, megoldas: unknown): boolean {
  return typeof megoldas === 'number' && valaszt(p, megoldas);
}

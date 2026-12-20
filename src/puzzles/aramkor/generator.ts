/**
 * Áramkör-generátor (terv 4.): véletlen önelkerülő út a + pólustól az izzón át a
 * − pólusig, 6–14 vezetékdarabbal; a többi mező véletlen egyenes/kanyar vagy üres;
 * 3–8 hurokdarab elforgatva nem egyenértékű állásba. Konstruktív: előbb az út,
 * aztán a darabok. A szűrést (pl. rövidebb kerülőhurok) az ellenőrzött generálás
 * végzi a megoldóval.
 */
import type { Vel } from '../../core/vel';
import {
  DO,
  DS,
  MAX_ROSSZ,
  MAX_VEZETEK,
  MERETEK,
  MIN_ROSSZ,
  MIN_VEZETEK,
  szemben,
  type AramkorPalya,
  type Irany,
  type Mezo,
} from './szabalyok';

/** A nem hurokbeli mezők közül ekkora eséllyel lesz üres. */
const URES_ESELY = 0.3;
const UT_LEPES_KORLAT = 3000;

const IRANYOK: readonly Irany[] = [0, 1, 2, 3];

/** Két szomszédos oldalt összekötő darab. */
function darab(be: Irany, ki: Irany): Mezo {
  if (be === szemben(ki)) return { t: 'egyenes', f: be % 2 };
  return { t: 'kanyar', f: (ki + 1) % 4 === be ? ki : be };
}

/** Önelkerülő út `a`-tól `b`-ig (mindkettő benne), a tiltott mezőt kerülve; hossza [min, max]. */
function ut(
  v: Vel,
  n: number,
  a: [number, number],
  b: [number, number],
  tiltott: [number, number],
  min: number,
  max: number,
): Array<[number, number]> | null {
  const latott = new Uint8Array(n * n);
  latott[tiltott[0] * n + tiltott[1]] = 1;
  const lista: Array<[number, number]> = [];
  let lepes = 0;
  const dfs = (s: number, o: number): boolean => {
    if (++lepes > UT_LEPES_KORLAT) return false;
    lista.push([s, o]);
    latott[s * n + o] = 1;
    if (s === b[0] && o === b[1]) {
      if (lista.length >= min) return true;
    } else if (lista.length < max) {
      for (const d of v.kever(IRANYOK)) {
        const ss = s + DS[d];
        const oo = o + DO[d];
        if (ss < 0 || oo < 0 || ss >= n || oo >= n || latott[ss * n + oo]) continue;
        if (dfs(ss, oo)) return true;
      }
    }
    lista.pop();
    latott[s * n + o] = 0;
    return false;
  };
  return dfs(a[0], a[1]) ? lista : null;
}

export function general(v: Vel): AramkorPalya {
  for (;;) {
    const n = v.valaszt(MERETEK);
    const es = v.egesz(0, n - 1);
    const eo = v.egesz(0, n - 1);
    const plusz = v.valaszt(IRANYOK);
    const minusz = v.valaszt(IRANYOK.filter((d) => d !== plusz));
    const P: [number, number] = [es + DS[plusz], eo + DO[plusz]];
    const M: [number, number] = [es + DS[minusz], eo + DO[minusz]];
    const bent = ([s, o]: [number, number]) => s >= 0 && o >= 0 && s < n && o < n;
    if (!bent(P) || !bent(M)) continue;
    // Út hossza = vezetékek + 1 izzó.
    const hurok = ut(v, n, P, M, [es, eo], MIN_VEZETEK + 1, MAX_VEZETEK + 1);
    if (!hurok) continue;

    const mezok: Mezo[][] = Array.from({ length: n }, () =>
      Array.from({ length: n }, (): Mezo => {
        if (v.szam() < URES_ESELY) return { t: 'ures' };
        return { t: v.szam() < 0.5 ? 'egyenes' : 'kanyar', f: v.egesz(0, 3) };
      }),
    );
    mezok[es]![eo] = { t: 'elem', plusz, minusz };

    const izzoIdx = v.egesz(0, hurok.length - 1);
    const vezetekek: Array<[number, number]> = [];
    hurok.forEach(([s, o], i) => {
      const elozo = i === 0 ? [es, eo] : hurok[i - 1]!;
      const kov = i === hurok.length - 1 ? [es, eo] : hurok[i + 1]!;
      const iranyTo = (c: number[]): Irany =>
        IRANYOK.find((d) => s + DS[d] === c[0] && o + DO[d] === c[1])!;
      const be = iranyTo(elozo);
      const ki = iranyTo(kov);
      if (i === izzoIdx) mezok[s]![o] = { t: 'izzo', a: be, b: ki };
      else {
        mezok[s]![o] = darab(be, ki);
        vezetekek.push([s, o]);
      }
    });

    // 3–8 hurokdarab nem egyenértékű állásba.
    const db = v.egesz(MIN_ROSSZ, Math.min(MAX_ROSSZ, vezetekek.length));
    for (const [s, o] of v.kever(vezetekek).slice(0, db)) {
      const m = mezok[s]![o] as Extract<Mezo, { t: 'egyenes' | 'kanyar' }>;
      const lepes = m.t === 'egyenes' ? v.valaszt([1, 3]) : v.egesz(1, 3);
      mezok[s]![o] = { t: m.t, f: (m.f + lepes) % 4 };
    }
    return { meret: n, mezok };
  }
}

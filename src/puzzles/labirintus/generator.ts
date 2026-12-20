/**
 * Labirintus-generátor (terv 4.): véletlenített mélységi bejárás → tökéletes labirintus;
 * a start véletlen mező, a kijárat véletlen peremmező, amelynek BFS-távolsága a starttól
 * 10–25. Ha ilyen nincs, a legtávolabbi peremmezőt adja; a szűrést az ellenőrzött generálás végzi.
 */
import type { Vel } from '../../core/vel';
import {
  BIT,
  ELLENTETES,
  ELMOZDULAS,
  IRANYOK,
  MAX_MERET,
  MAX_UT,
  MIN_MERET,
  MIN_UT,
  index,
  lep,
  peremen,
  racsonBelul,
  type LabirintusPalya,
  type Pont,
} from './szabalyok';

function tavolsagok(p: LabirintusPalya): number[] {
  const n = p.meret;
  const tav = new Array<number>(n * n).fill(-1);
  tav[index(n, p.start)] = 0;
  const sor: Pont[] = [p.start];
  for (let i = 0; i < sor.length; i++) {
    const hol = sor[i]!;
    for (const ir of IRANYOK) {
      const uj = lep(p, hol, ir);
      if (uj && tav[index(n, uj)] === -1) {
        tav[index(n, uj)] = tav[index(n, hol)]! + 1;
        sor.push(uj);
      }
    }
  }
  return tav;
}

export function general(v: Vel): LabirintusPalya {
  const n = v.egesz(MIN_MERET, MAX_MERET);
  const nyitva = new Array<number>(n * n).fill(0);
  const latott = new Array<boolean>(n * n).fill(false);
  const kezd: Pont = [v.egesz(0, n - 1), v.egesz(0, n - 1)];
  const verem: Pont[] = [kezd];
  latott[index(n, kezd)] = true;
  while (verem.length > 0) {
    const hol = verem[verem.length - 1]!;
    const lehet = IRANYOK.filter((ir) => {
      const c: Pont = [hol[0] + ELMOZDULAS[ir][0], hol[1] + ELMOZDULAS[ir][1]];
      return racsonBelul(n, c) && !latott[index(n, c)];
    });
    if (lehet.length === 0) {
      verem.pop();
      continue;
    }
    const ir = v.valaszt(lehet);
    const c: Pont = [hol[0] + ELMOZDULAS[ir][0], hol[1] + ELMOZDULAS[ir][1]];
    nyitva[index(n, hol)]! |= BIT[ir];
    nyitva[index(n, c)]! |= BIT[ELLENTETES[ir]];
    latott[index(n, c)] = true;
    verem.push(c);
  }

  const start: Pont = [v.egesz(0, n - 1), v.egesz(0, n - 1)];
  const p: LabirintusPalya = { meret: n, nyitva, start, kijarat: start };
  const tav = tavolsagok(p);
  const perem: Pont[] = [];
  for (let s = 0; s < n; s++) for (let o = 0; o < n; o++) if (peremen(n, [s, o])) perem.push([s, o]);
  const jo = perem.filter((c) => {
    const t = tav[index(n, c)]!;
    return t >= MIN_UT && t <= MAX_UT;
  });
  p.kijarat = jo.length > 0 ? v.valaszt(jo) : perem.reduce((a, b) => (tav[index(n, b)]! > tav[index(n, a)]! ? b : a));
  return p;
}

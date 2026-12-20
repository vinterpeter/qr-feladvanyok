/**
 * Fénysugár-generátor (terv 4.): véletlen méret (6–8), véletlen alkatrészek, a bemenet
 * és a kijárat két különböző peremmező. A szűrést (3–6 gombnyomás) az ellenőrzött
 * generálás végzi a megoldóval.
 */
import type { Vel } from '../../core/vel';
import { MAX_MERET, MIN_MERET, egyezik, peremen, type FenysugarPalya, type Mezo } from './szabalyok';

const SURUSEG_MIN = 0.12;
const SURUSEG_MAX = 0.22;

function peremMezok(meret: number): Mezo[] {
  const ki: Mezo[] = [];
  for (let s = 0; s < meret; s++) for (let o = 0; o < meret; o++) if (peremen(meret, [s, o])) ki.push([s, o]);
  return ki;
}

export function general(v: Vel): FenysugarPalya {
  const meret = v.egesz(MIN_MERET, MAX_MERET);
  const perem = peremMezok(meret);
  const start = v.valaszt(perem);
  let kijarat = v.valaszt(perem);
  while (egyezik(kijarat, start)) kijarat = v.valaszt(perem);

  const szabad: Mezo[] = [];
  for (let s = 0; s < meret; s++) {
    for (let o = 0; o < meret; o++) {
      const m: Mezo = [s, o];
      if (!egyezik(m, start) && !egyezik(m, kijarat)) szabad.push(m);
    }
  }
  const db = Math.round(meret * meret * (SURUSEG_MIN + v.szam() * (SURUSEG_MAX - SURUSEG_MIN)));
  const akadalyok = v
    .kever(szabad)
    .slice(0, db)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { meret, akadalyok, start, kijarat };
}

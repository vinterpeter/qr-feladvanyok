/**
 * Csak tesztben használt próba-feladvány (terv 10., U1a): 3×3 lámpa, koppintásra
 * a lámpa és a szomszédai váltanak. Cél: mind ég. Ezen próbáljuk ki a közös
 * keretet (utasítás, Új pálya, Újra, jutalom, zárolás, animáció-megszakítás).
 */
import type { Feladvany, KeretApi, Vezerlo } from '../../src/core/feladvany';
import type { Ellenorzes } from '../../src/core/general';
import { ujjlenyomat } from '../../src/core/ujjlenyomat';
import type { Vel } from '../../src/core/vel';

export interface ProbaPalya {
  lampak: boolean[]; // 9 elem, sorfolytonosan
}

export function nyom(lampak: readonly boolean[], i: number): boolean[] {
  const uj = [...lampak];
  const x = i % 3;
  const y = Math.floor(i / 3);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && nx < 3 && ny >= 0 && ny < 3) uj[ny * 3 + nx] = !uj[ny * 3 + nx];
  }
  return uj;
}

export const megoldva = (lampak: readonly boolean[]) => lampak.every(Boolean);

/** Megoldó: a 2^9 nyomáskombinációból a legkevesebb nyomásút adja. */
export function megold(lampak: readonly boolean[]): number[] | null {
  let legjobb: number[] | null = null;
  for (let maszk = 0; maszk < 512; maszk++) {
    let l = [...lampak];
    const sor: number[] = [];
    for (let i = 0; i < 9; i++) if (maszk & (1 << i)) {
      l = nyom(l, i);
      sor.push(i);
    }
    if (megoldva(l) && (legjobb === null || sor.length < legjobb.length)) legjobb = sor;
  }
  return legjobb;
}

export const probaFeladvany: Feladvany<ProbaPalya> = {
  id: 'proba',
  nev: 'Próba',
  ikon: 'proba.svg',
  utasitas: 'Kapcsold fel az összes lámpát!',
  ujraGomb: true,
  general(v: Vel): ProbaPalya {
    return { lampak: Array.from({ length: 9 }, () => v.szam() < 0.5) };
  },
  ellenoriz(p: ProbaPalya): Ellenorzes {
    const m = megold(p.lampak);
    const hossz = m?.length ?? -1;
    return {
      megoldhato: m !== null,
      korlatonBelul: hossz >= 2 && hossz <= 5,
      kezdetbenMegoldott: megoldva(p.lampak),
      meroszamok: { legrovidebb: hossz },
      megoldas: m,
    };
  },
  visszajatszik(p: ProbaPalya, megoldas: unknown): boolean {
    if (!Array.isArray(megoldas) || !megoldas.every((i) => Number.isInteger(i) && i >= 0 && i < 9)) return false;
    return megoldva(megoldas.reduce<boolean[]>((l, i: number) => nyom(l, i), [...p.lampak]));
  },
  ujjlenyomat: (p) => ujjlenyomat({ lampak: p.lampak }),
  csatol(hely: HTMLElement, p: ProbaPalya, k: KeretApi): Vezerlo {
    let lampak = [...p.lampak];
    const racs = document.createElement('div');
    racs.className = 'proba-racs';
    const gombok = lampak.map((_, i) => {
      const g = document.createElement('button');
      g.type = 'button';
      g.className = 'proba-lampa';
      g.dataset.i = String(i);
      g.addEventListener('click', () => {
        if (k.zarolva()) return;
        lampak = nyom(lampak, i);
        rajzol();
        // Rövid villanás: a keret „Új pálya”-nál megszakítja.
        g.classList.add('villan');
        const t = setTimeout(() => {
          g.classList.remove('villan');
          kesz();
        }, k.mozgasCsokkentett() ? 150 : 600);
        const kesz = k.animacio({
          megszakit: () => {
            clearTimeout(t);
            g.classList.remove('villan');
            // Tesztnyom: a megszakítás a DOM-on kívül is látszik.
            const m = document.querySelector('main')!;
            m.dataset.megszakitva = String(Number(m.dataset.megszakitva ?? '0') + 1);
          },
        });
        if (megoldva(lampak)) k.megoldva();
      });
      racs.append(g);
      return g;
    });
    function rajzol() {
      gombok.forEach((g, i) => {
        const eg = lampak[i];
        g.classList.toggle('eg', eg);
        g.textContent = eg ? '●' : '○';
        g.setAttribute('aria-label', `${i + 1}. lámpa ${eg ? 'ég' : 'nem ég'}`);
      });
      racs.dataset.allapot = lampak.map((b) => (b ? '1' : '0')).join('');
    }
    rajzol();
    hely.append(racs);
    // Tesztnyom: a régi pálya API-ja a próba-e2e számára (elavult hívás próbája).
    (window as unknown as { __PROBA_API__?: KeretApi }).__PROBA_API__ = k;
    return {
      leallit() {
        racs.remove();
      },
      ujra() {
        if (k.zarolva()) return;
        lampak = [...p.lampak];
        rajzol();
      },
    };
  },
};

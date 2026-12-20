/**
 * Közös keret (terv 3., spec „Közös” sora): utasítás + hangszóró, játéktér,
 * gombsor („Új pálya” a jobb felső sarokban, „Újra” csak kérésre a játéktér
 * alatt balra), jutalom-animáció és zárolás, mozgáscsökkentés, animációk
 * megszakítása. A pálya állapota memóriában marad, átméretezés soha nem generál
 * újra (D12).
 */
import type { AnimacioKezelo, Feladvany, KeretApi, Vezerlo } from './feladvany';
import { ujFelolvaso, type Felolvaso } from './felolvasas';
import { ellenorzottGeneralas } from './general';
import { gesztusVedelem } from './gesztus';
import { ikon, type IkonNev } from './ikonok';
import { Vel, ujMag } from './vel';

// ── Utasítás-szabályok (KH8, B10) ───────────────────────────────────────────

/** Szó = szóközzel elválasztott egység, amelyben van betű vagy számjegy. */
export function szavakSzama(s: string): number {
  return s.split(/\s+/).filter((d) => /[\p{L}\p{N}]/u.test(d)).length;
}

/** Mondat = írásjellel (. ! ?) lezárt vagy a szöveg végéig tartó, szót tartalmazó rész. */
export function mondatokSzama(s: string): number {
  return s.split(/[.!?]+/).filter((r) => /[\p{L}\p{N}]/u.test(r)).length;
}

export function utasitasMegfelel(s: string): boolean {
  const szavak = szavakSzama(s);
  return szavak > 0 && szavak <= 12 && mondatokSzama(s) <= 2 && s !== s.toLocaleUpperCase('hu');
}

// ── Előzmény (utolsó 10 ujjlenyomat; a tartós tárolót az U1b adja) ────────────

export interface Elozmeny {
  lista(id: string): readonly string[];
  hozzaad(id: string, ujjlenyomat: string): void;
}

export const ELOZMENY_MERET = 10;

export function memoriaElozmeny(): Elozmeny {
  const m = new Map<string, string[]>();
  return {
    lista: (id) => m.get(id) ?? [],
    hozzaad(id, u) {
      m.set(id, [...(m.get(id) ?? []), u].slice(-ELOZMENY_MERET));
    },
  };
}

// ── Tesztkapocs (D7): csak az oldal előtt beállított globállal, címből nem ────

interface TesztKapocs {
  mag: number;
}

function tesztKapocs(w: Window): TesztKapocs | null {
  const t = (w as unknown as { __QRF_TESZT__?: unknown }).__QRF_TESZT__;
  if (typeof t !== 'object' || t === null || Object.getPrototypeOf(t) !== Object.prototype) return null;
  const { mag, kiad } = t as { mag?: unknown; kiad?: unknown };
  if (kiad !== true || typeof mag !== 'number' || !Number.isInteger(mag) || mag < 0 || mag >= 2 ** 32) return null;
  return { mag };
}

// ── Keret ───────────────────────────────────────────────────────────────────

export const UJ_PALYA_VEDELEM_MS = 300; // B15

export interface KeretOpciok {
  /**
   * Minden „Új pálya”-nál meghívva adja a feladványt (meglepetésnél típust sorsol);
   * ugyanazt a véletlenfolyamot kapja, amelyből utána a pálya készül (tesztben a magból).
   */
  forras: (v: Vel) => Feladvany<unknown>;
  elozmeny?: Elozmeny;
  felolvaso?: Felolvaso;
  /** Ha megadott, „Másik játék” gomb jelenik meg az „Új pálya” mellett; kattintásra ez fut. */
  masikJatek?: () => void;
}

export interface KeretKezelo {
  ujPalya(): void;
  megszuntet(): void;
}

function gomb(osztaly: string, felirat: string, ikonNev: IkonNev): HTMLButtonElement {
  const g = document.createElement('button');
  g.type = 'button';
  g.className = `gomb ${osztaly}`;
  const f = document.createElement('span');
  f.className = 'gomb-felirat';
  f.textContent = felirat;
  g.append(ikon(ikonNev), f);
  return g;
}

export function inditKeret(gyoker: HTMLElement, o: KeretOpciok): KeretKezelo {
  const w = window;
  const elozmeny = o.elozmeny ?? memoriaElozmeny();
  const felolvaso = o.felolvaso ?? ujFelolvaso(w);
  const teszt = tesztKapocs(w);

  // Szerkezet
  const keret = document.createElement('div');
  keret.className = 'keret';
  const fejlec = document.createElement('header');
  fejlec.className = 'fejlec';
  const utasitas = document.createElement('p');
  utasitas.className = 'utasitas';
  const hangGomb = gomb('gomb-hang', 'Hallgasd', 'hangszoro');
  hangGomb.hidden = true;
  const ujGomb = gomb('gomb-uj', 'Új pálya', 'kever');
  const fejlecGombok = document.createElement('div');
  fejlecGombok.className = 'fejlec-gombok';
  fejlecGombok.append(hangGomb, ujGomb);
  const masikGomb = o.masikJatek ? gomb('gomb-masik', 'Másik játék', 'kocka') : null;
  if (masikGomb) fejlecGombok.append(masikGomb);
  fejlec.append(utasitas, fejlecGombok);

  const palyaTer = document.createElement('div');
  palyaTer.className = 'palya';
  const jatekter = document.createElement('div');
  jatekter.className = 'jatekter';
  jatekter.dataset.jatekter = '';
  const jutalom = document.createElement('div');
  jutalom.className = 'jutalom';
  jutalom.hidden = true;
  jutalom.setAttribute('role', 'status');
  const tabla = document.createElement('div');
  tabla.className = 'jutalom-tabla';
  const jutalomSzoveg = document.createElement('span');
  jutalomSzoveg.textContent = 'Ügyes vagy!';
  tabla.append(ikon('csillag'), jutalomSzoveg);
  jutalom.append(tabla);
  palyaTer.append(jatekter, jutalom);

  const gombsor = document.createElement('div');
  gombsor.className = 'gombsor';
  const ujraGomb = gomb('gomb-ujra', 'Újra', 'vissza');

  keret.append(fejlec, palyaTer, gombsor);
  gyoker.replaceChildren(keret);

  // Állapot
  let vezerlo: Vezerlo | null = null;
  let animaciok: AnimacioKezelo[] = [];
  let zarolt = false;
  let jutalomDb = 0;
  let generalasok = 0;
  let utolsoUj = -Infinity;

  // Mozgáscsökkentés (B5)
  const mozgasMq = w.matchMedia('(prefers-reduced-motion: reduce)');
  const mozgasFrissit = () => {
    gyoker.dataset.mozgas = mozgasMq.matches ? 'csokkentett' : 'teljes';
  };
  mozgasFrissit();
  mozgasMq.addEventListener('change', mozgasFrissit);

  // Valódi látható magasság (terv 6.)
  const vv = w.visualViewport;
  const magassagFrissit = () => {
    const m = vv?.height ?? w.innerHeight;
    document.documentElement.style.setProperty('--nezet-magassag', `${Math.round(m)}px`);
  };
  magassagFrissit();
  w.addEventListener('resize', magassagFrissit);
  vv?.addEventListener('resize', magassagFrissit);

  const gesztusLe = gesztusVedelem(jatekter);

  const leiratkozHang = felolvaso.figyel((van) => {
    hangGomb.hidden = !van;
  });
  hangGomb.hidden = !felolvaso.van();
  hangGomb.addEventListener('click', () => felolvaso.felolvas(utasitas.textContent ?? ''));

  const animaciokLeallit = () => {
    const most = animaciok;
    animaciok = [];
    for (const a of most) {
      try {
        a.megszakit();
      } catch (e) {
        console.error('[qrf] animáció megszakítása sikertelen', e);
      }
    }
  };

  /** Pályánként új API: a lecserélt pálya késői hívásai hatástalanok, és zároltnak látja magát. */
  function ujApi(): { api: KeretApi; ervenytelenit(): void } {
    let ervenyes = true;
    const api: KeretApi = {
      megoldva() {
        if (!ervenyes || zarolt) return;
        zarolt = true;
        jutalomDb++;
        gyoker.dataset.zarolt = '1';
        gyoker.dataset.jutalomDb = String(jutalomDb);
        jatekter.classList.add('zarolt');
        jutalom.hidden = false;
        tabla.classList.add('indul');
      },
      zarolva: () => !ervenyes || zarolt,
      animacio(a) {
        if (!ervenyes) {
          a.megszakit();
          return () => {};
        }
        animaciok.push(a);
        return () => {
          animaciok = animaciok.filter((x) => x !== a);
        };
      },
      mozgasCsokkentett: () => mozgasMq.matches,
    };
    return {
      api,
      ervenytelenit() {
        ervenyes = false;
      },
    };
  }
  let aktualis: ReturnType<typeof ujApi> | null = null;

  function ujPalya() {
    // Előbb generálunk, csak utána bontjuk a régi pályát: hiba esetén a régi marad.
    const vel = new Vel(teszt ? (teszt.mag + generalasok) >>> 0 : ujMag());
    let f: Feladvany<unknown>;
    let e: ReturnType<typeof ellenorzottGeneralas<unknown>>;
    try {
      f = o.forras(vel);
      e = ellenorzottGeneralas(f, vel, { tiltott: elozmeny.lista(f.id) });
    } catch (hiba) {
      console.error('[qrf] a pálya nem készült el', hiba);
      return;
    }

    animaciokLeallit();
    aktualis?.ervenytelenit();
    vezerlo?.leallit();
    vezerlo = null;
    jatekter.replaceChildren();
    zarolt = false;
    delete gyoker.dataset.zarolt;
    jatekter.classList.remove('zarolt');
    jutalom.hidden = true;
    tabla.classList.remove('indul');

    utasitas.textContent = f.utasitas;
    gyoker.dataset.tipus = f.id;
    if (f.ujraGomb) gombsor.replaceChildren(ujraGomb);
    else gombsor.replaceChildren();

    elozmeny.hozzaad(f.id, e.ujjlenyomat);
    generalasok++;
    console.info(`[qrf] generálás: ${f.id}, ${e.proba} próba, ${e.idoMs.toFixed(1)} ms`);

    aktualis = ujApi();
    vezerlo = f.csatol(jatekter, e.palya, aktualis.api);

    if (teszt) {
      (w as unknown as { __QRF__?: unknown }).__QRF__ = JSON.parse(
        JSON.stringify({
          mag: vel.mag,
          tipus: f.id,
          palya: e.palya,
          megoldas: e.ellenorzes.megoldas ?? null,
          ujjlenyomat: e.ujjlenyomat,
          generalasok,
          elozmeny: elozmeny.lista(f.id),
        }),
      );
    }
  }

  ujGomb.addEventListener('click', () => {
    const most = performance.now();
    if (most - utolsoUj < UJ_PALYA_VEDELEM_MS) return;
    utolsoUj = most;
    felolvaso.leallit();
    ujPalya();
  });
  masikGomb?.addEventListener('click', () => {
    const most = performance.now();
    if (most - utolsoUj < UJ_PALYA_VEDELEM_MS) return;
    utolsoUj = most;
    felolvaso.leallit();
    o.masikJatek?.();
  });
  ujraGomb.addEventListener('click', () => {
    if (zarolt) return;
    animaciokLeallit();
    vezerlo?.ujra?.();
  });

  ujPalya();

  return {
    ujPalya,
    megszuntet() {
      animaciokLeallit();
      aktualis?.ervenytelenit();
      vezerlo?.leallit();
      leiratkozHang();
      felolvaso.megszuntet();
      gesztusLe();
      mozgasMq.removeEventListener('change', mozgasFrissit);
      w.removeEventListener('resize', magassagFrissit);
      vv?.removeEventListener('resize', magassagFrissit);
      gyoker.replaceChildren();
    },
  };
}

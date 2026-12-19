/**
 * A Feladvany interfész (terv 3.). A nyilvántartás (9 cím → modul) az U1b-ben
 * kerül ide, statikus importokkal.
 */
import type { GeneraloForras } from './general';

export type FeladvanyId =
  | 'robot'
  | 'aramkor'
  | 'vezetek'
  | 'labirintus'
  | 'kabel'
  | 'fenysugar'
  | 'szamzar'
  | 'szokitalalo';

/** Futó animáció, amelyet az „Új pálya” megszakít. */
export interface AnimacioKezelo {
  megszakit(): void;
}

export interface KeretApi {
  /** A nézet jelzi, hogy a „Megoldva, ha” feltétel teljesült → jutalom és zárolás. */
  megoldva(): void;
  /** Igaz a megoldás után: a nézet minden bevitelt eldob. */
  zarolva(): boolean;
  /**
   * Futó animáció bejelentése; az „Új pálya” és az „Újra” megszakítja. A visszaadott
   * `kesz()`-t a nézet hívja, amikor az animáció magától lefutott: utána már nem szakítjuk meg.
   */
  animacio(a: AnimacioKezelo): () => void;
  /** prefers-reduced-motion: az animációk áttűnéssé rövidülnek (B5). */
  mozgasCsokkentett(): boolean;
}

export interface Vezerlo {
  /** Új pálya előtt: eseménykezelők levétele, saját elemek eltávolítása. */
  leallit(): void;
  /** Csak az „Újra” gombot kérő feladványnál (fenysugar, B21): vissza a kezdőállásra. */
  ujra?(): void;
}

export interface Feladvany<P> extends GeneraloForras<P> {
  /** A 'proba' csak a tesztben használt próba-feladványé. */
  id: FeladvanyId | 'proba';
  nev: string;
  /** A kártyaikon (Twemoji SVG) neve a public/ alatt; a főoldal és a nyomtatóoldal használja. */
  ikon: string;
  /** ≤ 2 mondat, ≤ 12 szó (KH8). */
  utasitas: string;
  /** Kér-e „Újra” gombot (csak a fenysugar, B21). */
  ujraGomb?: boolean;
  csatol(hely: HTMLElement, p: P, k: KeretApi): Vezerlo;
}

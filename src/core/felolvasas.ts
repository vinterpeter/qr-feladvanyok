/**
 * Felolvasás (terv D11, KH8, KH9): speechSynthesis magyar hanggal (a nyelvkód
 * hu-val kezdődik). A hangok késleltetve is betöltődhetnek, ezért újranéz:
 * a voiceschanged eseményre, 3 mp-ig 250 ms-onként, láthatóság-váltásra és az
 * első érintésre. Ha nincs magyar hang vagy felület, csendben nem elérhető.
 */

interface HangLeiro {
  lang: string;
}
interface Szintezis {
  getVoices(): HangLeiro[];
  speak(u: unknown): void;
  cancel(): void;
  addEventListener?(nev: string, cb: () => void): void;
  removeEventListener?(nev: string, cb: () => void): void;
}
type UtteranceKonstruktor = new (szoveg: string) => { lang: string; voice: unknown };
interface EsemenyCel {
  addEventListener(nev: string, cb: () => void, o?: AddEventListenerOptions): void;
  removeEventListener(nev: string, cb: () => void, o?: EventListenerOptions): void;
}

export interface FelolvasoKornyezet {
  speechSynthesis?: unknown;
  SpeechSynthesisUtterance?: unknown;
  document?: unknown;
}

export interface Felolvaso {
  /** Van-e most magyar hang. */
  van(): boolean;
  /** Értesítés a változásról; leiratkozó függvényt ad. */
  figyel(cb: (van: boolean) => void): () => void;
  /** A futó felolvasást leállítja, és elölről kezdi a szöveget (B15). */
  felolvas(szoveg: string): void;
  leallit(): void;
  /** Minden eseménykezelő és időzítő levétele. */
  megszuntet(): void;
}

export const UJRANEZES_MS = 250;
export const UJRANEZES_VEGE_MS = 3000;

export const magyarHang = (h: HangLeiro) => typeof h.lang === 'string' && /^hu([-_]|$)/i.test(h.lang);

export function ujFelolvaso(k: FelolvasoKornyezet = globalThis as FelolvasoKornyezet): Felolvaso {
  const synth = (k.speechSynthesis ?? null) as Szintezis | null;
  const Utterance = (k.SpeechSynthesisUtterance ?? null) as UtteranceKonstruktor | null;
  const doc = (k.document ?? null) as EsemenyCel | null;
  const figyelok = new Set<(van: boolean) => void>();
  let hang: HangLeiro | null = null;
  let takaritas: Array<() => void> = [];

  function keres(): HangLeiro | null {
    if (!synth || !Utterance || typeof synth.getVoices !== 'function') return null;
    try {
      return (synth.getVoices() ?? []).find(magyarHang) ?? null;
    } catch {
      return null;
    }
  }

  function ujranez() {
    const elotte = hang !== null;
    hang = keres();
    const most = hang !== null;
    if (most !== elotte) for (const cb of [...figyelok]) cb(most);
  }

  hang = keres();

  if (synth && Utterance) {
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', ujranez);
      takaritas.push(() => synth.removeEventListener?.('voiceschanged', ujranez));
    }
    const kezdet = Date.now();
    const idozito = setInterval(() => {
      ujranez();
      if (hang !== null || Date.now() - kezdet >= UJRANEZES_VEGE_MS) {
        clearInterval(idozito);
      }
    }, UJRANEZES_MS);
    takaritas.push(() => clearInterval(idozito));
    if (doc) {
      const erintes = () => {
        ujranez();
        doc.removeEventListener('pointerdown', erintes, { capture: true });
      };
      doc.addEventListener('visibilitychange', ujranez);
      doc.addEventListener('pointerdown', erintes, { capture: true, passive: true });
      takaritas.push(() => {
        doc.removeEventListener('visibilitychange', ujranez);
        doc.removeEventListener('pointerdown', erintes, { capture: true });
      });
    }
  }

  return {
    van: () => hang !== null,
    figyel(cb) {
      figyelok.add(cb);
      return () => figyelok.delete(cb);
    },
    felolvas(szoveg) {
      if (!synth || !Utterance || !hang) return;
      try {
        synth.cancel();
        const u = new Utterance(szoveg);
        u.lang = hang.lang;
        u.voice = hang;
        synth.speak(u);
      } catch {
        // A felolvasás hibája nem állíthatja meg a játékot.
      }
    },
    leallit() {
      try {
        synth?.cancel();
      } catch {
        // lásd fent
      }
    },
    megszuntet() {
      for (const t of takaritas) t();
      takaritas = [];
      figyelok.clear();
    },
  };
}

/**
 * Helyi tároló (terv D8, M10, KH14, A1, A2, B14): egyetlen kulcs, `qrf.v1` =
 * `{ v: 1, utolso: { <id>: string[] (≤ 10 ujjlenyomat) }, utolsoTipus?: <id> }`.
 * Olvasáskor séma-ellenőrzés: ismeretlen kulcs, rossz típus, túl hosszú lista vagy
 * érték → az egész eldobva, üres állapottal indul (a következő mentés felülírja).
 * Ha a localStorage nem elérhető vagy dob, memóriában fut tovább.
 */
import { ELOZMENY_MERET, type Elozmeny } from './keret';
import { FELADVANY_IDK, type FeladvanyId } from './feladvany';

export const TAROLO_KULCS = 'qrf.v1';
/** Ennél hosszabb nyers értéket nem is próbálunk értelmezni. */
export const MAX_NYERS_HOSSZ = 16_000;
const AZONOSITO = /^[0-9a-z_-]{1,64}$/;

export interface TaroloAllapot {
  v: 1;
  utolso: Partial<Record<FeladvanyId, string[]>>;
  utolsoTipus?: FeladvanyId;
}

export interface Tarolo extends Elozmeny {
  utolsoTipus(): FeladvanyId | null;
  utolsoTipusBeallit(id: FeladvanyId): void;
}

interface Tar {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const ures = (): TaroloAllapot => ({ v: 1, utolso: {} });

export const feladvanyId = (x: unknown): x is FeladvanyId =>
  typeof x === 'string' && (FELADVANY_IDK as readonly string[]).includes(x);

const simaObjektum = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && Object.getPrototypeOf(x) === Object.prototype;

/** Séma-ellenőrzés: érvényes állapot vagy null. */
export function ertelmez(nyers: string | null): TaroloAllapot | null {
  if (nyers === null || nyers.length > MAX_NYERS_HOSSZ) return null;
  let o: unknown;
  try {
    o = JSON.parse(nyers);
  } catch {
    return null;
  }
  if (!simaObjektum(o) || o.v !== 1 || !simaObjektum(o.utolso)) return null;
  if (Object.keys(o).some((k) => k !== 'v' && k !== 'utolso' && k !== 'utolsoTipus')) return null;
  if ('utolsoTipus' in o && !feladvanyId(o.utolsoTipus)) return null;
  const utolso: TaroloAllapot['utolso'] = {};
  for (const [k, lista] of Object.entries(o.utolso)) {
    if (!feladvanyId(k) || !Array.isArray(lista) || lista.length > ELOZMENY_MERET) return null;
    if (!lista.every((u) => typeof u === 'string' && AZONOSITO.test(u))) return null;
    utolso[k] = [...lista];
  }
  const a: TaroloAllapot = { v: 1, utolso };
  if (feladvanyId(o.utolsoTipus)) a.utolsoTipus = o.utolsoTipus;
  return a;
}

function elerhetoTar(w: { localStorage?: unknown } | undefined): Tar | null {
  try {
    const t = w?.localStorage as Tar | undefined;
    if (!t || typeof t.getItem !== 'function') return null;
    t.getItem(TAROLO_KULCS); // dobhat (pl. letiltott tároló)
    return t;
  } catch {
    return null;
  }
}

export function ujTarolo(w: { localStorage?: unknown } | undefined = globalThis as { localStorage?: unknown }): Tarolo {
  let tar = elerhetoTar(w);
  let allapot = ures();
  if (tar) {
    try {
      allapot = ertelmez(tar.getItem(TAROLO_KULCS)) ?? ures();
    } catch {
      tar = null;
    }
  }

  function ment() {
    if (!tar) return;
    try {
      tar.setItem(TAROLO_KULCS, JSON.stringify(allapot));
    } catch {
      tar = null; // innentől memóriában (B14)
    }
  }

  return {
    lista(id) {
      return feladvanyId(id) ? (allapot.utolso[id] ?? []) : [];
    },
    hozzaad(id, ujjlenyomat) {
      if (!feladvanyId(id) || !AZONOSITO.test(ujjlenyomat)) return;
      allapot.utolso[id] = [...(allapot.utolso[id] ?? []), ujjlenyomat].slice(-ELOZMENY_MERET);
      ment();
    },
    utolsoTipus: () => allapot.utolsoTipus ?? null,
    utolsoTipusBeallit(id) {
      if (!feladvanyId(id)) return;
      allapot.utolsoTipus = id;
      ment();
    },
  };
}

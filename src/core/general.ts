/**
 * Ellenőrzött generálás (terv 4., „A general() szerződése”):
 * - soha nem ad ki ellenőrizetlen pályát;
 * - egyetlen PRNG-folyamból dolgozik (magváltás nincs);
 * - egy pálya csak akkor elfogadott, ha a megoldó konkrét megoldását a szabályok
 *   léptetőjén visszajátszva megoldott állapot jön ki (D6);
 * - 200 sikertelen próba után figyelmeztet a kiinduló maggal;
 * - ha 900 ms alatt nincs az ismétlés-tiltáson is átmenő pálya, a már talált,
 *   minden más feltételnek megfelelőt adja ismétlés-tiltás nélkül;
 * - ha ilyen sincs, tovább keres; végtelen ciklus helyett a végső korlátnál hibát dob.
 */
import { Vel } from './vel';

export interface Ellenorzes {
  megoldhato: boolean;
  korlatonBelul: boolean;
  kezdetbenMegoldott: boolean;
  /** A megoldó mérőszámai (pl. legrövidebb megoldás hossza). */
  meroszamok: Record<string, number>;
  /** A megoldó egy konkrét megoldása (D6, D7); megoldható pályánál kötelező. */
  megoldas?: unknown;
}

export interface GeneraloForras<P> {
  id: string;
  general(v: Vel): P;
  /** A független megoldó (megoldo.ts) a szabályokból. */
  ellenoriz(p: P): Ellenorzes;
  /** A megoldást a szabalyok.ts léptetőjén visszajátssza; igaz, ha utána megoldott (D6). */
  visszajatszik(p: P, megoldas: unknown): boolean;
  ujjlenyomat(p: P): string;
}

export interface GeneralasOpciok {
  /** Az utolsó (legfeljebb 10) pálya ujjlenyomata. */
  tiltott?: Iterable<string>;
  maxProba?: number;
  idokorlatMs?: number;
  /** Ennyi próba után hibát dob (végtelen ciklus ellen). */
  vegsoKorlat?: number;
  ora?: () => number;
  figyelmeztet?: (uzenet: string, adat: Record<string, unknown>) => void;
}

export interface GeneralasEredmeny<P> {
  palya: P;
  ujjlenyomat: string;
  ellenorzes: Ellenorzes;
  proba: number;
  ismetlesTiltasNelkul: boolean;
  idoMs: number;
}

export const MAX_PROBA = 200;
export const IDOKORLAT_MS = 900;
export const VEGSO_KORLAT = 100_000;

export function elfogadhato<P>(f: GeneraloForras<P>, p: P, e: Ellenorzes): boolean {
  return (
    e.megoldhato &&
    e.korlatonBelul &&
    !e.kezdetbenMegoldott &&
    e.megoldas !== undefined &&
    e.megoldas !== null &&
    f.visszajatszik(p, e.megoldas)
  );
}

export function ellenorzottGeneralas<P>(
  f: GeneraloForras<P>,
  v: Vel,
  o: GeneralasOpciok = {},
): GeneralasEredmeny<P> {
  const tiltott = new Set(o.tiltott ?? []);
  const maxProba = o.maxProba ?? MAX_PROBA;
  const idokorlat = o.idokorlatMs ?? IDOKORLAT_MS;
  const vegso = o.vegsoKorlat ?? VEGSO_KORLAT;
  const ora = o.ora ?? (() => performance.now());
  const figyelmeztet = o.figyelmeztet ?? ((u, a) => console.warn(u, a));

  const kezdet = ora();
  let tartalek: Omit<GeneralasEredmeny<P>, 'proba' | 'idoMs'> | null = null;
  let figyelmeztetve = false;

  for (let proba = 1; proba <= vegso; proba++) {
    const palya = f.general(v);
    const ellenorzes = f.ellenoriz(palya);
    if (elfogadhato(f, palya, ellenorzes)) {
      const uj = f.ujjlenyomat(palya);
      if (!tiltott.has(uj)) {
        return { palya, ujjlenyomat: uj, ellenorzes, proba, ismetlesTiltasNelkul: false, idoMs: ora() - kezdet };
      }
      tartalek ??= { palya, ujjlenyomat: uj, ellenorzes, ismetlesTiltasNelkul: true };
    }
    const eltelt = ora() - kezdet;
    if (proba === maxProba && !figyelmeztetve) {
      figyelmeztetve = true;
      figyelmeztet(`[qrf] ${f.id}: ${maxProba} próba után sincs friss pálya`, { feladvany: f.id, mag: v.mag });
    }
    if (tartalek && eltelt >= idokorlat) {
      return { ...tartalek, proba, idoMs: eltelt };
    }
  }
  throw new Error(`[qrf] ${f.id}: ${vegso} próba után sincs megfelelő pálya (mag: ${v.mag})`);
}

/**
 * Tulajdonságteszthez: elfogadott / összes próba a megadott magokon, ismétlés-tiltás
 * nélkül (terv 4.: generátoronként mérve, 5 % alatt bukik).
 */
export function elfogadasiArany<P>(
  f: GeneraloForras<P>,
  magok: readonly number[],
): { arany: number; proba: number; elfogadott: number } {
  let proba = 0;
  let elfogadott = 0;
  for (const mag of magok) {
    const v = new Vel(mag);
    // Magonként az első elfogadottig, legfeljebb MAX_PROBA próbával.
    for (let i = 0; i < MAX_PROBA; i++) {
      proba++;
      const p = f.general(v);
      if (elfogadhato(f, p, f.ellenoriz(p))) {
        elfogadott++;
        break;
      }
    }
  }
  return { arany: proba === 0 ? 0 : elfogadott / proba, proba, elfogadott };
}

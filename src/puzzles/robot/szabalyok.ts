/**
 * Robotprogramozás szabályai (spec „Feladványok” táblázat, terv 4. `robot` sor):
 * 5×5 rács, start, cél, akadályok. A program legfeljebb 12 nyílparancs; üres
 * program nem indul. A robot lépésenként végrehajtja: célba érve megáll (megoldva);
 * ha akadály vagy a rács széle felé lépne, az a lépés elmarad és a futás véget ér;
 * ha elfogynak a parancsok. Ha a végén nincs a célon, visszaáll a startra, a
 * program megmarad. Ezt a fájlt a megoldó és a nézet is használja; DOM-ot nem érint.
 */

export const MERET = 5;
export const MAX_PROGRAM = 12;
export const MIN_AKADALY = 3;
export const MAX_AKADALY = 6;
export const MIN_UT = 4;
export const MAX_UT = 9;

export const IRANYOK = ['fel', 'le', 'bal', 'jobb'] as const;
export type Irany = (typeof IRANYOK)[number];

/** Mező: oszlop (x, balról) és sor (y, felülről), 0-tól. */
export interface Mezo {
  x: number;
  y: number;
}

export interface RobotPalya {
  start: Mezo;
  cel: Mezo;
  akadalyok: Mezo[];
}

export const ELTOLAS: Readonly<Record<Irany, Mezo>> = {
  fel: { x: 0, y: -1 },
  le: { x: 0, y: 1 },
  bal: { x: -1, y: 0 },
  jobb: { x: 1, y: 0 },
};

export const ervenyesIrany = (i: unknown): i is Irany => (IRANYOK as readonly unknown[]).includes(i);

export const racsonBelul = (m: Mezo): boolean =>
  Number.isInteger(m.x) && Number.isInteger(m.y) && m.x >= 0 && m.x < MERET && m.y >= 0 && m.y < MERET;

export const azonos = (a: Mezo, b: Mezo): boolean => a.x === b.x && a.y === b.y;

export const akadaly = (p: RobotPalya, m: Mezo): boolean => p.akadalyok.some((a) => azonos(a, m));

/** Egy lépés: a szomszéd mező, vagy null, ha akadály vagy a rács széle felé lépne. */
export function lep(p: RobotPalya, honnan: Mezo, irany: Irany): Mezo | null {
  const d = ELTOLAS[irany];
  const hova = { x: honnan.x + d.x, y: honnan.y + d.y };
  if (!racsonBelul(hova) || akadaly(p, hova)) return null;
  return hova;
}

/** Programszerkesztés: új parancs a végére (legfeljebb 12), utolsó törlése, ürítés. */
export function hozzaad(program: readonly Irany[], irany: Irany): Irany[] {
  return program.length >= MAX_PROGRAM ? [...program] : [...program, irany];
}
export const torol = (program: readonly Irany[]): Irany[] => program.slice(0, -1);
export const urit = (): Irany[] => [];

export type Eredmeny = 'cel' | 'utkozes' | 'elfogyott' | 'ures';

export interface FutasLepes {
  /** A parancs indexe a programban. */
  i: number;
  irany: Irany;
  /** Az új mező; ütközésnél a robot helyben marad (a lépés elmarad). */
  hova: Mezo;
  utkozes: boolean;
}

export interface Futas {
  eredmeny: Eredmeny;
  lepesek: FutasLepes[];
  /** Ahol a robot a futás után áll: célnál a cél, különben a start (visszaáll). */
  vege: Mezo;
}

/** A program futtatása (Indítás). Üres vagy túl hosszú program nem indul. */
export function futtat(p: RobotPalya, program: readonly Irany[]): Futas {
  if (program.length === 0 || program.length > MAX_PROGRAM) {
    return { eredmeny: 'ures', lepesek: [], vege: { ...p.start } };
  }
  let hol: Mezo = { ...p.start };
  const lepesek: FutasLepes[] = [];
  for (let i = 0; i < program.length; i++) {
    const irany = program[i]!;
    const uj = lep(p, hol, irany);
    if (!uj) {
      lepesek.push({ i, irany, hova: { ...hol }, utkozes: true });
      return { eredmeny: 'utkozes', lepesek, vege: { ...p.start } };
    }
    hol = uj;
    lepesek.push({ i, irany, hova: { ...uj }, utkozes: false });
    if (azonos(hol, p.cel)) return { eredmeny: 'cel', lepesek, vege: { ...hol } };
  }
  return { eredmeny: 'elfogyott', lepesek, vege: { ...p.start } };
}

/**
 * Kábel-generátor (terv 4.): pontsoronként véletlen, egymást nem átfedő szomszéd-
 * cserék (így a végén véletlen permutáció jön ki), a köztes pontok x-e a sáv
 * közepe körül véletlen. A kiemelt dugó véletlen. A szűrést (kiemelt a közvetlenül
 * alatta lévőbe fut, kevés keresztezés, geometriai korlátok) az ellenőrzött
 * generálás végzi a megoldóval.
 */
import type { Vel } from '../../core/vel';
import { KABELEK, SOROK, helyX, type KabelPalya } from './szabalyok';

/** Ekkora eséllyel cserél helyet két szomszédos kábel egy sávban. */
const CSERE_ESELY = 0.5;
/** A köztes pontok legnagyobb eltérése a sáv közepétől (egység). */
const REZGES = 20;

export function general(v: Vel): KabelPalya {
  // savok[s] = az s. sávban futó kábel
  const savok = Array.from({ length: KABELEK }, (_, i) => i);
  const kabelek = Array.from({ length: KABELEK }, (_, i) => [helyX(i)]);
  for (let r = 1; r < SOROK; r++) {
    for (let s = 0; s < KABELEK - 1; ) {
      if (v.szam() < CSERE_ESELY) {
        [savok[s], savok[s + 1]] = [savok[s + 1]!, savok[s]!];
        s += 2;
      } else s++;
    }
    const utolso = r === SOROK - 1;
    savok.forEach((k, s) => {
      kabelek[k]!.push(helyX(s) + (utolso ? 0 : v.egesz(-REZGES, REZGES)));
    });
  }
  return { kabelek, kiemelt: v.egesz(0, KABELEK - 1) };
}

/** A szókitaláló feladvány (terv 3.): szabályok, generátor, független megoldó, nézet. */
import type { Feladvany } from '../../core/feladvany';
import { general } from './generator';
import { ellenoriz, visszajatszik } from './megoldo';
import { csatol } from './nezet';
import type { SzokitalaloPalya } from './szabalyok';

export const szokitalalo: Feladvany<SzokitalaloPalya> = {
  id: 'szokitalalo',
  nev: 'Szókitalálás',
  ikon: 'szokitalalo.svg',
  utasitas: 'Mi van a képen? Rakd ki a szót a betűkből!',
  general,
  ellenoriz,
  visszajatszik,
  // D9: szókitalálónál az ujjlenyomat a szó azonosítója (az utolsó 10 szó nem ismétlődik).
  ujjlenyomat: (p) => p.id,
  csatol,
};

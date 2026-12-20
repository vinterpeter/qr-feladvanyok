/** A vezetékösszekötés feladvány (terv 3.): szabályok, generátor, független megoldó, nézet. */
import type { Feladvany } from '../../core/feladvany';
import { ujjlenyomat } from '../../core/ujjlenyomat';
import { general } from './generator';
import { ellenoriz, visszajatszik } from './megoldo';
import { csatol } from './nezet';
import type { VezetekPalya } from './szabalyok';

export const vezetek: Feladvany<VezetekPalya> = {
  id: 'vezetek',
  nev: 'Vezetékösszekötés',
  ikon: 'vezetek.svg',
  utasitas: 'Kösd össze vezetékkel az egyforma jeleket!',
  general,
  ellenoriz,
  visszajatszik,
  ujjlenyomat: (p) => ujjlenyomat({ meret: p.meret, parok: p.parok }),
  csatol,
};

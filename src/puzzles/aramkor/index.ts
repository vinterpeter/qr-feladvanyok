/** Az áramkör feladvány (terv 3.): szabályok, generátor, független megoldó, nézet. */
import type { Feladvany } from '../../core/feladvany';
import { ujjlenyomat } from '../../core/ujjlenyomat';
import { general } from './generator';
import { ellenoriz, visszajatszik } from './megoldo';
import { csatol } from './nezet';
import type { AramkorPalya } from './szabalyok';

export const aramkor: Feladvany<AramkorPalya> = {
  id: 'aramkor',
  nev: 'Áramkör',
  ikon: 'aramkor.svg',
  utasitas: 'Forgasd el a vezetékeket, hogy világítson a lámpa!',
  general,
  ellenoriz,
  visszajatszik,
  ujjlenyomat: (p) => ujjlenyomat({ meret: p.meret, mezok: p.mezok }),
  csatol,
};

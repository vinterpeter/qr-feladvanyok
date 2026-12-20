/** A labirintus feladvány (terv 3.): szabályok, generátor, független megoldó, nézet. */
import type { Feladvany } from '../../core/feladvany';
import { ujjlenyomat } from '../../core/ujjlenyomat';
import { general } from './generator';
import { ellenoriz, visszajatszik } from './megoldo';
import { csatol } from './nezet';
import type { LabirintusPalya } from './szabalyok';

export const labirintus: Feladvany<LabirintusPalya> = {
  id: 'labirintus',
  nev: 'Labirintus',
  ikon: 'labirintus.svg',
  utasitas: 'Vezesd az egeret a sajthoz!',
  general,
  ellenoriz,
  visszajatszik,
  ujjlenyomat: (p) => ujjlenyomat({ meret: p.meret, nyitva: p.nyitva, start: p.start, kijarat: p.kijarat }),
  csatol,
};

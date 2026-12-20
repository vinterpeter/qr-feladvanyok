/** A fénysugár feladvány (terv 3.): szabályok, generátor, független megoldó, nézet. */
import type { Feladvany } from '../../core/feladvany';
import { ujjlenyomat } from '../../core/ujjlenyomat';
import { general } from './generator';
import { ellenoriz, visszajatszik } from './megoldo';
import { csatol } from './nezet';
import type { FenysugarPalya } from './szabalyok';

export const fenysugar: Feladvany<FenysugarPalya> = {
  id: 'fenysugar',
  nev: 'Fénysugár',
  ikon: 'fenysugar.svg',
  utasitas: 'Vezesd a fényt a kijáratba! Csak ütközéskor áll meg.',
  ujraGomb: true,
  general,
  ellenoriz,
  visszajatszik,
  ujjlenyomat: (p) => ujjlenyomat({ meret: p.meret, akadalyok: p.akadalyok, start: p.start, kijarat: p.kijarat }),
  csatol,
};

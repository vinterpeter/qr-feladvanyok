/** A számzár feladvány (terv 3.): szabályok, generátor, független megoldó, nézet. */
import type { Feladvany } from '../../core/feladvany';
import { ujjlenyomat } from '../../core/ujjlenyomat';
import { general } from './generator';
import { ellenoriz, visszajatszik } from './megoldo';
import { csatol } from './nezet';
import type { SzamzarPalya } from './szabalyok';

export const szamzar: Feladvany<SzamzarPalya> = {
  id: 'szamzar',
  nev: 'Számzár',
  ikon: 'szamzar.svg',
  utasitas: 'Számold meg a nyomokat, és nyisd ki a lakatot!',
  general,
  ellenoriz,
  visszajatszik,
  ujjlenyomat: (p) => ujjlenyomat({ kod: p.kod, nyomok: p.nyomok, kezdo: p.kezdo }),
  csatol,
};

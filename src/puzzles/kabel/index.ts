/** A kábelkövetés feladvány (terv 3.): szabályok, generátor, független megoldó, nézet. */
import type { Feladvany } from '../../core/feladvany';
import { ujjlenyomat } from '../../core/ujjlenyomat';
import { general } from './generator';
import { ellenoriz, visszajatszik } from './megoldo';
import { csatol } from './nezet';
import type { KabelPalya } from './szabalyok';

export const kabel: Feladvany<KabelPalya> = {
  id: 'kabel',
  nev: 'Kábelkövetés',
  ikon: 'kabel.svg',
  utasitas: 'Kövesd a csillagos dugó kábelét! Koppints az aljzatára!',
  general,
  ellenoriz,
  visszajatszik,
  ujjlenyomat: (p) => ujjlenyomat({ kabelek: p.kabelek, kiemelt: p.kiemelt }),
  csatol,
};

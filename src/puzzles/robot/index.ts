/** A robotprogramozás feladvány (terv 3.): szabályok, generátor, független megoldó, nézet. */
import type { Feladvany } from '../../core/feladvany';
import { ujjlenyomat } from '../../core/ujjlenyomat';
import { general } from './generator';
import { ellenoriz, visszajatszik } from './megoldo';
import { csatol } from './nezet';
import type { RobotPalya } from './szabalyok';

export const robot: Feladvany<RobotPalya> = {
  id: 'robot',
  nev: 'Robotprogramozás',
  ikon: 'robot.svg',
  utasitas: 'Rakd össze a nyilakat, és vezesd a robotot a zászlóhoz!',
  general,
  ellenoriz,
  visszajatszik,
  ujjlenyomat: (p) =>
    ujjlenyomat({
      start: [p.start.x, p.start.y],
      cel: [p.cel.x, p.cel.y],
      akadalyok: p.akadalyok.map((a) => a.y * 5 + a.x).sort((a, b) => a - b),
    }),
  csatol,
};

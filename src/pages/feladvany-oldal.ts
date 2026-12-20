/**
 * Feladványoldal-héj (terv D1, 3., M1): a `<main data-feladvany="…">` alapján a
 * nyilvántartásból csatolja a feladványt a közös keretbe, a tartós tárolóval
 * (D8). A címből (útvonal, query, hash) semmit nem olvas (D2).
 *
 * Meglepetés (`meglepetes`): minden „Új pálya”-nál típust sorsol a kész típusokból,
 * az utolsó kizárásával (`utolsoTipus` a tárolóban); nincs átirányítás, a
 * `history` érintetlen.
 *
 * Ideiglenes (U1b): ha a feladvány még nincs bekötve (nyilvántartásban `null`),
 * vagy a meglepetéshez nincs kész típus, „még készül” lap jelenik meg, hivatkozás nélkül.
 */
import '../styles/alap.css';
import type { Feladvany } from '../core/feladvany';
import { inditKeret } from '../core/keret';
import { NEVEK, feladvany, keszTipusok, tipusSorsol } from '../core/nyilvantartas';
import { feladvanyId, ujTarolo } from '../core/tarolo';
import type { Vel } from '../core/vel';

const gyoker = document.querySelector<HTMLElement>('main[data-feladvany]');

function keszul(hely: HTMLElement, nev: string) {
  const doboz = document.createElement('div');
  doboz.className = 'keszul-lap';
  const h = document.createElement('h1');
  h.textContent = nev;
  const p = document.createElement('p');
  p.textContent = 'Ez a feladvány még készül.';
  doboz.append(h, p);
  hely.replaceChildren(doboz);
  hely.dataset.keszul = '1';
}

if (gyoker) {
  const id = gyoker.dataset.feladvany;
  const tarolo = ujTarolo(window);

  if (id === 'meglepetes') {
    if (keszTipusok().length === 0) {
      keszul(gyoker, 'Meglepetés');
    } else {
      inditKeret(gyoker, {
        elozmeny: tarolo,
        forras(v: Vel): Feladvany<unknown> {
          const tipus = tipusSorsol(v, keszTipusok(), tarolo.utolsoTipus());
          const f = feladvany(tipus);
          if (!tipus || !f) throw new Error('[qrf] nincs kész feladvány a meglepetéshez');
          tarolo.utolsoTipusBeallit(tipus);
          document.title = `${f.nev} – QR-feladványok`;
          return f;
        },
      });
    }
  } else if (feladvanyId(id)) {
    const f = feladvany(id);
    if (f) inditKeret(gyoker, { elozmeny: tarolo, forras: () => f });
    else keszul(gyoker, NEVEK[id]);
  }
}

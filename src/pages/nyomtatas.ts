/**
 * Nyomtatóoldal (terv 5., KH3, M1): 9 kártya 3×3-ban egy A4-es lapon. A QR mindig a
 * végleges címet kódolja (`SITE_URL`), nem a `location`-ből számoltat. A kártyaikonok
 * Twemoji-k (D10), DOMParserrel beillesztve (nincs innerHTML, nincs data-URI).
 */
import '../styles/nyomtatas.css';
import robot from '@twemoji/svg/1f916.svg?raw';
import aramkor from '@twemoji/svg/1f4a1.svg?raw';
import vezetek from '@twemoji/svg/1f50c.svg?raw';
import labirintus from '@twemoji/svg/1f9ed.svg?raw';
import kabel from '@twemoji/svg/1f9f6.svg?raw';
import fenysugar from '@twemoji/svg/1f526.svg?raw';
import szamzar from '@twemoji/svg/1f512.svg?raw';
import szokitalalo from '@twemoji/svg/1f524.svg?raw';
import meglepetes from '@twemoji/svg/1f381.svg?raw';
import { SITE_URL } from '../core/build';
import { FELADVANY_IDK, type FeladvanyId } from '../core/feladvany';
import { NEVEK } from '../core/nyilvantartas';
import { qrSvg } from '../core/qr';

type KartyaId = FeladvanyId | 'meglepetes';

const IKON: Record<KartyaId, string> = {
  robot, aramkor, vezetek, labirintus, kabel, fenysugar, szamzar, szokitalalo, meglepetes,
};

export const KARTYAK: ReadonlyArray<{ id: KartyaId; nev: string; cim: string }> = [
  ...FELADVANY_IDK.map((id) => ({ id, nev: NEVEK[id], cim: `${SITE_URL}${id}/` })),
  { id: 'meglepetes' as const, nev: 'Meglepetés', cim: `${SITE_URL}meglepetes/` },
];

function ikon(id: KartyaId): Element {
  const doc = new DOMParser().parseFromString(IKON[id], 'image/svg+xml');
  const svg = document.importNode(doc.documentElement, true);
  svg.setAttribute('class', 'kartya-ikon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  return svg;
}

const lap = document.getElementById('kartyalap');
for (const k of KARTYAK) {
  const kartya = document.createElement('div');
  kartya.className = 'kartya';
  kartya.dataset.feladvany = k.id;
  const fej = document.createElement('div');
  fej.className = 'kartya-fej';
  const nev = document.createElement('span');
  nev.className = 'kartya-nev';
  nev.textContent = k.nev;
  fej.append(ikon(k.id), nev);
  const qr = qrSvg(document, k.cim);
  qr.setAttribute('aria-label', `QR-kód: ${k.nev}`);
  kartya.append(fej, qr);
  lap?.append(kartya);
}

document.getElementById('nyomtat')?.addEventListener('click', () => window.print());

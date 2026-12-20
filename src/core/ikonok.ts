/**
 * A keret saját, egyszerű vonalas ikonjai (SVG, 24×24). Stílust csak
 * prezentációs attribútummal és osztállyal kapnak (CSP, terv 7.).
 */

const NS = 'http://www.w3.org/2000/svg';

const UTAK = {
  /** „Új pálya”: keverés, két keresztező nyíl. */
  kever: ['M3 7h4l10 10h4', 'M3 17h4l10-10h4', 'M18 4l3 3-3 3', 'M18 14l3 3-3 3'],
  /** „Másik játék”: dobókocka öt pöttyel. */
  kocka: [
    'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
    'M8 8h.01', 'M16 8h.01', 'M12 12h.01', 'M8 16h.01', 'M16 16h.01',
  ],
  /** „Újra”: visszafelé forduló nyíl. */
  vissza: ['M4 4v6h6', 'M5.6 15a8 8 0 1 0 1.9-8.3L4 10'],
  /** Felolvasás: hangszóró hanghullámokkal. */
  hangszoro: ['M4 9h4l5-4v14l-5-4H4z', 'M16.5 9a4 4 0 0 1 0 6', 'M19 6a8 8 0 0 1 0 12'],
  /** Jutalom: csillag. */
  csillag: ['M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z'],
} as const;

export type IkonNev = keyof typeof UTAK;

export function ikon(nev: IkonNev): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'ikon');
  svg.setAttribute('data-ikon', nev);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.4');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  for (const d of UTAK[nev]) {
    const ut = document.createElementNS(NS, 'path');
    ut.setAttribute('d', d);
    svg.append(ut);
  }
  return svg;
}

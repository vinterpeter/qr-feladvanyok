/**
 * Kábelkövetés nézete: egyetlen SVG. Felül 5 dugó (a kiemelt nagyobb, narancs,
 * csillaggal jelölt és lüktet), középen az egyforma színű kábelek (spec: a
 * követés a feladat), alul 5 aljzat, mindegyiken forma-ikon és szám (KH12).
 * Koppintás (Pointer Events, B17) vagy Enter/Szóköz egy aljzaton választ; rossz
 * választásnál annak az aljzatnak a kábele röviden felvillan, a helyesnél a
 * kiemelt kábel kizöldül és jön a jutalom.
 */
import './kabel.css';
import type { KeretApi, Vezerlo } from '../../core/feladvany';
import {
  KABELEK,
  MAGASSAG,
  SZELESSEG,
  aljzatKabele,
  helyX,
  pontok,
  valaszt,
  type KabelPalya,
} from './szabalyok';

const NS = 'http://www.w3.org/2000/svg';

const DUGO_FENT = 70;
const ALJZAT_LENT = 95;
const MARGO = 6;
const VILLANAS_MS = 900;

type Attr = Record<string, string | number>;

function elem<K extends keyof SVGElementTagNameMap>(nev: K, attr: Attr = {}, osztaly?: string): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, nev);
  for (const [k, v] of Object.entries(attr)) e.setAttribute(k, String(v));
  if (osztaly) e.setAttribute('class', osztaly);
  return e;
}

/** Csillag-útvonal (cx, cy) középpel. */
function csillagUt(cx: number, cy: number, r: number): string {
  const pt: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pt.push(`${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pt.join('L')}Z`;
}

/** Az aljzatok ikonjai: forma + szín + szám, így nem csak színnel különböznek. */
const IKONOK: Array<{ nev: string; ut: (cx: number, cy: number) => string; osztaly: string }> = [
  { nev: 'kör', ut: (x, y) => `M${x - 13} ${y}a13 13 0 1 0 26 0a13 13 0 1 0 -26 0Z`, osztaly: 'ikon-kor' },
  { nev: 'négyzet', ut: (x, y) => `M${x - 12} ${y - 12}h24v24h-24Z`, osztaly: 'ikon-negyzet' },
  { nev: 'háromszög', ut: (x, y) => `M${x} ${y - 14}L${x + 15} ${y + 12}H${x - 15}Z`, osztaly: 'ikon-haromszog' },
  { nev: 'csillag', ut: (x, y) => csillagUt(x, y + 1, 16), osztaly: 'ikon-csillag' },
  {
    nev: 'szív',
    ut: (x, y) =>
      `M${x} ${y + 13}C${x - 20} ${y} ${x - 14} ${y - 16} ${x} ${y - 6}C${x + 14} ${y - 16} ${x + 20} ${y} ${x} ${y + 13}Z`,
    osztaly: 'ikon-sziv',
  },
];

export function csatol(hely: HTMLElement, p: KabelPalya, k: KeretApi): Vezerlo {
  const le: Array<() => void> = [];
  const figyel = (el: EventTarget, nev: string, cb: (e: Event) => void) => {
    el.addEventListener(nev, cb);
    le.push(() => el.removeEventListener(nev, cb));
  };

  const svg = elem('svg', {
    viewBox: `${-MARGO} ${-DUGO_FENT - MARGO} ${SZELESSEG + 2 * MARGO} ${MAGASSAG + DUGO_FENT + ALJZAT_LENT + 2 * MARGO}`,
    preserveAspectRatio: 'xMidYMid meet',
    role: 'group',
    'aria-label': 'Kábelek, dugók és aljzatok',
  }, 'kabel-svg');

  // Dugók
  const dugok = elem('g', {}, 'kabel-dugok');
  for (let i = 0; i < KABELEK; i++) {
    const x = helyX(i);
    const kiemelt = i === p.kiemelt;
    const g = elem('g', {}, kiemelt ? 'kabel-dugo kiemelt' : 'kabel-dugo');
    g.dataset.i = String(i);
    if (kiemelt) {
      g.setAttribute('role', 'img');
      g.setAttribute('aria-label', 'Kiemelt dugó');
      g.append(elem('circle', { cx: x, cy: -34, r: 33 }, 'kabel-dugo-gyuru'));
    }
    const w = kiemelt ? 50 : 36;
    g.append(elem('rect', { x: x - w / 2, y: -58, width: w, height: 50, rx: 8 }, 'kabel-dugo-test'));
    g.append(elem('rect', { x: x - 7, y: -10, width: 14, height: 12 }, 'kabel-dugo-nyak'));
    if (kiemelt) g.append(elem('path', { d: csillagUt(x, -34, 17) }, 'kabel-dugo-csillag'));
    dugok.append(g);
  }

  // Kábelek: kábelenként fehér szegély + mag, így a keresztezésnél látszik, melyik fut felül.
  const kabelekG = elem('g', {}, 'kabel-kabelek');
  const magok: SVGPolylineElement[] = [];
  p.kabelek.forEach((xek, i) => {
    const pts = pontok(xek)
      .map((q) => `${q.x},${q.y}`)
      .join(' ');
    const g = elem('g', {}, 'kabel-kabel');
    g.dataset.i = String(i);
    g.append(elem('polyline', { points: pts }, 'kabel-szegely'));
    const mag = elem('polyline', { points: pts }, 'kabel-mag');
    g.append(mag);
    magok.push(mag);
    kabelekG.append(g);
  });

  // Aljzatok
  const aljzatokG = elem('g', {}, 'kabel-aljzatok');
  const aljzatok: SVGGElement[] = [];
  for (let j = 0; j < KABELEK; j++) {
    const x = helyX(j);
    const y = MAGASSAG;
    const ikon = IKONOK[j]!;
    const g = elem('g', { role: 'button', tabindex: 0, 'aria-label': `${j + 1}. aljzat, ${ikon.nev}` }, 'kabel-aljzat');
    g.dataset.i = String(j);
    g.append(elem('rect', { x: x - 48, y: y - 4, width: 96, height: ALJZAT_LENT + 4 }, 'kabel-talalat'));
    g.append(elem('rect', { x: x - 9, y: y, width: 18, height: 10 }, 'kabel-aljzat-nyak'));
    g.append(elem('rect', { x: x - 40, y: y + 8, width: 80, height: 80, rx: 14 }, 'kabel-aljzat-test'));
    g.append(elem('path', { d: ikon.ut(x, y + 32) }, `kabel-aljzat-ikon ${ikon.osztaly}`));
    const szam = elem('text', { x, y: y + 78, 'text-anchor': 'middle' }, 'kabel-aljzat-szam');
    szam.textContent = String(j + 1);
    g.append(szam);
    aljzatok.push(g);
    aljzatokG.append(g);
  }

  svg.append(kabelekG, dugok, aljzatokG);
  hely.append(svg);

  // Felvillanás: egyszerre egy; az „Új pálya” megszakítja.
  let villanasVege: (() => void) | null = null;
  const villanasLeallit = () => {
    villanasVege?.();
    villanasVege = null;
  };
  function villant(kabel: number) {
    villanasLeallit();
    const mag = magok[kabel];
    if (!mag) return;
    const csoport = mag.parentNode as SVGGElement;
    // A felvillanó kábel kerüljön felülre, hogy végig látsszon.
    const elozo = csoport.nextSibling;
    kabelekG.append(csoport);
    void mag.getBoundingClientRect();
    mag.classList.add('villan');
    hely.dataset.villan = String(kabel);
    const vissza = () => {
      mag.classList.remove('villan');
      delete hely.dataset.villan;
      if (csoport.parentNode === kabelekG) kabelekG.insertBefore(csoport, elozo);
    };
    const kesz = k.animacio({ megszakit: vissza });
    const idozito = window.setTimeout(villanasLeallit, VILLANAS_MS);
    villanasVege = () => {
      window.clearTimeout(idozito);
      vissza();
      kesz();
    };
  }

  function valasztas(j: number) {
    if (k.zarolva()) return;
    if (valaszt(p, j)) {
      villanasLeallit();
      aljzatok[j]!.classList.add('jo');
      const mag = magok[p.kiemelt]!;
      kabelekG.append(mag.parentNode as SVGGElement);
      mag.classList.add('megoldott');
      k.megoldva();
      return;
    }
    hely.dataset.probak = String(Number(hely.dataset.probak ?? '0') + 1);
    const kabel = aljzatKabele(p, j);
    if (kabel >= 0) villant(kabel);
  }

  // Pointer Events (B17): a lenyomás és a felengedés ugyanazon az aljzaton legyen.
  let lenyomott: number | null = null;
  aljzatok.forEach((g, j) => {
    figyel(g, 'pointerdown', () => {
      lenyomott = j;
    });
    figyel(g, 'pointerup', () => {
      if (lenyomott === j) valasztas(j);
      lenyomott = null;
    });
    figyel(g, 'keydown', (e) => {
      const kb = e as KeyboardEvent;
      if (kb.key === 'Enter' || kb.key === ' ') {
        kb.preventDefault();
        valasztas(j);
      }
    });
  });
  figyel(svg, 'pointercancel', () => {
    lenyomott = null;
  });

  return {
    leallit() {
      villanasLeallit();
      for (const f of le) f();
      svg.remove();
      delete hely.dataset.probak;
      delete hely.dataset.villan;
    },
  };
}

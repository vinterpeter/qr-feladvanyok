/**
 * Fénysugár nézete: nyák-rajzolatú rács (SVG) alkatrészekkel, a fénypont a bemeneten,
 * a kijárat a peremen. Négy irány-gomb a játéktérben (≥ 48 px): a fény az ütközésig
 * csúszik, a megtett út világító csíkként marad. Csúszás közben az irány-gombok
 * hatástalanok; az „Újra” és az „Új pálya” megszakít (B7). Az „Újra” a startra tesz (B21).
 * Stílus csak osztállyal és SVG prezentációs attribútummal (CSP).
 */
import './fenysugar.css';
import type { KeretApi, Vezerlo } from '../../core/feladvany';
import {
  ELTOLAS,
  IRANYOK,
  akadalyHalmaz,
  csuszik,
  megoldott,
  oldal,
  type FenysugarPalya,
  type Irany,
  type Mezo,
} from './szabalyok';

const NS = 'http://www.w3.org/2000/svg';
/** Csúszási sebesség: mező / másodperc. */
const SEBESSEG = 11;

function svgElem<K extends keyof SVGElementTagNameMap>(nev: K, attr: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, nev);
  for (const [k, v] of Object.entries(attr)) el.setAttribute(k, String(v));
  return el;
}

function vonalIkon(utak: string[], osztaly: string): SVGSVGElement {
  const svg = svgElem('svg', {
    viewBox: '0 0 24 24',
    class: osztaly,
    'aria-hidden': 'true',
    focusable: 'false',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 3.2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
  for (const d of utak) svg.append(svgElem('path', { d }));
  return svg;
}

const NYIL: Record<Irany, string[]> = {
  fel: ['M12 20V5', 'M5 11l7-7 7 7'],
  le: ['M12 4v15', 'M5 13l7 7 7-7'],
  bal: ['M20 12H5', 'M11 5l-7 7 7 7'],
  jobb: ['M4 12h15', 'M13 5l7 7-7 7'],
};

const IRANY_NEV: Record<Irany, string> = { fel: 'Fel', le: 'Le', bal: 'Balra', jobb: 'Jobbra' };

const BILLENTYU: Record<string, Irany> = { ArrowUp: 'fel', ArrowDown: 'le', ArrowLeft: 'bal', ArrowRight: 'jobb' };

/** A mező közepe a rajz koordinátáiban. */
const kozep = (m: Mezo): [number, number] => [m[1] + 0.5, m[0] + 0.5];

/** Peremjel (bemenet/kijárat) helye: a mező közepétől fél mezőnyire kifelé. */
function kint(m: Mezo, o: Irany, tav: number): [number, number] {
  const [x, y] = kozep(m);
  const [ds, do_] = ELTOLAS[o];
  return [x + do_ * tav, y + ds * tav];
}

/** Alkatrész-rajz: ellenállás, chip vagy kondenzátor (a helyéből, determinisztikusan). */
function alkatresz(m: Mezo): SVGGElement {
  const g = svgElem('g', { class: 'feny-alkatresz' });
  const [x, y] = [m[1], m[0]];
  const fajta = (m[0] * 7 + m[1] * 3) % 3;
  if (fajta === 0) {
    // Chip: fekete tok lábakkal.
    for (let i = 0; i < 3; i++) {
      const lx = x + 0.25 + i * 0.25;
      g.append(svgElem('rect', { x: lx - 0.05, y: y + 0.06, width: 0.1, height: 0.88, fill: '#cbd5e1' }));
    }
    g.append(svgElem('rect', { x: x + 0.14, y: y + 0.18, width: 0.72, height: 0.64, rx: 0.06, fill: '#1f2430' }));
    g.append(svgElem('circle', { cx: x + 0.27, cy: y + 0.31, r: 0.05, fill: '#5b6472' }));
  } else if (fajta === 1) {
    // Ellenállás: bézs test színes gyűrűkkel.
    g.append(svgElem('rect', { x: x + 0.04, y: y + 0.46, width: 0.92, height: 0.08, fill: '#cbd5e1' }));
    g.append(svgElem('rect', { x: x + 0.16, y: y + 0.27, width: 0.68, height: 0.46, rx: 0.18, fill: '#e8c590', stroke: '#8a5a00', 'stroke-width': 0.04 }));
    const szinek = ['#9a3d00', '#1f2430', '#b91c1c'];
    szinek.forEach((sz, i) => g.append(svgElem('rect', { x: x + 0.3 + i * 0.14, y: y + 0.28, width: 0.07, height: 0.44, fill: sz })));
  } else {
    // Kondenzátor: kék henger.
    g.append(svgElem('rect', { x: x + 0.36, y: y + 0.7, width: 0.06, height: 0.24, fill: '#cbd5e1' }));
    g.append(svgElem('rect', { x: x + 0.58, y: y + 0.7, width: 0.06, height: 0.24, fill: '#cbd5e1' }));
    g.append(svgElem('rect', { x: x + 0.2, y: y + 0.1, width: 0.6, height: 0.66, rx: 0.12, fill: '#1b4f9c', stroke: '#0f2f5f', 'stroke-width': 0.04 }));
    g.append(svgElem('rect', { x: x + 0.62, y: y + 0.14, width: 0.1, height: 0.58, fill: '#93c5fd' }));
  }
  return g;
}

export function csatol(hely: HTMLElement, p: FenysugarPalya, k: KeretApi): Vezerlo {
  const n = p.meret;
  const akadaly = akadalyHalmaz(p);
  const le: Array<() => void> = [];
  const figyel = (el: EventTarget, nev: string, cb: EventListener) => {
    el.addEventListener(nev, cb);
    le.push(() => el.removeEventListener(nev, cb));
  };

  let hol: Mezo = [...p.start] as Mezo;
  /** A csík töréspontjai (megállási helyek) a starttal kezdve. */
  let pontok: Mezo[] = [hol];
  let lepesek = 0;

  // ── Rajz ────────────────────────────────────────────────────────────────
  const doboz = document.createElement('div');
  doboz.className = 'feny-doboz';

  const m = 0.75;
  const tabla = svgElem('svg', {
    viewBox: `${-m} ${-m} ${n + 2 * m} ${n + 2 * m}`,
    class: 'feny-tabla',
    role: 'img',
    'aria-label': `Nyák ${n}×${n} mezővel`,
  });
  tabla.append(svgElem('rect', { x: -m, y: -m, width: n + 2 * m, height: n + 2 * m, rx: 0.4, fill: '#0f3d22' }));
  tabla.append(svgElem('rect', { x: 0, y: 0, width: n, height: n, rx: 0.1, fill: '#166534', stroke: '#c9a227', 'stroke-width': 0.05 }));
  const racs = svgElem('g', { stroke: '#2f855a', 'stroke-width': 0.03 });
  for (let i = 1; i < n; i++) {
    racs.append(svgElem('line', { x1: i, y1: 0, x2: i, y2: n }));
    racs.append(svgElem('line', { x1: 0, y1: i, x2: n, y2: i }));
  }
  tabla.append(racs);
  const forraszok = svgElem('g', { fill: '#c9a227', opacity: 0.55 });
  for (let s = 0; s < n; s++) for (let o = 0; o < n; o++) {
    if (!akadaly.has(`${s},${o}`)) forraszok.append(svgElem('circle', { cx: o + 0.5, cy: s + 0.5, r: 0.07 }));
  }
  tabla.append(forraszok);

  // Kijárat: zöld mező és egy kapu a peremen kívül.
  const kiOldal = oldal(n, p.kijarat);
  const kijarat = svgElem('g', { class: 'feny-kijarat' });
  kijarat.append(svgElem('rect', { x: p.kijarat[1] + 0.06, y: p.kijarat[0] + 0.06, width: 0.88, height: 0.88, rx: 0.14, fill: '#86efac', stroke: '#14532d', 'stroke-width': 0.06 }));
  const [kx, ky] = kint(p.kijarat, kiOldal, 0.85);
  const fuggoleges = kiOldal === 'bal' || kiOldal === 'jobb';
  kijarat.append(
    svgElem('rect', {
      x: kx - (fuggoleges ? 0.25 : 0.45),
      y: ky - (fuggoleges ? 0.45 : 0.25),
      width: fuggoleges ? 0.5 : 0.9,
      height: fuggoleges ? 0.9 : 0.5,
      rx: 0.1,
      fill: '#22c55e',
      stroke: '#ffffff',
      'stroke-width': 0.06,
    }),
  );
  const [cx0, cy0] = kozep(p.kijarat);
  kijarat.append(svgElem('circle', { cx: cx0, cy: cy0, r: 0.22, fill: 'none', stroke: '#14532d', 'stroke-width': 0.08 }));
  tabla.append(kijarat);

  // Bemenet: lámpa a peremen kívül.
  const beOldal = oldal(n, p.start);
  const [bx, by] = kint(p.start, beOldal, 0.85);
  const bemenet = svgElem('g', { class: 'feny-bemenet' });
  bemenet.append(svgElem('circle', { cx: bx, cy: by, r: 0.3, fill: '#facc15', stroke: '#ffffff', 'stroke-width': 0.06 }));
  bemenet.append(svgElem('circle', { cx: bx, cy: by, r: 0.12, fill: '#fff7cc' }));
  tabla.append(bemenet);

  for (const a of p.akadalyok) tabla.append(alkatresz(a));

  // Világító csík: széles áttetsző fény + vékony mag.
  const csikFeny = svgElem('polyline', { class: 'feny-csik-feny', fill: 'none', stroke: '#fde047', 'stroke-width': 0.4, 'stroke-opacity': 0.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const csik = svgElem('polyline', { class: 'feny-csik', fill: 'none', stroke: '#fffbe6', 'stroke-width': 0.13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const fenyHalo = svgElem('circle', { r: 0.42, fill: '#fde047', opacity: 0.45 });
  const fenyPont = svgElem('circle', { class: 'feny-pont', r: 0.27, fill: '#fffbe6', stroke: '#facc15', 'stroke-width': 0.08 });
  tabla.append(csikFeny, csik, fenyHalo, fenyPont);

  // Irány-gombok keresztben.
  const pad = document.createElement('div');
  pad.className = 'feny-pad';
  for (const irany of IRANYOK) {
    const g = document.createElement('button');
    g.type = 'button';
    g.className = `feny-irany feny-${irany}`;
    g.dataset.irany = irany;
    g.setAttribute('aria-label', IRANY_NEV[irany]);
    g.append(vonalIkon(NYIL[irany], 'feny-nyil'));
    figyel(g, 'click', () => lep(irany));
    pad.append(g);
  }
  const padKozep = document.createElement('div');
  padKozep.className = 'feny-pad-kozep';
  padKozep.setAttribute('aria-hidden', 'true');
  padKozep.append(svgElem('svg', { viewBox: '0 0 24 24', class: 'feny-nyil' }));
  padKozep.firstElementChild!.append(svgElem('circle', { cx: 12, cy: 12, r: 7, fill: '#facc15', stroke: '#8a5a00', 'stroke-width': 1.5 }));
  pad.append(padKozep);

  doboz.append(tabla, pad);
  hely.append(doboz);

  function rajzol(vege?: [number, number]) {
    const pts = pontok.map(kozep);
    if (vege) pts.push(vege);
    const szoveg = pts.map(([x, y]) => `${x},${y}`).join(' ');
    csik.setAttribute('points', szoveg);
    csikFeny.setAttribute('points', szoveg);
    const [x, y] = vege ?? kozep(hol);
    for (const c of [fenyPont, fenyHalo]) {
      c.setAttribute('cx', String(x));
      c.setAttribute('cy', String(y));
    }
    hely.dataset.allas = `${hol[0]},${hol[1]}`;
    hely.dataset.lepesek = String(lepesek);
  }
  rajzol();

  // ── Csúszás ─────────────────────────────────────────────────────────────
  let futo: { megszakit(): void } | null = null;

  function lep(irany: Irany) {
    if (k.zarolva() || futo) return;
    const { cel, ut } = csuszik(p, hol, irany, akadaly);
    if (ut.length === 0) return;
    lepesek++;
    const honnan = hol;
    const befejez = () => {
      hol = cel;
      pontok = [...pontok, cel];
      rajzol();
    };

    if (k.mozgasCsokkentett()) {
      befejez();
      if (megoldott(p, hol)) k.megoldva();
      return;
    }

    const [x0, y0] = kozep(honnan);
    const [ds, do_] = ELTOLAS[irany];
    const hossz = ut.length;
    const kezdet = performance.now();
    let keret = 0;
    hely.dataset.csuszik = '1';
    doboz.dataset.csuszik = '1';
    const leallit = () => {
      cancelAnimationFrame(keret);
      futo = null;
      delete hely.dataset.csuszik;
      delete doboz.dataset.csuszik;
    };
    const megszakit = () => {
      leallit();
      befejez();
    };
    futo = { megszakit };
    const kesz = k.animacio({ megszakit });
    const lepes = (most: number) => {
      const d = Math.min(hossz, ((most - kezdet) / 1000) * SEBESSEG);
      if (d >= hossz) {
        leallit();
        kesz();
        befejez();
        if (megoldott(p, hol)) k.megoldva();
        return;
      }
      rajzol([x0 + do_ * d, y0 + ds * d]);
      keret = requestAnimationFrame(lepes);
    };
    keret = requestAnimationFrame(lepes);
  }

  figyel(window, 'keydown', (e) => {
    const irany = BILLENTYU[(e as KeyboardEvent).key];
    if (!irany) return;
    e.preventDefault();
    lep(irany);
  });

  return {
    ujra() {
      futo?.megszakit();
      hol = [...p.start] as Mezo;
      pontok = [hol];
      lepesek = 0;
      rajzol();
    },
    leallit() {
      futo?.megszakit();
      for (const f of le) f();
      doboz.remove();
      delete hely.dataset.allas;
      delete hely.dataset.lepesek;
      delete hely.dataset.csuszik;
    },
  };
}

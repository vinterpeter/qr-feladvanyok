/**
 * Labirintus nézete: négyzetes rács SVG-ben, egér-figura és sajt a kijáraton (a külső
 * falon rés). Mozgatás a játéktérben lévő nyílgombokkal (≥ 48 px), a nyílbillentyűkkel,
 * vagy húzással a labirintuson (Pointer Events, B17): minden egy mezőnyi elmozdulás egy
 * lépés; gyors húzásnál a köztes lépések sorban jönnek, átlósnál a nagyobb tengely
 * számít, falnál megáll (B16). A kijáratra érve: k.megoldva().
 */
import './labirintus.css';
import type { KeretApi, Vezerlo } from '../../core/feladvany';
import eger from '@twemoji/svg/1f42d.svg?raw';
import sajt from '@twemoji/svg/1f9c0.svg?raw';
import { IRANYOK, celban, kijaratOldal, lep, type Irany, type LabirintusPalya, type Pont } from './szabalyok';

const NS = 'http://www.w3.org/2000/svg';
/** Egy mező mérete SVG-egységben. */
const M = 10;

function twemoji(forras: string, osztaly: string): SVGSVGElement {
  const doc = new DOMParser().parseFromString(forras, 'image/svg+xml');
  const svg = document.importNode(doc.documentElement, true) as unknown as SVGSVGElement;
  svg.setAttribute('class', osztaly);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('x', '1.2');
  svg.setAttribute('y', '1.2');
  svg.setAttribute('width', String(M - 2.4));
  svg.setAttribute('height', String(M - 2.4));
  return svg;
}

function elem<K extends keyof SVGElementTagNameMap>(nev: K, attr: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, nev);
  for (const [k, v] of Object.entries(attr)) el.setAttribute(k, String(v));
  return el;
}

const NYIL_UT: Record<Irany, string> = {
  fel: 'M5 15l7-7 7 7',
  le: 'M5 9l7 7 7-7',
  bal: 'M15 5l-7 7 7 7',
  jobb: 'M9 5l7 7-7 7',
};

const NYIL_NEV: Record<Irany, string> = { fel: 'Fel', le: 'Le', bal: 'Balra', jobb: 'Jobbra' };

const BILLENTYU: Record<string, Irany> = { ArrowUp: 'fel', ArrowDown: 'le', ArrowLeft: 'bal', ArrowRight: 'jobb' };

function nyilIkon(ir: Irany): SVGSVGElement {
  const svg = elem('svg', {
    viewBox: '0 0 24 24',
    class: 'lab-nyil-ikon',
    'aria-hidden': 'true',
    focusable: 'false',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 3.2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
  svg.append(elem('path', { d: NYIL_UT[ir] }));
  return svg;
}

/** A falak egyetlen path-ként; a külső falon a kijárat oldalán rés marad. */
function falUt(p: LabirintusPalya): string {
  const n = p.meret;
  const d: string[] = [];
  const szakasz = (x1: number, y1: number, x2: number, y2: number) => d.push(`M${x1} ${y1}L${x2} ${y2}`);
  const [ks, ko] = p.kijarat;
  const resOldal = kijaratOldal(p);
  for (let s = 0; s < n; s++) {
    for (let o = 0; o < n; o++) {
      const x = o * M;
      const y = s * M;
      const kij = s === ks && o === ko;
      if (lep(p, [s, o], 'jobb') === null && !(kij && resOldal === 'jobb')) szakasz(x + M, y, x + M, y + M);
      if (lep(p, [s, o], 'le') === null && !(kij && resOldal === 'le')) szakasz(x, y + M, x + M, y + M);
      if (o === 0 && !(kij && resOldal === 'bal')) szakasz(x, y, x, y + M);
      if (s === 0 && !(kij && resOldal === 'fel')) szakasz(x, y, x + M, y);
    }
  }
  return d.join('');
}

export function csatol(hely: HTMLElement, p: LabirintusPalya, k: KeretApi): Vezerlo {
  const n = p.meret;
  let hol: Pont = [p.start[0], p.start[1]];
  let lepesek = 0;
  const le: Array<() => void> = [];
  const figyel = (el: EventTarget, nev: string, cb: EventListener) => {
    el.addEventListener(nev, cb);
    le.push(() => el.removeEventListener(nev, cb));
  };

  const doboz = document.createElement('div');
  doboz.className = 'lab-doboz';

  const terkep = elem('svg', {
    viewBox: `-1.5 -1.5 ${n * M + 3} ${n * M + 3}`,
    class: 'lab-terkep',
    role: 'img',
    'aria-label': `Labirintus, ${n}-szer ${n} mező`,
  });
  terkep.dataset.meret = String(n);
  terkep.append(elem('rect', { x: 0, y: 0, width: n * M, height: n * M, fill: '#fffdf5' }));
  const [ks, ko] = p.kijarat;
  terkep.append(elem('rect', { x: ko * M, y: ks * M, width: M, height: M, fill: '#c9f2cf', class: 'lab-kijarat' }));
  const sajtG = elem('g', { transform: `translate(${ko * M} ${ks * M})` });
  sajtG.append(twemoji(sajt, 'lab-sajt'));
  terkep.append(sajtG);
  terkep.append(
    elem('path', {
      d: falUt(p),
      fill: 'none',
      stroke: '#1f2430',
      'stroke-width': 1.4,
      'stroke-linecap': 'round',
      class: 'lab-fal',
    }),
  );
  const figura = elem('g', { class: 'lab-figura' });
  figura.append(twemoji(eger, 'lab-eger'));
  terkep.append(figura);

  const nyilak = document.createElement('div');
  nyilak.className = 'lab-nyilak';
  for (const ir of IRANYOK) {
    const g = document.createElement('button');
    g.type = 'button';
    g.className = `lab-nyil lab-nyil-${ir}`;
    g.dataset.irany = ir;
    g.setAttribute('aria-label', NYIL_NEV[ir]);
    g.append(nyilIkon(ir));
    nyilak.append(g);
    figyel(g, 'click', () => {
      mozog(ir);
    });
  }

  doboz.append(terkep, nyilak);
  hely.append(doboz);

  function rajzol() {
    figura.style.transform = `translate(${hol[1] * M}px, ${hol[0] * M}px)`;
    hely.dataset.pozicio = `${hol[0]},${hol[1]}`;
    hely.dataset.lepesek = String(lepesek);
  }
  rajzol();

  /** Egy lépés a szabályok szerint; hamis, ha fal vagy perem állja útját. */
  function mozog(ir: Irany): boolean {
    if (k.zarolva()) return false;
    const uj = lep(p, hol, ir);
    if (!uj) return false;
    hol = uj;
    lepesek++;
    rajzol();
    if (celban(p, hol)) k.megoldva();
    return true;
  }

  // Húzás (B16): a horgonytól mért elmozdulás minden mezőnyi része egy lépés.
  let huzas: { id: number; x: number; y: number } | null = null;
  figyel(terkep, 'pointerdown', ((e: PointerEvent) => {
    if (!e.isPrimary || k.zarolva()) return;
    huzas = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try {
      terkep.setPointerCapture(e.pointerId);
    } catch {
      /* nem minden környezet támogatja */
    }
    e.preventDefault();
  }) as EventListener);
  figyel(terkep, 'pointermove', ((e: PointerEvent) => {
    if (!huzas || e.pointerId !== huzas.id) return;
    const r = terkep.getBoundingClientRect();
    const mezo = (r.width / (n * M + 3)) * M;
    if (mezo <= 0) return;
    for (let vedo = 0; vedo < 4 * n; vedo++) {
      const dx = e.clientX - huzas.x;
      const dy = e.clientY - huzas.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < mezo) break;
      const vizszintes = Math.abs(dx) >= Math.abs(dy);
      const ir: Irany = vizszintes ? (dx > 0 ? 'jobb' : 'bal') : dy > 0 ? 'le' : 'fel';
      if (mozog(ir)) {
        if (vizszintes) huzas.x += Math.sign(dx) * mezo;
        else huzas.y += Math.sign(dy) * mezo;
      } else {
        // Falnál megáll: az elmozdulást ezen a tengelyen elnyeljük.
        if (vizszintes) huzas.x = e.clientX;
        else huzas.y = e.clientY;
        if (k.zarolva()) break;
      }
    }
  }) as EventListener);
  const vege = ((e: PointerEvent) => {
    if (huzas && e.pointerId === huzas.id) huzas = null;
  }) as EventListener;
  figyel(terkep, 'pointerup', vege);
  figyel(terkep, 'pointercancel', vege);
  figyel(terkep, 'lostpointercapture', vege);

  figyel(document, 'keydown', ((e: KeyboardEvent) => {
    const ir = BILLENTYU[e.key];
    if (!ir) return;
    e.preventDefault();
    mozog(ir);
  }) as EventListener);

  return {
    leallit() {
      for (const f of le) f();
      doboz.remove();
      delete hely.dataset.pozicio;
      delete hely.dataset.lepesek;
    },
  };
}

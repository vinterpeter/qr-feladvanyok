/**
 * Vezetékösszekötés nézete: 5×5 rács egy SVG-ben, a végpontok színnel, számmal
 * és formával (nem csak szín). Húzás Pointer Events-szel (B17, egér és érintés is):
 * a mezőt rácsmatekkal számoljuk a pointer helyéből, gyors húzásnál a köztes
 * mezőket sorban lépjük (a nagyobb elmozdulás tengelye mentén).
 */
import './vezetek.css';
import type { KeretApi, Vezerlo } from '../../core/feladvany';
import {
  MERET,
  kezd,
  lep,
  megoldott,
  osszekotve,
  oszlop,
  sor,
  uresVezetekek,
  type VezetekPalya,
  type Vezetekek,
} from './szabalyok';

const NS = 'http://www.w3.org/2000/svg';

/** Páronként: szín (kontrasztos), forma, név (felolvasáshoz). */
const PAROK = [
  { szin: '#c81e1e', forma: 'kor', nev: 'piros kör' },
  { szin: '#1d4ed8', forma: 'negyzet', nev: 'kék négyzet' },
  { szin: '#15803d', forma: 'haromszog', nev: 'zöld háromszög' },
  { szin: '#7e22ce', forma: 'rombusz', nev: 'lila rombusz' },
] as const;

function svgElem<K extends keyof SVGElementTagNameMap>(nev: K, attr: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, nev);
  for (const [k, v] of Object.entries(attr)) el.setAttribute(k, String(v));
  return el;
}

const kozep = (c: number) => ({ x: oszlop(c) + 0.5, y: sor(c) + 0.5 });

function formaElem(forma: (typeof PAROK)[number]['forma'], x: number, y: number, szin: string): SVGElement {
  const kozos = { fill: szin, stroke: '#1f2430', 'stroke-width': 0.05, class: 'vez-forma' };
  switch (forma) {
    case 'kor':
      return svgElem('circle', { cx: x, cy: y, r: 0.36, ...kozos });
    case 'negyzet':
      return svgElem('rect', { x: x - 0.32, y: y - 0.32, width: 0.64, height: 0.64, rx: 0.06, ...kozos });
    case 'haromszog':
      return svgElem('polygon', { points: `${x},${y - 0.4} ${x + 0.4},${y + 0.3} ${x - 0.4},${y + 0.3}`, ...kozos });
    case 'rombusz':
      return svgElem('polygon', { points: `${x},${y - 0.42} ${x + 0.42},${y} ${x},${y + 0.42} ${x - 0.42},${y}`, ...kozos });
  }
}

export function csatol(hely: HTMLElement, p: VezetekPalya, k: KeretApi): Vezerlo {
  let v: Vezetekek = uresVezetekek(p);
  const le: Array<() => void> = [];
  const figyel = (el: EventTarget, nev: string, cb: EventListener) => {
    el.addEventListener(nev, cb);
    le.push(() => el.removeEventListener(nev, cb));
  };

  const tabla = svgElem('svg', { viewBox: `0 0 ${MERET} ${MERET}`, class: 'vez-tabla', role: 'img' });
  tabla.setAttribute('aria-label', `${p.parok.length} pár jel, kösd össze az egyformákat`);

  const mezok = svgElem('g', { class: 'vez-mezok' });
  for (let c = 0; c < MERET * MERET; c++) {
    mezok.append(
      svgElem('rect', {
        x: oszlop(c) + 0.03,
        y: sor(c) + 0.03,
        width: 0.94,
        height: 0.94,
        rx: 0.1,
        class: 'vez-mezo',
        'data-cella': c,
      }),
    );
  }

  const vezetekRetek = svgElem('g', { class: 'vez-vezetekek' });
  const vonalak = p.parok.map((_, i) => {
    const vonal = svgElem('polyline', {
      class: 'vez-vonal',
      stroke: PAROK[i]!.szin,
      'stroke-width': 0.34,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      fill: 'none',
      'data-par': i,
    });
    vezetekRetek.append(vonal);
    return vonal;
  });

  const vegpontok = svgElem('g', { class: 'vez-vegpontok' });
  const vegpontCsoportok: SVGGElement[][] = p.parok.map((par, i) =>
    par.map((c) => {
      const { x, y } = kozep(c);
      const g = svgElem('g', { class: 'vez-vegpont', 'data-par': i, 'data-cella': c });
      const t = svgElem('text', {
        x,
        y: y + (PAROK[i]!.forma === 'haromszog' ? 0.1 : 0.02),
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        'font-size': 0.42,
        'font-weight': 800,
        fill: '#ffffff',
        class: 'vez-szam',
      });
      t.textContent = String(i + 1);
      const cim = svgElem('title', {});
      cim.textContent = `${i + 1}. ${PAROK[i]!.nev}`;
      g.append(cim, formaElem(PAROK[i]!.forma, x, y, PAROK[i]!.szin), t);
      vegpontok.append(g);
      return g;
    }),
  );

  tabla.append(mezok, vezetekRetek, vegpontok);
  hely.append(tabla);

  function rajzol() {
    let kesz = 0;
    v.forEach((ut, i) => {
      vonalak[i]!.setAttribute('points', ut.map((c) => `${kozep(c).x},${kozep(c).y}`).join(' '));
      const ok = osszekotve(p, v, i);
      if (ok) kesz++;
      for (const g of vegpontCsoportok[i]!) g.classList.toggle('kesz', ok);
    });
    hely.dataset.osszekotve = String(kesz);
    hely.dataset.vezetekek = v.map((u) => u.join('.')).join('|');
  }
  rajzol();

  // ── Húzás ────────────────────────────────────────────────────────────────
  let aktiv: { pointer: number; par: number } | null = null;

  function cellaPontbol(e: PointerEvent): number | null {
    const r = tabla.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    const o = Math.floor(((e.clientX - r.left) / r.width) * MERET);
    const s = Math.floor(((e.clientY - r.top) / r.height) * MERET);
    if (o < 0 || o >= MERET || s < 0 || s >= MERET) return null;
    return s * MERET + o;
  }

  function ellenoriz() {
    if (megoldott(p, v)) {
      aktiv = null;
      k.megoldva();
    }
  }

  figyel(tabla, 'pointerdown', ((e: PointerEvent) => {
    if (k.zarolva() || aktiv) return;
    const c = cellaPontbol(e);
    if (c === null) return;
    const kezdet = kezd(p, v, c);
    if (!kezdet) return;
    e.preventDefault();
    aktiv = { pointer: e.pointerId, par: kezdet.par };
    v = kezdet.v;
    try {
      tabla.setPointerCapture(e.pointerId);
    } catch {
      // Szintetikus eseménynél nincs aktív pointer: a rácsmatek így is működik.
    }
    rajzol();
  }) as EventListener);

  figyel(tabla, 'pointermove', ((e: PointerEvent) => {
    if (!aktiv || e.pointerId !== aktiv.pointer || k.zarolva()) return;
    const cel = cellaPontbol(e);
    if (cel === null) return;
    e.preventDefault();
    const par = aktiv.par;
    let valtozott = false;
    // Gyors húzás: a köztes mezőket sorban lépjük; elakadásnál megállunk.
    for (let biztonsag = 0; biztonsag < MERET * 2; biztonsag++) {
      const ut = v[par]!;
      const utolso = ut[ut.length - 1];
      if (utolso === undefined || utolso === cel) break;
      const ds = sor(cel) - sor(utolso);
      const doo = oszlop(cel) - oszlop(utolso);
      const kov = Math.abs(ds) >= Math.abs(doo) ? utolso + Math.sign(ds) * MERET : utolso + Math.sign(doo);
      const uj = lep(p, v, par, ut.includes(cel) ? cel : kov);
      if (uj === v) break;
      v = uj;
      valtozott = true;
    }
    if (valtozott) {
      rajzol();
      ellenoriz();
    }
  }) as EventListener);

  const vege = ((e: PointerEvent) => {
    if (!aktiv || e.pointerId !== aktiv.pointer) return;
    aktiv = null;
    ellenoriz();
  }) as EventListener;
  figyel(tabla, 'pointerup', vege);
  figyel(tabla, 'pointercancel', vege);
  figyel(tabla, 'lostpointercapture', vege);

  return {
    leallit() {
      for (const f of le) f();
      aktiv = null;
      tabla.remove();
      delete hely.dataset.osszekotve;
      delete hely.dataset.vezetekek;
    },
  };
}

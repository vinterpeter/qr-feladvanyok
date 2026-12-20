/**
 * Áramkör nézete: négyzetrács csempékkel. A vezetékdarab gomb, koppintásra 90°-ot
 * fordul (CSSOM-forgatás, mozgáscsökkentésnél azonnal). Az elem + és − pólusa
 * színnel **és** jellel látszik; az izzó felgyullad (sárga üveg és sugarak), a
 * hurok vezetéke kiemelődik, amikor ég – ekkor a keret jutalmat ad.
 */
import './aramkor.css';
import type { KeretApi, Vezerlo } from '../../core/feladvany';
import { bejar, forgathato, koppint, type AramkorPalya, type Irany, type Mezo } from './szabalyok';

const NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(nev: K, attr: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, nev);
  for (const [k, v] of Object.entries(attr)) el.setAttribute(k, String(v));
  return el;
}

/** Az oldal közepe felé vezető vonal végpontja (0 fel, 1 jobbra, 2 le, 3 balra). */
const OLDAL: Record<Irany, [number, number]> = { 0: [50, 0], 1: [100, 50], 2: [50, 100], 3: [0, 50] };

/** Kétrétegű vezeték (sötét szegély + belső ér); `d` a 0°-os alakzat. */
function vezetek(d: string): SVGGElement {
  const g = svgEl('g', {});
  g.append(
    svgEl('path', { d, class: 'aram-ker', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
    svgEl('path', { d, class: 'aram-er', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
  );
  return g;
}

const csonk = (i: Irany) => `M50 50 L${OLDAL[i][0]} ${OLDAL[i][1]}`;

function polus(i: Irany, jel: '+' | '-'): SVGGElement {
  const [x, y] = OLDAL[i];
  const cx = 50 + (x - 50) * 0.58;
  const cy = 50 + (y - 50) * 0.58;
  const g = svgEl('g', { class: jel === '+' ? 'aram-plusz' : 'aram-minusz' });
  g.append(svgEl('circle', { cx, cy, r: 15, class: 'aram-polus-kor' }));
  const d = jel === '+' ? `M${cx - 8} ${cy} H${cx + 8} M${cx} ${cy - 8} V${cy + 8}` : `M${cx - 8} ${cy} H${cx + 8}`;
  g.append(svgEl('path', { d, class: 'aram-polus-jel', fill: 'none', 'stroke-linecap': 'round' }));
  return g;
}

function mezoRajz(m: Mezo): SVGSVGElement {
  const svg = svgEl('svg', { viewBox: '0 0 100 100', class: 'aram-rajz', 'aria-hidden': 'true', focusable: 'false' });
  switch (m.t) {
    case 'egyenes':
    case 'kanyar': {
      const g = vezetek(m.t === 'egyenes' ? 'M50 0 V100' : 'M50 0 V32 Q50 50 68 50 H100');
      g.setAttribute('class', 'aram-forog');
      svg.append(g);
      break;
    }
    case 'elem': {
      svg.append(vezetek(`${csonk(m.plusz)} ${csonk(m.minusz)}`));
      svg.append(svgEl('rect', { x: 26, y: 26, width: 48, height: 48, rx: 10, class: 'aram-elem-test' }));
      // Elem-jel: hosszú és rövid vonal.
      svg.append(svgEl('path', { d: 'M38 36 V64 M50 43 V57 M62 36 V64', class: 'aram-elem-jel', fill: 'none', 'stroke-linecap': 'round' }));
      svg.append(polus(m.plusz, '+'), polus(m.minusz, '-'));
      break;
    }
    case 'izzo': {
      svg.append(vezetek(`${csonk(m.a)} ${csonk(m.b)}`));
      const sugarak = svgEl('g', { class: 'aram-sugarak', fill: 'none', 'stroke-linecap': 'round' });
      for (let i = 0; i < 8; i++) {
        const sz = (i * Math.PI) / 4 + Math.PI / 8;
        const p = (r: number) => `${(50 + Math.cos(sz) * r).toFixed(1)} ${(50 + Math.sin(sz) * r).toFixed(1)}`;
        sugarak.append(svgEl('path', { d: `M${p(32)} L${p(45)}` }));
      }
      svg.append(sugarak);
      svg.append(svgEl('circle', { cx: 50, cy: 50, r: 24, class: 'aram-uveg' }));
      svg.append(svgEl('path', { d: 'M40 56 L44 42 L50 54 L56 42 L60 56', class: 'aram-szal', fill: 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      break;
    }
    default:
      svg.append(svgEl('circle', { cx: 50, cy: 50, r: 4, class: 'aram-pont' }));
  }
  return svg;
}

const NEV: Record<Mezo['t'], string> = { ures: 'üres', egyenes: 'egyenes vezeték', kanyar: 'kanyar vezeték', elem: 'elem', izzo: 'izzó' };

export function csatol(hely: HTMLElement, kezdo: AramkorPalya, k: KeretApi): Vezerlo {
  let p = kezdo;
  const n = p.meret;
  const le: Array<() => void> = [];

  const doboz = document.createElement('div');
  doboz.className = 'aram-doboz';
  const racs = document.createElement('div');
  racs.className = `aram-racs aram-meret-${n}`;
  doboz.append(racs);

  const csempek: HTMLElement[][] = [];
  const fokok: number[][] = [];
  for (let s = 0; s < n; s++) {
    csempek.push([]);
    fokok.push([]);
    for (let o = 0; o < n; o++) {
      const m = p.mezok[s]![o]!;
      const el = forgathato(m) ? document.createElement('button') : document.createElement('div');
      el.className = 'aram-mezo';
      el.dataset.t = m.t;
      el.dataset.s = String(s);
      el.dataset.o = String(o);
      el.setAttribute('aria-label', `${NEV[m.t]}, ${s + 1}. sor, ${o + 1}. oszlop`);
      el.append(mezoRajz(m));
      racs.append(el);
      csempek[s]!.push(el);
      fokok[s]!.push(forgathato(m) ? m.f * 90 : 0);
      if (el instanceof HTMLButtonElement) {
        el.type = 'button';
        const katt = () => forgatas(s, o);
        el.addEventListener('click', katt);
        le.push(() => el.removeEventListener('click', katt));
      }
    }
  }
  hely.append(doboz);

  function rajzolMezo(s: number, o: number) {
    const m = p.mezok[s]![o]!;
    const el = csempek[s]![o]!;
    if (!forgathato(m)) return;
    el.dataset.forg = String(m.f);
    const g = el.querySelector<SVGGElement>('.aram-forog');
    if (g) g.style.transform = `rotate(${fokok[s]![o]}deg)`;
  }

  function allapotFrissit() {
    const b = bejar(p);
    hely.dataset.allapot = b.allapot;
    for (const sor of csempek) for (const el of sor) el.classList.remove('aram-aram');
    if (b.allapot === 'eg') {
      for (const [s, o] of b.ut) csempek[s]![o]!.classList.add('aram-aram');
      racs.classList.add('aram-eg');
      k.megoldva();
    }
  }

  function forgatas(s: number, o: number) {
    if (k.zarolva()) return;
    p = koppint(p, s, o);
    fokok[s]![o]! += 90;
    rajzolMezo(s, o);
    allapotFrissit();
  }

  for (let s = 0; s < n; s++) for (let o = 0; o < n; o++) rajzolMezo(s, o);
  allapotFrissit();

  return {
    leallit() {
      for (const f of le) f();
      doboz.remove();
      delete hely.dataset.allapot;
    },
  };
}

/**
 * Robotprogramozás nézete: 5×5 rács (robot, zászló, kövek), mellette/alatta a
 * parancssor (12 hely), a négy nyílgomb, valamint az „Indítás”, „Törlés” (utolsó
 * parancs) és „Ürítés” gomb – mind a játéktérben (B21: nincs „Újra”). Futás közben
 * a gombok halványak és hatástalanok (B7); az „Új pálya” megszakítja a futást.
 */
import './robot.css';
import type { KeretApi, Vezerlo } from '../../core/feladvany';
import robotSvg from '@twemoji/svg/1f916.svg?raw';
import zaszloSvg from '@twemoji/svg/1f3c1.svg?raw';
import koSvg from '@twemoji/svg/1faa8.svg?raw';
import {
  ELTOLAS,
  IRANYOK,
  MAX_PROGRAM,
  MERET,
  akadaly,
  azonos,
  futtat,
  hozzaad,
  torol,
  urit,
  type Irany,
  type Mezo,
  type RobotPalya,
} from './szabalyok';

const NS = 'http://www.w3.org/2000/svg';
const LEPES_MS = 480;
const LEPES_MS_CSOKKENTETT = 320;
const VISSZA_MS = 700;

const svgCache = new Map<string, SVGSVGElement>();

/** Twemoji SVG-szövegből elem (DOMParser: nincs innerHTML, nincs data-URI). */
function emoji(forras: string, osztaly: string): SVGSVGElement {
  let minta = svgCache.get(forras);
  if (!minta) {
    const doc = new DOMParser().parseFromString(forras, 'image/svg+xml');
    minta = document.importNode(doc.documentElement, true) as unknown as SVGSVGElement;
    minta.setAttribute('aria-hidden', 'true');
    minta.setAttribute('focusable', 'false');
    svgCache.set(forras, minta);
  }
  const el = minta.cloneNode(true) as SVGSVGElement;
  el.setAttribute('class', osztaly);
  return el;
}

function vonalIkon(utak: readonly string[], osztaly: string, kitoltes = false): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', osztaly);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', kitoltes ? 'currentColor' : 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '3');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  for (const d of utak) {
    const ut = document.createElementNS(NS, 'path');
    ut.setAttribute('d', d);
    svg.append(ut);
  }
  return svg;
}

const NYIL: Record<Irany, readonly string[]> = {
  fel: ['M12 20V5', 'M5 11l7-7 7 7'],
  le: ['M12 4v15', 'M5 13l7 7 7-7'],
  bal: ['M20 12H5', 'M11 5l-7 7 7 7'],
  jobb: ['M4 12h15', 'M13 5l7 7-7 7'],
};
const NYIL_NEV: Record<Irany, string> = { fel: 'fel', le: 'le', bal: 'balra', jobb: 'jobbra' };
const INDIT = ['M7 4.5v15l12-7.5z'];
const TORLES = ['M9 5h11v14H9l-6-7z', 'M12 9l5 6', 'M17 9l-5 6'];
const URITES = ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13'];

function gomb(osztaly: string, felirat: string, utak: readonly string[], kitoltes = false): HTMLButtonElement {
  const g = document.createElement('button');
  g.type = 'button';
  g.className = `gomb ${osztaly}`;
  const f = document.createElement('span');
  f.className = 'gomb-felirat';
  f.textContent = felirat;
  g.append(vonalIkon(utak, 'ikon', kitoltes), f);
  return g;
}

export function csatol(hely: HTMLElement, p: RobotPalya, k: KeretApi): Vezerlo {
  let program: Irany[] = [];
  let fut = false;
  let idozito: number | null = null;
  let kesz: (() => void) | null = null;
  const le: Array<() => void> = [];
  const figyel = (el: EventTarget, nev: string, cb: EventListener) => {
    el.addEventListener(nev, cb);
    le.push(() => el.removeEventListener(nev, cb));
  };

  const doboz = document.createElement('div');
  doboz.className = 'robot-doboz';

  // ── Rács ────────────────────────────────────────────────────────────────
  const racs = document.createElement('div');
  racs.className = 'robot-racs';
  racs.setAttribute('role', 'img');
  racs.setAttribute('aria-label', 'Rács a robottal, a zászlóval és a kövekkel');
  for (let y = 0; y < MERET; y++) {
    for (let x = 0; x < MERET; x++) {
      const m: Mezo = { x, y };
      const mezo = document.createElement('div');
      mezo.className = 'robot-mezo';
      mezo.dataset.x = String(x);
      mezo.dataset.y = String(y);
      if (akadaly(p, m)) {
        mezo.dataset.tipus = 'akadaly';
        mezo.append(emoji(koSvg, 'robot-kep'));
      } else if (azonos(p.cel, m)) {
        mezo.dataset.tipus = 'cel';
        mezo.append(emoji(zaszloSvg, 'robot-kep'));
      } else if (azonos(p.start, m)) {
        mezo.dataset.tipus = 'start';
      }
      racs.append(mezo);
    }
  }
  const figura = document.createElement('div');
  figura.className = 'robot-figura';
  const test = document.createElement('div');
  test.className = 'robot-test';
  test.append(emoji(robotSvg, 'robot-kep'));
  figura.append(test);
  racs.append(figura);

  // ── Panel: parancssor, nyilak, műveletek ──────────────────────────────────
  const panel = document.createElement('div');
  panel.className = 'robot-panel';

  const sor = document.createElement('div');
  sor.className = 'robot-program';
  sor.setAttribute('aria-label', 'Parancssor');
  const helyek: HTMLElement[] = [];
  for (let i = 0; i < MAX_PROGRAM; i++) {
    const h = document.createElement('div');
    h.className = 'robot-hely';
    h.dataset.i = String(i);
    sor.append(h);
    helyek.push(h);
  }

  const vezerlok = document.createElement('div');
  vezerlok.className = 'robot-vezerlok';
  const nyilak = document.createElement('div');
  nyilak.className = 'robot-nyilak';
  const nyilGombok: HTMLButtonElement[] = [];
  for (const irany of IRANYOK) {
    const g = document.createElement('button');
    g.type = 'button';
    g.className = 'robot-nyil';
    g.dataset.irany = irany;
    g.setAttribute('aria-label', NYIL_NEV[irany]);
    g.append(vonalIkon(NYIL[irany], 'robot-nyil-ikon'));
    nyilak.append(g);
    nyilGombok.push(g);
    figyel(g, 'click', () => {
      if (k.zarolva() || fut) return;
      program = hozzaad(program, irany);
      rajzol();
    });
  }

  const muveletek = document.createElement('div');
  muveletek.className = 'robot-muveletek';
  const indit = gomb('robot-inditas', 'Indítás', INDIT, true);
  const torlesG = gomb('robot-torles', 'Törlés', TORLES);
  const uritesG = gomb('robot-urites', 'Ürítés', URITES);
  muveletek.append(indit, torlesG, uritesG);
  vezerlok.append(nyilak, muveletek);
  panel.append(sor, vezerlok);

  doboz.append(racs, panel);
  hely.append(doboz);

  const gombok = [...nyilGombok, indit, torlesG, uritesG];

  function helyez(m: Mezo) {
    figura.style.transform = `translate(${m.x * 100}%, ${m.y * 100}%)`;
    hely.dataset.robot = `${m.x},${m.y}`;
  }

  function rajzol() {
    helyek.forEach((h, i) => {
      h.replaceChildren();
      const irany = program[i];
      if (irany) {
        h.dataset.irany = irany;
        h.append(vonalIkon(NYIL[irany], 'robot-hely-ikon'));
      } else delete h.dataset.irany;
    });
    hely.dataset.program = program.join(',');
    doboz.dataset.tele = program.length >= MAX_PROGRAM ? '1' : '0';
  }

  function futasAllapot(be: boolean) {
    fut = be;
    if (be) doboz.dataset.fut = '1';
    else delete doboz.dataset.fut;
    for (const g of gombok) g.disabled = be;
  }

  function aktiv(i: number | null) {
    helyek.forEach((h, j) => {
      if (j === i) h.dataset.aktiv = '1';
      else delete h.dataset.aktiv;
    });
  }

  function leall() {
    if (idozito !== null) window.clearTimeout(idozito);
    idozito = null;
    test.classList.remove('utkozik');
    aktiv(null);
    futasAllapot(false);
  }

  function befejez() {
    idozito = null;
    const kk = kesz;
    kesz = null;
    kk?.();
  }

  helyez(p.start);
  rajzol();

  figyel(torlesG, 'click', () => {
    if (k.zarolva() || fut) return;
    program = torol(program);
    rajzol();
  });
  figyel(uritesG, 'click', () => {
    if (k.zarolva() || fut) return;
    program = urit();
    rajzol();
  });

  figyel(indit, 'click', () => {
    if (k.zarolva() || fut) return;
    const f = futtat(p, program);
    if (f.eredmeny === 'ures') return; // üres parancssornál nem csinál semmit
    futasAllapot(true);
    delete hely.dataset.eredmeny;
    const lepesMs = k.mozgasCsokkentett() ? LEPES_MS_CSOKKENTETT : LEPES_MS;
    kesz = k.animacio({
      megszakit: () => {
        kesz = null;
        leall();
        helyez(p.start);
      },
    });

    let n = 0;
    const kovetkezo = () => {
      const l = f.lepesek[n];
      if (!l) {
        // Vége: célban megoldva, különben vissza a startra (a program marad).
        aktiv(null);
        if (f.eredmeny === 'cel') {
          hely.dataset.eredmeny = 'cel';
          befejez();
          futasAllapot(false);
          k.megoldva();
          return;
        }
        idozito = window.setTimeout(() => {
          test.classList.remove('utkozik');
          helyez(p.start);
          hely.dataset.eredmeny = f.eredmeny;
          leall();
          befejez();
        }, VISSZA_MS);
        return;
      }
      aktiv(l.i);
      if (l.utkozes) {
        const d = ELTOLAS[l.irany];
        test.style.setProperty('--bx', `${d.x * 22}%`);
        test.style.setProperty('--by', `${d.y * 22}%`);
        test.classList.remove('utkozik');
        void test.offsetWidth;
        test.classList.add('utkozik');
      } else {
        helyez(l.hova);
      }
      n++;
      idozito = window.setTimeout(kovetkezo, lepesMs);
    };
    idozito = window.setTimeout(kovetkezo, 120);
  });

  return {
    leallit() {
      leall();
      kesz = null;
      for (const f of le) f();
      doboz.remove();
      delete hely.dataset.robot;
      delete hely.dataset.program;
      delete hely.dataset.eredmeny;
    },
  };
}

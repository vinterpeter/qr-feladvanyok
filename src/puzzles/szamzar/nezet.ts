/**
 * Számzár nézete: lakat 3 tárcsával, mindegyik fölött képes nyom, alatta „Nyitás”.
 * A tárcsa fel/le gombja és a „Nyitás” a játéktérben van (a keret gombsora a közös
 * gomboké; progress.md, U2a: A7 döntés). Rossz próbánál a lakat megrázkódik, a helyes
 * tárcsák zöld keretet és pipát kapnak; a pipa eltűnik, ha azt a tárcsát elforgatják (B8).
 */
import './szamzar.css';
import type { KeretApi, Vezerlo } from '../../core/feladvany';
import alma from '@twemoji/svg/1f34e.svg?raw';
import csillag from '@twemoji/svg/2b50.svg?raw';
import labda from '@twemoji/svg/26bd.svg?raw';
import hal from '@twemoji/svg/1f41f.svg?raw';
import virag from '@twemoji/svg/1f33c.svg?raw';
import auto from '@twemoji/svg/1f697.svg?raw';
import lufi from '@twemoji/svg/1f388.svg?raw';
import katica from '@twemoji/svg/1f41e.svg?raw';
import eper from '@twemoji/svg/1f353.svg?raw';
import { TARCSAK, forgat, nyit, type Allas, type Irany, type Nyom, type SzamzarPalya, type Targy } from './szabalyok';

const NS = 'http://www.w3.org/2000/svg';

const TARGY_SVG: Record<Targy, string> = { alma, csillag, labda, hal, virag, auto, lufi, katica, eper };

const TARGY_NEV: Record<Targy, string> = {
  alma: 'alma',
  csillag: 'csillag',
  labda: 'labda',
  hal: 'hal',
  virag: 'virág',
  auto: 'autó',
  lufi: 'lufi',
  katica: 'katica',
  eper: 'eper',
};

const svgCache = new Map<Targy, SVGSVGElement>();

/** A Twemoji SVG-szövegéből elem (DOMParser: nincs innerHTML, nincs data-URI). */
function targyIkon(t: Targy): SVGSVGElement {
  let minta = svgCache.get(t);
  if (!minta) {
    const doc = new DOMParser().parseFromString(TARGY_SVG[t], 'image/svg+xml');
    minta = document.importNode(doc.documentElement, true) as unknown as SVGSVGElement;
    minta.setAttribute('aria-hidden', 'true');
    minta.setAttribute('focusable', 'false');
    minta.setAttribute('class', 'zar-targy');
    svgCache.set(t, minta);
  }
  return minta.cloneNode(true) as SVGSVGElement;
}

function vonalIkon(utak: string[], osztaly: string): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', osztaly);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', 'none');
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

const FEL = ['M5 15l7-7 7 7'];
const LE = ['M5 9l7 7 7-7'];
const PIPA = ['M5 12.5l4.5 4.5L19 7.5'];
const LAKAT = ['M7 11V7a5 5 0 0 1 9.6-2', 'M5 11h14v10H5z', 'M12 15v2'];

function nyomElem(n: Nyom): HTMLElement {
  const el = document.createElement('div');
  el.className = 'zar-nyom';
  if (n.tipus === 'targy') {
    el.dataset.nyom = 'targy';
    el.setAttribute('aria-label', `${n.db} ${TARGY_NEV[n.targy]}`);
    // Ötösével csoportosítva, hogy könnyű legyen megszámolni.
    for (let s = 0; s < n.db; s += 5) {
      const sor = document.createElement('div');
      sor.className = 'zar-nyom-sor';
      for (let j = s; j < Math.min(n.db, s + 5); j++) sor.append(targyIkon(n.targy));
      el.append(sor);
    }
  } else {
    el.dataset.nyom = 'osszeg';
    el.setAttribute('aria-label', `${n.a} meg ${n.b}`);
    const t = document.createElement('span');
    t.className = 'zar-osszeg';
    t.textContent = `${n.a} + ${n.b}`;
    el.append(t);
  }
  return el;
}

export function csatol(hely: HTMLElement, p: SzamzarPalya, k: KeretApi): Vezerlo {
  let allas: Allas = [...p.kezdo];
  const le: Array<() => void> = [];
  const figyel = (el: EventTarget, nev: string, cb: EventListener) => {
    el.addEventListener(nev, cb);
    le.push(() => el.removeEventListener(nev, cb));
  };

  const zar = document.createElement('div');
  zar.className = 'zar';
  zar.dataset.allapot = 'zarva';

  const kengyel = document.createElement('div');
  kengyel.className = 'zar-kengyel';
  kengyel.setAttribute('aria-hidden', 'true');

  const test = document.createElement('div');
  test.className = 'zar-test';

  const tarcsak: HTMLElement[] = [];
  const jegyek: HTMLElement[] = [];
  for (let i = 0; i < TARCSAK; i++) {
    const oszlop = document.createElement('div');
    oszlop.className = 'zar-oszlop';
    oszlop.append(nyomElem(p.nyomok[i]!));

    const tarcsa = document.createElement('div');
    tarcsa.className = 'zar-tarcsa';
    tarcsa.dataset.i = String(i);

    const fel = document.createElement('button');
    fel.type = 'button';
    fel.className = 'zar-forgat zar-fel';
    fel.dataset.irany = '1';
    fel.setAttribute('aria-label', `${i + 1}. tárcsa feljebb`);
    fel.append(vonalIkon(FEL, 'zar-nyil'));

    const ablak = document.createElement('div');
    ablak.className = 'zar-ablak';
    const jegy = document.createElement('span');
    jegy.className = 'zar-jegy';
    jegy.setAttribute('aria-live', 'polite');
    const pipa = vonalIkon(PIPA, 'zar-pipa');
    ablak.append(jegy, pipa);

    const lefele = document.createElement('button');
    lefele.type = 'button';
    lefele.className = 'zar-forgat zar-le';
    lefele.dataset.irany = '-1';
    lefele.setAttribute('aria-label', `${i + 1}. tárcsa lejjebb`);
    lefele.append(vonalIkon(LE, 'zar-nyil'));

    tarcsa.append(fel, ablak, lefele);
    oszlop.append(tarcsa);
    test.append(oszlop);
    tarcsak.push(tarcsa);
    jegyek.push(jegy);

    const forgatas = (irany: Irany) => () => {
      if (k.zarolva()) return;
      allas = [...allas];
      allas[i] = forgat(allas[i] as number, irany);
      // B8: az elforgatott tárcsa pipája eltűnik, a többié marad.
      delete tarcsa.dataset.helyes;
      rajzol();
    };
    figyel(fel, 'click', forgatas(1));
    figyel(lefele, 'click', forgatas(-1));
  }

  const nyitas = document.createElement('button');
  nyitas.type = 'button';
  nyitas.className = 'gomb zar-nyitas';
  const nyitasFelirat = document.createElement('span');
  nyitasFelirat.className = 'gomb-felirat';
  nyitasFelirat.textContent = 'Nyitás';
  nyitas.append(vonalIkon(LAKAT, 'ikon'), nyitasFelirat);

  zar.append(kengyel, test);
  const doboz = document.createElement('div');
  doboz.className = 'zar-doboz';
  doboz.append(zar, nyitas);
  hely.append(doboz);

  function rajzol() {
    allas.forEach((a, i) => {
      jegyek[i]!.textContent = String(a);
    });
    hely.dataset.allas = allas.join('');
  }
  rajzol();

  let razkodasVege: (() => void) | null = null;
  const razkodasLeallit = () => {
    zar.classList.remove('razkodik');
    razkodasVege?.();
    razkodasVege = null;
  };

  figyel(nyitas, 'click', () => {
    if (k.zarolva()) return;
    const e = nyit(p.kod, allas);
    e.helyes.forEach((h, i) => {
      if (h) tarcsak[i]!.dataset.helyes = '1';
      else delete tarcsak[i]!.dataset.helyes;
    });
    if (e.nyitva) {
      razkodasLeallit();
      zar.dataset.allapot = 'nyitva';
      k.megoldva();
      return;
    }
    // Rázkódás: újraindítjuk, ha épp fut; az „Új pálya” megszakítja.
    razkodasLeallit();
    void zar.offsetWidth;
    zar.classList.add('razkodik');
    hely.dataset.probak = String(Number(hely.dataset.probak ?? '0') + 1);
    const kesz = k.animacio({ megszakit: () => zar.classList.remove('razkodik') });
    const idozito = window.setTimeout(razkodasLeallit, 900);
    razkodasVege = () => {
      window.clearTimeout(idozito);
      kesz();
    };
  });
  figyel(zar, 'animationend', razkodasLeallit);

  return {
    leallit() {
      razkodasLeallit();
      for (const f of le) f();
      doboz.remove();
      delete hely.dataset.allas;
      delete hely.dataset.probak;
    },
  };
}

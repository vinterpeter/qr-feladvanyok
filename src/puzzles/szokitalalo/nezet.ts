/**
 * Szókitaláló nézete: fent a kép (Twemoji SVG), alatta a szó üres helyei, alul a
 * betűgombok. Jó betű minden helyére bekerül és a gombja zöld lesz; rossz betű
 * gombja áthúzott és letiltott. Minden hely kitöltve → megoldva.
 */
import './szokitalalo.css';
import type { KeretApi, Vezerlo } from '../../core/feladvany';
import { KEPEK } from '../../szavak/kepek';
import { kezdoAllapot, koppint, megoldott, type Allapot, type SzokitalaloPalya } from './szabalyok';

/** A Twemoji SVG-szövegéből elem (DOMParser: nincs innerHTML, nincs data-URI). */
function kepElem(kep: string): Element | null {
  const forras = KEPEK[kep];
  if (!forras) return null;
  const doc = new DOMParser().parseFromString(forras, 'image/svg+xml');
  const svg = document.importNode(doc.documentElement, true);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'szo-kep-svg');
  return svg;
}

export function csatol(hely: HTMLElement, p: SzokitalaloPalya, k: KeretApi): Vezerlo {
  let allapot: Allapot = kezdoAllapot(p);
  const le: Array<() => void> = [];

  const doboz = document.createElement('div');
  doboz.className = 'szo-doboz';

  const kep = document.createElement('div');
  kep.className = 'szo-kep';
  kep.setAttribute('role', 'img');
  kep.setAttribute('aria-label', 'Kép a kitalálandó szóhoz');
  const svg = kepElem(p.kep);
  if (svg) kep.append(svg);
  else console.error('[qrf] szokitalalo: hiányzó kép', p.kep);

  const helyek = document.createElement('div');
  helyek.className = 'szo-helyek';
  helyek.setAttribute('aria-live', 'polite');
  const helyElemek = p.betuk.map((_, i) => {
    const h = document.createElement('span');
    h.className = 'szo-hely';
    h.dataset.i = String(i);
    helyek.append(h);
    return h;
  });

  const gombsor = document.createElement('div');
  gombsor.className = 'szo-gombok';
  const gombElemek = new Map<string, HTMLButtonElement>();
  for (const b of p.gombok) {
    const g = document.createElement('button');
    g.type = 'button';
    g.className = 'szo-gomb';
    g.dataset.betu = b;
    g.textContent = b;
    const kattint = () => {
      if (k.zarolva() || g.disabled) return;
      allapot = koppint(p, allapot, b);
      rajzol();
      if (megoldott(allapot)) k.megoldva();
    };
    g.addEventListener('click', kattint);
    le.push(() => g.removeEventListener('click', kattint));
    gombsor.append(g);
    gombElemek.set(b, g);
  }

  doboz.append(kep, helyek, gombsor);
  hely.append(doboz);

  function rajzol() {
    allapot.kitoltve.forEach((ki, i) => {
      const h = helyElemek[i]!;
      h.textContent = ki ? p.betuk[i]! : '';
      if (ki) h.dataset.kitoltve = '1';
      else delete h.dataset.kitoltve;
    });
    for (const [b, g] of gombElemek) {
      const jo = p.betuk.includes(b) && allapot.kitoltve.some((ki, i) => ki && p.betuk[i] === b);
      const rossz = allapot.athuzott.includes(b);
      if (jo) g.dataset.allapot = 'jo';
      else if (rossz) g.dataset.allapot = 'athuzott';
      else delete g.dataset.allapot;
      g.disabled = jo || rossz;
      if (rossz) g.setAttribute('aria-label', `${b}, nincs a szóban`);
    }
    hely.dataset.kitoltve = String(allapot.kitoltve.filter(Boolean).length);
  }
  rajzol();

  return {
    leallit() {
      for (const f of le) f();
      doboz.remove();
      delete hely.dataset.kitoltve;
    },
  };
}

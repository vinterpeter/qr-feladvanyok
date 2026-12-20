/**
 * Főoldal (felnőtteknek, terv 5., KH1, KH9, KH16, D13): 9 hivatkozás (8 + Meglepetés),
 * nyomtatóoldal, tippsorok, licenc-hivatkozás, build-azonosító. A magyar hangot
 * ugyanúgy keresi, mint a feladványoldal; a tájékoztató sor csak akkor jelenik meg,
 * ha 3 mp alatt nem talál (B11).
 */
import '../styles/fooldal.css';
import { buildAzonosito, rovidBuild } from '../core/build';
import { FELADVANY_IDK } from '../core/feladvany';
import { UJRANEZES_VEGE_MS, ujFelolvaso } from '../core/felolvasas';
import { NEVEK, NYILVANTARTAS } from '../core/nyilvantartas';

const lista = document.getElementById('hivatkozasok');
const bejegyzesek: Array<{ id: string; nev: string; kesz: boolean }> = [
  ...FELADVANY_IDK.map((id) => ({ id, nev: NEVEK[id], kesz: NYILVANTARTAS[id] !== null })),
  { id: 'meglepetes', nev: 'Meglepetés', kesz: true },
];
for (const b of bejegyzesek) {
  const li = document.createElement('li');
  const a = document.createElement('a');
  a.href = `./${b.id}/`;
  a.dataset.feladvany = b.id;
  a.textContent = b.nev;
  li.append(a);
  if (!b.kesz) {
    const k = document.createElement('span');
    k.className = 'keszul';
    k.textContent = ' (készül)';
    li.append(k);
  }
  lista?.append(li);
}

const build = document.getElementById('build');
if (build) build.textContent = rovidBuild(buildAzonosito());

const hangTipp = document.querySelector<HTMLElement>('[data-tipp="hang"]');
const felolvaso = ujFelolvaso(window);
setTimeout(() => {
  if (hangTipp && !felolvaso.van()) hangTipp.hidden = false;
  felolvaso.megszuntet();
}, UJRANEZES_VEGE_MS);

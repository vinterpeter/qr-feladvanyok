#!/usr/bin/env node
/**
 * Tartalom-őr (terv 7., KH14, KH17). Két mód:
 *   node scripts/ellenoriz-tartalom.mjs [--gyoker <mappa>] [--hook]
 *       a követett és a még nem követett, nem kizárt fájlokat nézi (útvonal + tartalom);
 *   node scripts/ellenoriz-tartalom.mjs [--gyoker <mappa>] [--hook] --git <rev-argumentumok…>
 *       a megadott commitokat nézi (pl. `--git origin/main..HEAD`, `--git <sha> --not --remotes`,
 *       `--git --all`): szerző, beküldő, üzenet, minden módosított fájl útvonala és teljes
 *       tartalma (a merge-commitoké is, szülőnként), valamint a megadott annotált tagek.
 *       A szöveges patch helyett `git diff-tree -z` + blob-olvasás, így a felhasználó
 *       git-beállításai (showRoot, noprefix, quotePath, textconv) nem számítanak.
 * --hook: a helyi tiltólista kötelező (hiányzik vagy üres → 2).
 * Tiltólista: a $QRF_TILTOLISTA, a `<gyökér>/.helyi-tiltott-szavak.txt` és worktree-nél a
 * közös git-mappa melletti fő munkafa ugyanilyen fájlja – mind egyesítve.
 * Kilépési kód: 0 rendben, 1 találat, 2 hiba (zártan hibázik). A találatnál a tartalmat
 * nem írja ki, csak a helyet és a szabályt; a tiltólista szavait sem.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

// A mintákat darabokból rakjuk össze, hogy ez a fájl maga ne akadjon fenn.
const MAC_UT = ['', 'Users', ''].join('/');
const WIN_UT = new RegExp(['C:', 'Users'].join('\\\\'), 'i');
const EMAIL = /[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}/g;
const ENGEDETT_EMAIL = [/^[A-Za-z0-9._%+-]+@users\.noreply\.github\.com$/i, /^noreply@github\.com$/i];
const URL_TELJES = /https?:\/\/[^\s'"`<>)]+/gi;
const URL_RELATIVSZAL = /(?:https?:)?\/\/[^\s'"`<>)]+/gi;
const RASZTER_DATA_URI = /data:image\/(?!svg\+xml)/i;
// A base64-es SVG data-URI belsejét nem látjuk (abban is lehet raszterkép): tiltott; a URL-kódolt alak marad.
const SVG_BASE64_DATA_URI = /data:image\/svg\+xml;base64/i;
const SVG_KEP = /<(?:[\w-]+:)?(?:image|feimage)\b/i;
const SVG_KULSO_HREF = /(?:xlink:)?href\s*=\s*["']?\s*(?:https?:)?\/\//i;
const SITE_URL = 'https://vinterpeter.github.io/qr-feladvanyok/';
// A licencoldal forráshivatkozásai (U1c/U5 bővíti; csak ezek a címek mehetnek a src-be, HTML-be, CSS-be, SVG-be).
const ENGEDETT_URL = [SITE_URL, 'http://www.w3.org/2000/svg', 'http://www.w3.org/1999/xlink'];
const KITERJESZTESEK = new Set(['.ts', '.mjs', '.js', '.json', '.css', '.html', '.md', '.svg', '.yml', '.txt', '.sh']);
const NEV_SZERINT = new Set(['LICENSE', '.gitignore', '.nvmrc', 'scripts/hooks/pre-push']);
const MAX_MERET = 5 * 1024 * 1024;
const MAX_SOR = 20_000;
const NULLA_SHA = /^0+$/;

const hibak = [];
const UTF8 = new TextDecoder('utf-8', { fatal: true });

/** Szigorú UTF-8 dekódolás: más kódolású szöveg (pl. Latin-1) hiba, nem csendes U+FFFD. */
function szoveg(buf, hely) {
  try {
    return UTF8.decode(buf);
  } catch {
    hiba(hely, 'nem UTF-8 szöveg');
    return null;
  }
}
let tiltottTalalat = 0;

function hiba(hely, szabaly) {
  hibak.push(`${hely}: ${szabaly}`);
}

function kilep(kod, uzenet) {
  if (uzenet) console.error(uzenet);
  process.exit(kod);
}

// ── Argumentumok ─────────────────────────────────────────────────────────────
const arg = process.argv.slice(2);
let gyoker = process.cwd();
let gitRevek = null;
let hookMod = false;
for (let i = 0; i < arg.length; i++) {
  if (arg[i] === '--gyoker') {
    const m = arg[++i];
    if (!m) kilep(2, 'A --gyoker után mappa kell.');
    gyoker = resolve(m);
  } else if (arg[i] === '--hook') {
    hookMod = true;
  } else if (arg[i] === '--git') {
    gitRevek = arg.slice(i + 1);
    if (gitRevek.length === 0) kilep(2, 'A --git után legalább egy revízió kell.');
    break;
  } else {
    kilep(2, `Ismeretlen argumentum: ${arg[i]}`);
  }
}

function git(args, opciok = {}) {
  return execFileSync('git', ['-C', gyoker, '-c', 'core.quotePath=false', ...args], {
    maxBuffer: 512 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opciok,
  });
}

// ── Helyi tiltólista (gitignore-olt, a CI-ben nincs meg) ─────────────────────
/** Összevetéshez: kompatibilis felbontás, ékezetek elhagyása, kisbetű (NFD és ékezet nélküli írás ellen). */
const normal = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase('hu');

/** Minden elérhető lista egyesítve: $QRF_TILTOLISTA, a munkafa és worktree-nél a fő munkafa listája. */
function tiltolistaUtak() {
  const utak = [];
  const kornyezeti = process.env.QRF_TILTOLISTA;
  if (kornyezeti) {
    if (!existsSync(kornyezeti)) kilep(2, 'A QRF_TILTOLISTA útvonalán nincs fájl.');
    utak.push(resolve(kornyezeti));
  }
  const helyi = join(gyoker, '.helyi-tiltott-szavak.txt');
  if (existsSync(helyi)) utak.push(helyi);
  try {
    const kozos = git(['rev-parse', '--path-format=absolute', '--git-common-dir']).toString().trim();
    const fo = join(dirname(kozos), '.helyi-tiltott-szavak.txt');
    if (existsSync(fo)) utak.push(fo);
  } catch {
    // nem git-mappa: nincs közös lista
  }
  return [...new Set(utak)];
}

const listaUtak = tiltolistaUtak();
const tiltottSzavak = [
  ...new Set(
    listaUtak.flatMap((u) =>
      readFileSync(u, 'utf8')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter((s) => s && !s.startsWith('#'))
        .map(normal)
        .filter(Boolean),
    ),
  ),
];
if (hookMod && tiltottSzavak.length === 0) {
  kilep(2, 'Tartalom-őr: a helyi tiltólista (.helyi-tiltott-szavak.txt vagy QRF_TILTOLISTA) hiányzik vagy üres; push előtt kötelező.');
}

// ── Szabályok ────────────────────────────────────────────────────────────────
function kiterjesztesEngedett(ut) {
  if (NEV_SZERINT.has(ut)) return true;
  const nev = ut.split('/').pop() ?? '';
  const pont = nev.lastIndexOf('.');
  return pont > 0 && KITERJESZTESEK.has(nev.slice(pont).toLowerCase());
}

const kiterjesztes = (ut) => (ut ?? '').toLowerCase().replace(/^.*(\.[^./]+)$/, '$1');
const weboldalFajl = (ut) => ['.html', '.css', '.svg'].includes(kiterjesztes(ut));
const urlSzabalyAlatt = (ut) => !!ut && (ut.startsWith('src/') || weboldalFajl(ut));

/** Minden szövegre (tartalom, útvonal, üzenet, szerző) érvényes szabályok. */
function altalanosSzabalyok(sor, hely) {
  if (sor.length > MAX_SOR) {
    hiba(hely, `túl hosszú sor (> ${MAX_SOR} karakter)`);
    return false;
  }
  if (sor.includes(MAC_UT) || WIN_UT.test(sor)) hiba(hely, 'abszolút gépi útvonal');
  if (sor.includes('@')) {
    for (const m of sor.matchAll(EMAIL)) {
      if (!ENGEDETT_EMAIL.some((r) => r.test(m[0]))) hiba(hely, 'e-mail-cím (csak a GitHub noreply cím engedett)');
    }
  }
  if (tiltottSzavak.length) {
    const n = normal(sor);
    for (const sz of tiltottSzavak) {
      if (n.includes(sz)) {
        tiltottTalalat++;
        hiba(hely, 'helyi tiltólista szava');
      }
    }
  }
  return true;
}

function sorSzabalyok(sor, hely, ut) {
  if (!altalanosSzabalyok(sor, hely)) return;
  if (RASZTER_DATA_URI.test(sor)) hiba(hely, 'beágyazott raszteres data-URI');
  if (SVG_BASE64_DATA_URI.test(sor)) hiba(hely, 'base64-es SVG data-URI (a belseje nem ellenőrizhető)');
  if (kiterjesztes(ut) === '.svg') {
    if (SVG_KEP.test(sor)) hiba(hely, 'beágyazott kép az SVG-ben');
    if (SVG_KULSO_HREF.test(sor)) hiba(hely, 'külső hivatkozás az SVG-ben');
  }
  if (urlSzabalyAlatt(ut)) {
    // A TS/JS-ben a `//` megjegyzés is lehet, ott csak a teljes (http/https) URL számít.
    const minta = weboldalFajl(ut) ? URL_RELATIVSZAL : URL_TELJES;
    for (const m of sor.matchAll(minta)) {
      if (!ENGEDETT_URL.some((e) => m[0].startsWith(e))) hiba(hely, 'külső URL (nincs az engedélylistán)');
    }
  }
}

/** Egy fájl (útvonal + tartalom) ellenőrzése; a fájl- és a git-mód ugyanezt használja. */
function fajlEllenoriz(ut, tartalom, elotag = '') {
  const hely = `${elotag}${ut}`;
  if (!kiterjesztesEngedett(ut)) hiba(hely, 'nem engedélyezett fájltípus (kiterjesztés-engedélylista)');
  altalanosSzabalyok(ut, `${hely} (útvonal)`);
  if (tartalom === null) return;
  if (tartalom.length > MAX_MERET) {
    hiba(hely, 'túl nagy fájl');
    return;
  }
  if (tartalom.includes(0)) {
    hiba(hely, 'bináris tartalom');
    return;
  }
  const t = szoveg(tartalom, hely);
  if (t === null) return;
  t.split(/\r?\n/).forEach((sor, i) => sorSzabalyok(sor, `${hely}:${i + 1}`, ut));
}

function szovegEllenoriz(buf, hely) {
  const t = szoveg(buf, hely);
  if (t === null) return;
  t.split(/\r?\n/).forEach((sor, i) => altalanosSzabalyok(sor, `${hely}:${i + 1}`));
}

// ── Fájlmód ──────────────────────────────────────────────────────────────────
function fajlMod() {
  let lista;
  try {
    lista = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).toString('utf8').split('\0').filter(Boolean);
  } catch (e) {
    kilep(2, `A git ls-files nem futott le: ${e.message}`);
  }
  for (const ut of [...new Set(lista)]) {
    const teljes = join(gyoker, ut);
    let tartalom = null;
    try {
      const st = lstatSync(teljes);
      if (st.isSymbolicLink()) hiba(ut, 'szimbolikus link (nem követjük)');
      else if (!st.isFile()) hiba(ut, 'nem közönséges fájl');
      else if (st.size > MAX_MERET) hiba(ut, 'túl nagy fájl');
      else tartalom = readFileSync(teljes);
    } catch (e) {
      if (e.code !== 'ENOENT') {
        const rejtve = tiltottSzavak.some((sz) => normal(ut).includes(sz));
        kilep(2, `${rejtve ? '(hely elrejtve)' : ut}: nem olvasható (${e.code ?? 'ismeretlen hiba'})`);
      }
      // A munkafából törölt, de még követett fájl: az index tartalmát nézzük.
      try {
        tartalom = git(['show', `:${ut}`]);
      } catch {
        continue; // sem a munkafában, sem az indexben: nem kerül commitba
      }
    }
    fajlEllenoriz(ut, tartalom);
  }
}

// ── Git-mód ──────────────────────────────────────────────────────────────────
function gitMod(revek) {
  // Annotált tagek: a teljes láncot kibontjuk (tag → tag → …), minden tag üzenetét és taggerét
  // nézzük; ha a lánc vége nem commit (blob, fa), a revíziót a rev-list helyett itt kezeljük.
  const commitRevek = [];
  for (const r of revek) {
    if (r.startsWith('-') || r.includes('..')) {
      commitRevek.push(r);
      continue;
    }
    let obj = r;
    let tipus;
    try {
      tipus = git(['cat-file', '-t', obj]).toString().trim();
    } catch {
      commitRevek.push(r); // a rev-list dönt az érvényességéről (zárt hiba)
      continue;
    }
    for (let melyseg = 0; tipus === 'tag'; melyseg++) {
      if (melyseg > 20) kilep(2, `Túl mély tag-lánc (${r}).`);
      const tag = git(['cat-file', 'tag', obj]);
      szovegEllenoriz(tag, `tag ${obj.slice(0, 12)}`);
      const fej = /^object ([0-9a-f]+)\ntype (\w+)\n/.exec(tag.toString('latin1'));
      if (!fej) kilep(2, `Értelmezhetetlen tag-objektum (${obj.slice(0, 12)}).`);
      obj = fej[1];
      tipus = fej[2];
    }
    if (tipus === 'commit') commitRevek.push(r);
    else if (tipus === 'blob') fajlEllenoriz('(tag által mutatott blob).txt', git(['cat-file', 'blob', obj]), `${obj.slice(0, 12)} `);
    else hiba(`${obj.slice(0, 12)}`, `${tipus} objektumra mutató ref (nem ellenőrizhető)`);
  }
  if (!commitRevek.some((r) => !r.startsWith('-'))) return;

  let commitok;
  try {
    commitok = git(['rev-list', ...commitRevek, '--']).toString('utf8').split('\n').filter(Boolean);
  } catch (e) {
    kilep(2, `A git rev-list nem futott le (${commitRevek.join(' ')}): ${String(e.stderr ?? e.message).trim()}`);
  }

  const latott = new Set();
  for (const c of commitok) {
    const rovid = c.slice(0, 12);
    szovegEllenoriz(git(['cat-file', 'commit', c]), `${rovid} (szerző/üzenet)`);
    let nyers;
    try {
      nyers = git(['diff-tree', '-r', '-z', '--root', '-m', '--no-renames', '--no-commit-id', '--no-ext-diff', c]).toString('utf8');
    } catch (e) {
      kilep(2, `A git diff-tree nem futott le (${rovid}): ${String(e.stderr ?? e.message).trim()}`);
    }
    const reszek = nyers.split('\0');
    for (let i = 0; i + 1 < reszek.length; i += 2) {
      const meta = reszek[i];
      const ut = reszek[i + 1];
      const m = /^:(\d{6}) (\d{6}) ([0-9a-f]+) ([0-9a-f]+) ([A-Z])\d*$/.exec(meta);
      if (!m || ut === undefined) kilep(2, `Értelmezhetetlen diff-tree sor (${rovid}).`);
      const [, , modUj, , shaUj, allapot] = m;
      const kulcs = `${shaUj}\0${ut}`;
      if (latott.has(kulcs)) continue;
      latott.add(kulcs);
      if (allapot === 'D' || NULLA_SHA.test(shaUj)) {
        altalanosSzabalyok(ut, `${rovid} ${ut} (útvonal)`);
        continue;
      }
      if (modUj === '160000') {
        hiba(`${rovid} ${ut}`, 'submodule');
        continue;
      }
      if (modUj === '120000') {
        hiba(`${rovid} ${ut}`, 'szimbolikus link');
        continue;
      }
      fajlEllenoriz(ut, git(['cat-file', 'blob', shaUj]), `${rovid} `);
    }
  }
}

if (gitRevek) gitMod(gitRevek);
else fajlMod();

if (hibak.length) {
  const egyedi = [...new Set(hibak)];
  console.error(`Tartalom-őr: ${egyedi.length} találat${tiltottTalalat ? ` (ebből a helyi tiltólistán: ${tiltottTalalat})` : ''}`);
  // A tiltólista-találat helyét is csak sorszámmal adjuk meg; az útvonal maga is tartalmazhatja a szót.
  for (const h of egyedi.slice(0, 200)) {
    const tiltott = h.endsWith('helyi tiltólista szava') || tiltottSzavak.some((sz) => normal(h).includes(sz));
    console.error(`  ${tiltott ? '(hely elrejtve): helyi tiltólista szava' : h}`);
  }
  if (egyedi.length > 200) console.error(`  … és még ${egyedi.length - 200}`);
  process.exit(1);
}
console.log(
  `Tartalom-őr: rendben (${gitRevek ? `git: ${gitRevek.join(' ')}` : 'fájlok'}${tiltottSzavak.length ? `, helyi tiltólistával: ${listaUtak.length} forrásból` : ', helyi tiltólista nélkül'}).`,
);

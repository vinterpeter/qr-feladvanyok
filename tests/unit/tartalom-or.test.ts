import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

/**
 * Tartalom-őr (terv 7.): korpusz a tiltott mintákra. A mintákat futásidőben
 * rakjuk össze, hogy ez a tesztfájl maga ne akadjon fenn a repó őrén.
 */
const OR = new URL('../../scripts/ellenoriz-tartalom.mjs', import.meta.url).pathname;
const NOREPLY = '84373965+vinterpeter' + '@users.noreply.github.com';
const ABSZ_MAC = '/' + 'Users/' + 'valaki/projekt';
const ABSZ_WIN = 'C:' + '\\' + 'Users' + '\\' + 'valaki';
const SZEMELYES = 'valaki' + '@' + 'gmail.com';
const TILTOTT = 'Kukutyin' + 'falva';
const DATA_PNG = 'data:' + 'image/png;base64,AAAA';
const DATA_JPEG = 'data:' + 'image/jpeg;base64,/9j/AAAA';
const TILTOTT_EKEZETES = 'Őrszem' + 'völgy'; // kitalált név, ékezettel

const mappak: string[] = [];
afterEach(() => {
  for (const m of mappak.splice(0)) rmSync(m, { recursive: true, force: true });
});

function repo(fajlok: Record<string, string>, opciok: { tiltolista?: string[] } = {}): string {
  const m = mkdtempSync(join(tmpdir(), 'qrf-or-'));
  mappak.push(m);
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: m });
  writeFileSync(join(m, '.gitignore'), 'node_modules/\n.helyi-tiltott-szavak.txt\n');
  for (const [nev, tartalom] of Object.entries(fajlok)) {
    mkdirSync(dirname(join(m, nev)), { recursive: true });
    writeFileSync(join(m, nev), tartalom);
  }
  if (opciok.tiltolista) writeFileSync(join(m, '.helyi-tiltott-szavak.txt'), opciok.tiltolista.join('\n') + '\n');
  return m;
}

// A CI-gépen nincs globális git-azonosság, ezért minden commitot író hívás magával hozza.
const AZONOSSAG = ['-c', 'user.name=vinterpeter', '-c', `user.email=${NOREPLY}`];

function commit(m: string, uzenet: string, email = NOREPLY) {
  execFileSync('git', ['add', '-A'], { cwd: m });
  execFileSync('git', ['-c', `user.name=vinterpeter`, '-c', `user.email=${email}`, 'commit', '-q', '-m', uzenet], { cwd: m });
}

function futtat(m: string, ...arg: string[]) {
  const r = spawnSync(process.execPath, [OR, '--gyoker', m, ...arg], { encoding: 'utf8', timeout: 20_000 });
  return { kod: r.status, ki: r.stdout + r.stderr };
}

const TOBBSOROS_IMAGE = `<svg>\n<image\n  href="${DATA_PNG}"/></svg>\n`;

describe('tartalom-őr – fájlmód (követett és még nem követett, nem kizárt fájlok)', () => {
  it('tiszta repó → 0', () => {
    const m = repo({ 'src/a.ts': 'export const a = 1;\n', 'LICENSE': 'MIT\n', 'scripts/hooks/pre-push': '#!/bin/sh\n' });
    expect(futtat(m).kod).toBe(0);
  });

  it.each([
    ['abszolút macOS-útvonal', { 'src/a.ts': `const p = '${ABSZ_MAC}';\n` }],
    ['abszolút Windows-útvonal', { 'README.md': `Lásd ${ABSZ_WIN}\n` }],
    ['személyes e-mail-cím', { 'README.md': `Írj: ${SZEMELYES}\n` }],
    ['nem engedélyezett kiterjesztés (kép)', { 'public/kep.png': 'x' }],
    ['kiterjesztés nélküli ismeretlen fájl', { 'Makefile': 'all:\n' }],
    ['beágyazott raszter az SVG-ben', { 'public/a.svg': `<svg><image href="${DATA_PNG}"/></svg>` }],
    ['külső hivatkozás az SVG-ben', { 'public/b.svg': '<svg><use href="https://pelda.hu/x.svg#a"/></svg>' }],
    ['külső URL a src-ben', { 'src/x.ts': "fetch('https://pelda.hu/api');\n" }],
    ['külső URL a HTML-ben', { 'index.html': '<script src="https://cdn.pelda.hu/x.js"></script>' }],
  ])('%s → hiba', (_nev, fajlok) => {
    const m = repo(fajlok as Record<string, string>);
    const r = futtat(m);
    expect(r.kod).toBe(1);
    expect(r.ki).toContain(Object.keys(fajlok)[0]!);
  });

  it('engedett: noreply cím, SITE_URL a src-ben, külső hivatkozás a README-ben', () => {
    const m = repo({
      'package.json': `{"author":"vinterpeter <${NOREPLY}>"}`,
      'src/build.ts': "export const SITE_URL = 'https://vinterpeter.github.io/qr-feladvanyok/';\n",
      'README.md': 'Forrás: https://github.com/twitter/twemoji\n',
      '.nvmrc': '22\n',
    });
    expect(futtat(m).kod).toBe(0);
  });

  it('a még nem követett fájlt is nézi, a kizártat nem', () => {
    const m = repo({ 'src/uj.ts': `// ${SZEMELYES}\n`, 'node_modules/x/kep.png': 'x' });
    const r = futtat(m);
    expect(r.kod).toBe(1);
    expect(r.ki).toContain('src/uj.ts');
    expect(r.ki).not.toContain('node_modules');
  });

  it('helyi tiltólista: talál, kis-nagybetűtől függetlenül, de a szót nem írja ki', () => {
    const m = repo({ 'README.md': `Üdv ${TILTOTT.toLowerCase()}ból\n` }, { tiltolista: ['# megjegyzés', TILTOTT] });
    const r = futtat(m);
    expect(r.kod).toBe(1);
    expect(r.ki.toLowerCase()).not.toContain(TILTOTT.toLowerCase());
    expect(r.ki).toMatch(/tiltólista/);
  });
});

describe('tartalom-őr – git-mód (diff, commit-üzenet, szerző)', () => {
  it('tiszta előzmény → 0', () => {
    const m = repo({ 'src/a.ts': 'export {};\n' });
    commit(m, 'Váz');
    expect(futtat(m, '--git', 'HEAD').kod).toBe(0);
  });

  it('személyes szerzői cím → hiba', () => {
    const m = repo({ 'src/a.ts': 'export {};\n' });
    commit(m, 'Váz', SZEMELYES);
    expect(futtat(m, '--git', 'HEAD').kod).toBe(1);
  });

  it('tiltott szó a commit-üzenetben → hiba', () => {
    const m = repo({ 'src/a.ts': 'export {};\n' }, { tiltolista: [TILTOTT] });
    commit(m, `Javítás ${TILTOTT} kérésére`);
    const r = futtat(m, '--git', 'HEAD');
    expect(r.kod).toBe(1);
    expect(r.ki).not.toContain(TILTOTT);
  });

  it('egy korábbi commitban szereplő, azóta törölt útvonal is hiba', () => {
    const m = repo({ 'src/a.ts': `const p = '${ABSZ_MAC}';\n` });
    commit(m, 'első');
    writeFileSync(join(m, 'src/a.ts'), 'export {};\n');
    commit(m, 'második');
    expect(futtat(m).kod).toBe(0);
    expect(futtat(m, '--git', 'HEAD').kod).toBe(1);
  });

  it('bináris fájl az előzményben → hiba', () => {
    const m = repo({});
    writeFileSync(join(m, 'adat.bin'), Buffer.from([0, 1, 2, 0, 255]));
    commit(m, 'bináris');
    expect(futtat(m, '--git', 'HEAD').kod).toBe(1);
  });

  it('új ág tartománya (--not --remotes) is értelmezhető', () => {
    const m = repo({ 'src/a.ts': 'export {};\n' });
    commit(m, 'Váz');
    expect(futtat(m, '--git', 'HEAD', '--not', '--remotes').kod).toBe(0);
  });

  it('érvénytelen tartomány → 2 (zártan hibázik)', () => {
    const m = repo({ 'src/a.ts': 'export {};\n' });
    commit(m, 'Váz');
    expect(futtat(m, '--git', 'nincs-ilyen-ag').kod).toBe(2);
  });
});

describe('tartalom-őr – az 1. kódreview reprodukciói (B1–B9)', () => {
  it('B1: hook módban hiányzó tiltólista → 2 (zárt hiba)', () => {
    const m = repo({ 'src/a.ts': 'export {};\n' });
    commit(m, 'Váz');
    expect(futtat(m, '--hook', '--git', 'HEAD').kod).toBe(2);
  });

  it('B1: hook módban üres tiltólista → 2', () => {
    const m = repo({ 'src/a.ts': 'export {};\n' }, { tiltolista: ['# csak megjegyzés'] });
    commit(m, 'Váz');
    expect(futtat(m, '--hook', '--git', 'HEAD').kod).toBe(2);
  });

  it('B1: worktree-ben a fő munkafa tiltólistáját is megtalálja', () => {
    const m = repo({ 'src/a.ts': 'export {};\n' }, { tiltolista: [TILTOTT] });
    commit(m, 'Váz');
    const wt = mkdtempSync(join(tmpdir(), 'qrf-wt-'));
    mappak.push(wt);
    rmSync(wt, { recursive: true, force: true });
    execFileSync('git', ['worktree', 'add', '-q', wt, '-b', 'fel'], { cwd: m });
    writeFileSync(join(wt, 'z.ts'), `// ${TILTOTT} kedvence\n`);
    commit(wt, 'új');
    const r = spawnSync(process.execPath, [OR, '--gyoker', wt, '--hook', '--git', 'HEAD'], { encoding: 'utf8' });
    expect(r.status).toBe(1);
  });

  it('B1: a QRF_TILTOLISTA útvonalon megadott listát is használja', () => {
    const m = repo({ 'README.md': `${TILTOTT}\n` });
    const lista = join(m, '..', `lista-${Date.now()}.txt`);
    writeFileSync(lista, `${TILTOTT}\n`);
    mappak.push(lista);
    const r = spawnSync(process.execPath, [OR, '--gyoker', m], { encoding: 'utf8', env: { ...process.env, QRF_TILTOLISTA: lista } });
    expect(r.status).toBe(1);
  });

  for (const [beallitas, ertek] of [['log.showRoot', 'false'], ['diff.noprefix', 'true'], ['core.quotePath', 'true']] as const) {
    it(`B2: a git-mód független a(z) ${beallitas}=${ertek} beállítástól`, () => {
      const m = repo({ 'src/a.ts': `const p = '${ABSZ_MAC}';\n`, 'public/k.png': 'x', 'src/ő.ts': "fetch('https://pelda.hu');\n" });
      execFileSync('git', ['config', beallitas, ertek], { cwd: m });
      commit(m, 'első');
      const r = futtat(m, '--git', 'HEAD', '--not', '--remotes');
      expect(r.kod).toBe(1);
      expect(r.ki).toContain('src/a.ts');
      expect(r.ki).toContain('public/k.png');
      expect(r.ki).toContain('src/ő.ts');
    });
  }

  it('B3: több sorra tördelt <image> elem fájl- és git-módban is hiba', () => {
    const m = repo({ 'src/kép.svg': TOBBSOROS_IMAGE });
    expect(futtat(m).kod).toBe(1);
    commit(m, 'kép');
    expect(futtat(m, '--git', 'HEAD').kod).toBe(1);
  });

  it('B3: raszteres data-URI bármely szöveges fájlban hiba, az SVG data-URI nem', () => {
    expect(futtat(repo({ 'src/a.css': `.x { background: url(${DATA_JPEG}); }\n` })).kod).toBe(1);
    expect(futtat(repo({ 'src/b.css': ".x { background: url('data:image/svg+xml,%3Csvg%3E'); }\n" })).kod).toBe(0);
  });

  it('B4: a fájlnévben lévő tiltott szó (ékezetes, üres fájl) fájl- és git-módban is hiba', () => {
    const nev = `doc/${TILTOTT_EKEZETES.toLowerCase()}-feladat.md`;
    const m = repo({ [nev]: '', 'doc/kukutyin.md': 'x' }, { tiltolista: [TILTOTT_EKEZETES] });
    const r = futtat(m);
    expect(r.kod).toBe(1);
    expect(r.ki.toLowerCase()).not.toContain(TILTOTT_EKEZETES.toLowerCase());
    commit(m, 'doksi');
    expect(futtat(m, '--git', 'HEAD').kod).toBe(1);
  });

  it('B5: NFD alakú és ékezet nélküli írásmód is találat', () => {
    const nfd = repo({ 'n.md': `Szia ${TILTOTT_EKEZETES}\n`.normalize('NFD') }, { tiltolista: [TILTOTT_EKEZETES] });
    expect(futtat(nfd).kod).toBe(1);
    const ascii = repo({ 'n.md': 'Szia orszemvolgy\n' }, { tiltolista: [TILTOTT_EKEZETES] });
    expect(futtat(ascii).kod).toBe(1);
  });

  it('B6: merge-commitban bevitt tartalom („evil merge”) is hiba', () => {
    const m = repo({ 'src/a.ts': 'export {};\n' });
    commit(m, 'alap');
    execFileSync('git', ['checkout', '-q', '-b', 'ag'], { cwd: m });
    writeFileSync(join(m, 'src/b.ts'), 'export const b = 1;\n');
    commit(m, 'ág');
    execFileSync('git', ['checkout', '-q', 'main'], { cwd: m });
    writeFileSync(join(m, 'src/c.ts'), 'export const c = 1;\n');
    commit(m, 'fő');
    execFileSync('git', [...AZONOSSAG, 'merge', '-q', '--no-ff', '--no-commit', 'ag'], { cwd: m });
    writeFileSync(join(m, 'src/m.ts'), `const p = '${ABSZ_MAC}';\n`);
    commit(m, 'merge');
    expect(futtat(m, '--git', 'HEAD~1..HEAD').kod).toBe(1);
  });

  it('B7: annotált tag személyes taggerrel vagy tiltott szóval → hiba', () => {
    const m = repo({ 'src/a.ts': 'export {};\n' }, { tiltolista: [TILTOTT] });
    commit(m, 'Váz');
    execFileSync('git', ['-c', `user.name=x`, '-c', `user.email=${SZEMELYES}`, 'tag', '-a', 'v1', '-m', 'kiadás'], { cwd: m });
    const sha = execFileSync('git', ['rev-parse', 'v1'], { cwd: m }).toString().trim();
    expect(futtat(m, '--git', sha).kod).toBe(1);
    execFileSync('git', ['-c', 'user.name=vinterpeter', '-c', `user.email=${NOREPLY}`, 'tag', '-a', 'v2', '-m', `${TILTOTT} kérésére`], { cwd: m });
    const sha2 = execFileSync('git', ['rev-parse', 'v2'], { cwd: m }).toString().trim();
    expect(futtat(m, '--git', sha2).kod).toBe(1);
  });

  it('B8: nagyon hosszú, @ nélküli sor gyorsan lefut, és hibát ad', () => {
    const m = repo({ 'x.md': 'a'.repeat(80_000) + '\n' });
    const kezd = Date.now();
    const r = futtat(m);
    expect(Date.now() - kezd).toBeLessThan(3000);
    expect(r.kod).toBe(1);
  });

  it('B9: protokoll-relatív URL a HTML-ben és külső URL a src-en kívüli CSS-ben hiba', () => {
    expect(futtat(repo({ 'index.html': '<script src="//cdn.pelda.hu/x.js"></script>\n' })).kod).toBe(1);
    expect(futtat(repo({ 'public/a.css': '@import url(https://pelda.hu/a.css);\n' })).kod).toBe(1);
    expect(futtat(repo({ 'src/a.ts': '// megjegyzés\nexport const x = 1; //rövid\n' })).kod).toBe(0);
  });
});

describe('tartalom-őr – a 2. kódreview reprodukciói (D1–D6)', () => {
  it('D1: nem UTF-8 (Latin-1) szöveg → hiba', () => {
    const m = repo({}, { tiltolista: [TILTOTT] });
    writeFileSync(join(m, 'i.txt'), Buffer.from([0x4b, 0xfc, 0x6b, 0x0a]));
    expect(futtat(m).kod).toBe(1);
    commit(m, 'latin');
    expect(futtat(m, '--git', 'HEAD').kod).toBe(1);
  });

  it('D1: BOM-os UTF-8 rendben', () => {
    const m = repo({ 'a.md': '\ufeffSzia\n' });
    expect(futtat(m).kod).toBe(0);
  });

  it('D2: blobra mutató tag és beágyazott annotált tag → hiba', () => {
    const m = repo({ 'src/a.ts': 'export {};\n' }, { tiltolista: [TILTOTT] });
    commit(m, 'Váz');
    const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: m, input: `${TILTOTT}\n` }).toString().trim();
    execFileSync('git', [...AZONOSSAG, 'tag', '-a', '-m', 'ok', 'blobtag', blob], { cwd: m });
    expect(futtat(m, '--git', execFileSync('git', ['rev-parse', 'blobtag'], { cwd: m }).toString().trim()).kod).not.toBe(0);
    execFileSync('git', [...AZONOSSAG, 'tag', '-a', '-m', `${TILTOTT}`, 'belso', 'main'], { cwd: m });
    execFileSync('git', [...AZONOSSAG, 'tag', '-a', '-m', 'ok', 'kulso', 'belso'], { cwd: m });
    expect(futtat(m, '--git', execFileSync('git', ['rev-parse', 'kulso'], { cwd: m }).toString().trim()).kod).toBe(1);
  });

  it('D3: base64-es SVG data-URI → hiba, URL-kódolt SVG data-URI rendben', () => {
    expect(futtat(repo({ 'a.css': `.a{background:url(${'data:' + 'image/svg+xml;base64'},PHN2Zz48L3N2Zz4=)}\n` })).kod).toBe(1);
    expect(futtat(repo({ 'b.css': ".a{background:url('data:image/svg+xml,%3Csvg%3E%3C/svg%3E')}\n" })).kod).toBe(0);
  });

  it('D5: a QRF_TILTOLISTA a helyi listával egyesül, nem írja felül', () => {
    const m = repo({ 'README.md': `${TILTOTT}\n` }, { tiltolista: [TILTOTT] });
    const masik = join(m, '..', `masik-${Date.now()}.txt`);
    writeFileSync(masik, 'egeszenmas\n');
    mappak.push(masik);
    const r = spawnSync(process.execPath, [OR, '--gyoker', m], { encoding: 'utf8', env: { ...process.env, QRF_TILTOLISTA: masik } });
    expect(r.status).toBe(1);
  });
});


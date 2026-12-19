import { execFileSync, spawnSync } from 'node:child_process';
import { accessSync, chmodSync, constants, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const gyoker = new URL('../../', import.meta.url).pathname;

describe('helyi pre-push hook (terv 7.)', () => {
  it('a core.hooksPath a scripts/hooks mappára mutat', () => {
    const ertek = execFileSync('git', ['config', '--get', 'core.hooksPath'], { cwd: gyoker }).toString().trim();
    expect(ertek).toBe('scripts/hooks');
  });

  it('a pre-push hook létezik és futtatható', () => {
    expect(() => accessSync(`${gyoker}scripts/hooks/pre-push`, constants.X_OK)).not.toThrow();
  });

  it('a hook a tartalom-őrt a pusholt tartományra futtatja', () => {
    const hook = readFileSync(`${gyoker}scripts/hooks/pre-push`, 'utf8');
    expect(hook).toContain('ellenoriz-tartalom.mjs');
    expect(hook).toContain('--not --remotes');
  });

  it('a package.json prepare-szkriptje beállítja a hook-mappát (friss klónban, CI-ben is)', () => {
    const pkg = JSON.parse(readFileSync(`${gyoker}package.json`, 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts.prepare).toContain('core.hooksPath scripts/hooks');
  });
});

describe('pre-push hook viselkedése valódi pushsal (1. kódreview A9, B1, B7)', () => {
  const NOREPLY = '84373965+vinterpeter' + '@users.noreply.github.com';
  const SZEMELYES = 'valaki' + '@' + 'gmail.com';
  const TILTOTT = 'Kukutyin' + 'falva';
  const mappak: string[] = [];
  afterEach(() => {
    for (const m of mappak.splice(0)) rmSync(m, { recursive: true, force: true });
  });

  function kornyezet(tiltolista: string[] | null) {
    const alap = mkdtempSync(join(tmpdir(), 'qrf-hook-'));
    mappak.push(alap);
    const tavoli = join(alap, 'tavoli.git');
    const m = join(alap, 'helyi');
    execFileSync('git', ['init', '-q', '--bare', tavoli]);
    execFileSync('git', ['init', '-q', '-b', 'main', m]);
    mkdirSync(join(m, 'scripts/hooks'), { recursive: true });
    copyFileSync(`${gyoker}scripts/ellenoriz-tartalom.mjs`, join(m, 'scripts/ellenoriz-tartalom.mjs'));
    copyFileSync(`${gyoker}scripts/hooks/pre-push`, join(m, 'scripts/hooks/pre-push'));
    chmodSync(join(m, 'scripts/hooks/pre-push'), 0o755);
    writeFileSync(join(m, '.gitignore'), '.helyi-tiltott-szavak.txt\n');
    if (tiltolista) writeFileSync(join(m, '.helyi-tiltott-szavak.txt'), tiltolista.join('\n') + '\n');
    const g = (...a: string[]) => execFileSync('git', a, { cwd: m, stdio: 'pipe' }).toString();
    g('config', 'core.hooksPath', 'scripts/hooks');
    g('config', 'user.name', 'vinterpeter');
    g('config', 'user.email', NOREPLY);
    g('remote', 'add', 'origin', tavoli);
    const push = (...a: string[]) => spawnSync('git', ['push', '-q', 'origin', ...a], { cwd: m, encoding: 'utf8' }).status;
    const ir = (nev: string, tartalom: string, uzenet: string, email = NOREPLY) => {
      writeFileSync(join(m, nev), tartalom);
      g('add', '-A');
      g('-c', `user.email=${email}`, 'commit', '-q', '-m', uzenet);
    };
    return { m, g, push, ir };
  }

  it('tiszta új ág és meglévő ág pusholható; ág törlése is', () => {
    const k = kornyezet([TILTOTT]);
    k.ir('a.ts', 'export {};\n', 'Váz');
    expect(k.push('main')).toBe(0);
    k.ir('b.ts', 'export {};\n', 'Második');
    expect(k.push('main')).toBe(0);
    k.g('branch', 'mellek');
    expect(k.push('mellek')).toBe(0);
    expect(k.push('--delete', 'mellek')).toBe(0);
  });

  it('személyes szerzői cím → a push elutasítva, a távoli ág nem változik', () => {
    const k = kornyezet([TILTOTT]);
    k.ir('a.ts', 'export {};\n', 'Váz');
    expect(k.push('main')).toBe(0);
    k.ir('b.ts', 'export {};\n', 'Második', SZEMELYES);
    expect(k.push('main')).not.toBe(0);
    const tavoli = execFileSync('git', ['ls-remote', 'origin', 'refs/heads/main'], { cwd: k.m }).toString().split('\t')[0];
    expect(tavoli).toBe(k.g('rev-parse', 'HEAD~1').trim());
  });

  it('hiányzó helyi tiltólistánál a push elutasítva (zárt hiba)', () => {
    const k = kornyezet(null);
    k.ir('a.ts', 'export {};\n', 'Váz');
    expect(k.push('main')).not.toBe(0);
  });

  it('annotált tag tiltott szóval → elutasítva', () => {
    const k = kornyezet([TILTOTT]);
    k.ir('a.ts', 'export {};\n', 'Váz');
    expect(k.push('main')).toBe(0);
    k.g('tag', '-a', 'v1', '-m', `${TILTOTT} kérésére`);
    expect(k.push('v1')).not.toBe(0);
  });

  it('D4: egy másik remote-on már meglévő commit az originra pusholva is ellenőrzött', () => {
    const k = kornyezet([TILTOTT]);
    k.ir('a.ts', 'export {};\n', 'Váz');
    expect(k.push('main')).toBe(0);
    const priv = join(k.m, '..', 'priv.git');
    execFileSync('git', ['init', '-q', '--bare', priv]);
    k.g('remote', 'add', 'priv', priv);
    k.ir('b.ts', `// ${TILTOTT}\n`, 'Második');
    expect(spawnSync('git', ['push', '-q', '--no-verify', 'priv', 'main'], { cwd: k.m }).status).toBe(0);
    expect(k.push('main')).not.toBe(0);
  });

  it('a nem követett, kizáratlan fájl nem akasztja meg a pusht (nem kerül ki)', () => {
    const k = kornyezet([TILTOTT]);
    k.ir('a.ts', 'export {};\n', 'Váz');
    writeFileSync(join(k.m, 'kepernyokep.png'), 'x');
    expect(k.push('main')).toBe(0);
  });
});

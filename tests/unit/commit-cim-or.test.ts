import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error – típus nélküli .mjs szkript
import { commitHibak } from '../../scripts/commit-cim-or.mjs';

const OR = new URL('../../scripts/commit-cim-or.mjs', import.meta.url).pathname;
const GH = ['github', 'com'].join('.');
const JO = ['84373965+vinterpeter', `users.noreply.${GH}`].join('@');
const IDEGEN = ['valaki', 'pelda.hu'].join('@');

const mappak: string[] = [];
afterEach(() => {
  for (const m of mappak.splice(0)) rmSync(m, { recursive: true, force: true });
});

function repo(email: string, uzenet: string): string {
  const m = mkdtempSync(join(tmpdir(), 'qrf-cimor-'));
  mappak.push(m);
  const git = (...a: string[]) => execFileSync('git', a, { cwd: m, env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' } });
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'vinterpeter');
  git('config', 'user.email', email);
  git('config', 'commit.gpgsign', 'false');
  writeFileSync(join(m, 'a.txt'), 'a');
  git('add', '.');
  git('commit', '-q', '-m', uzenet);
  return m;
}

const futtat = (cwd: string, mod: string) => spawnSync(process.execPath, [OR, mod, 'HEAD'], { cwd, encoding: 'utf8' });

describe('commit-cím-őr (terv 7., TC-GIT-01)', () => {
  it('engedett címek', () => {
    for (const c of [JO, `noreply@${GH}`, `support@${GH}`, `dependabot[bot]@users.noreply.${GH}`]) {
      expect(commitHibak({ szerzo: c, bekuldo: c, uzenet: 'x' }), c).toEqual([]);
    }
  });

  it('idegen szerző, beküldő, e-mail és Co-Authored-By az üzenetben', () => {
    expect(commitHibak({ szerzo: IDEGEN, bekuldo: JO, uzenet: 'x' })).toEqual(['szerző címe nem engedett']);
    expect(commitHibak({ szerzo: JO, bekuldo: IDEGEN, uzenet: 'x' })).toEqual(['beküldő címe nem engedett']);
    expect(commitHibak({ szerzo: JO, bekuldo: JO, uzenet: `írj ide: ${IDEGEN}` })).toEqual(['e-mail-cím az üzenetben']);
    expect(commitHibak({ szerzo: JO, bekuldo: JO, uzenet: `x\n\nCo-authored-by: Bot <${JO}>` })).toEqual(['Co-Authored-By sor az üzenetben']);
  });

  it('PR-módban blokkol, main-módban csak figyelmeztet', () => {
    const m = repo(IDEGEN, 'x');
    const b = futtat(m, '--blokkol');
    expect(b.status).toBe(1);
    expect(b.stdout).toContain('::error::');
    expect(b.stdout).not.toContain(IDEGEN);
    const f = futtat(m, '--figyelmeztet');
    expect(f.status).toBe(0);
    expect(f.stdout).toContain('::warning::');
    expect(futtat(repo(JO, 'jó'), '--blokkol').status).toBe(0);
  });

  it('hibás hívás → 2', () => {
    expect(spawnSync(process.execPath, [OR, '--rossz'], { encoding: 'utf8' }).status).toBe(2);
  });
});

import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mdHtml } from '../../scripts/md-html';
import { buildAzonosito, rovidBuild } from '../../src/core/build';

const gyoker = resolve(import.meta.dirname, '../..');

describe('licencoldal forrása (TC-LIC-01, KH16)', () => {
  it('a LICENSE MIT, a HARMADIK-FELEK.md létezik', () => {
    expect(readFileSync(resolve(gyoker, 'LICENSE'), 'utf8')).toMatch(/^MIT License/);
    expect(existsSync(resolve(gyoker, 'HARMADIK-FELEK.md'))).toBe(true);
  });

  it('minden futásidejű függőség szerepel a HARMADIK-FELEK.md-ben', () => {
    const pkg = JSON.parse(readFileSync(resolve(gyoker, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> };
    const md = readFileSync(resolve(gyoker, 'HARMADIK-FELEK.md'), 'utf8');
    for (const nev of Object.keys(pkg.dependencies ?? {})) expect(md, nev).toContain(nev);
  });

  it('TC-LIC-01 teljes alakja: jsqr, qrcode-generator, @twemoji/svg licenccel, Twemoji CC-BY 4.0', () => {
    const md = readFileSync(resolve(gyoker, 'HARMADIK-FELEK.md'), 'utf8');
    const szakasz = (cim: string) => md.split(/^### /m).find((s) => s.startsWith(cim)) ?? '';
    expect(szakasz('qrcode-generator')).toMatch(/Licenc: MIT/);
    expect(szakasz('jsqr')).toMatch(/Apache License 2\.0/);
    expect(szakasz('Twemoji')).toMatch(/CC-BY 4\.0/);
    expect(szakasz('Twemoji')).toContain('@twemoji/svg');
    expect(szakasz('Twemoji')).toMatch(/Twitter, Inc\./);
    expect(readFileSync(resolve(gyoker, 'LICENSE'), 'utf8')).toMatch(/Copyright \(c\) \d{4} vinterpeter/);
  });
});

describe('md → html', () => {
  it('escape-el, és csak https hivatkozást enged', () => {
    const h = mdHtml('# Cím <b>\n\nSzöveg <script>alert(1)</script> [jó](https://example.org/a) [rossz](javascript:alert(1)) [rel](/x)\n\n- **egy**\n- `kettő`');
    expect(h).not.toMatch(/<script|<b>|javascript:"|href="\/x"/);
    expect(h).toContain('<h2>Cím &lt;b&gt;</h2>');
    expect(h).toContain('<a href="https://example.org/a" rel="noopener noreferrer">jó</a>');
    expect(h).toContain('[rossz](javascript:alert(1))');
    expect(h).toContain('<ul><li><strong>egy</strong></li><li><code>kettő</code></li></ul>');
  });
});

describe('build-azonosító (D13, B4)', () => {
  it('a metából olvas, SHA-nál 7 karakter', () => {
    const sha = 'a'.repeat(40);
    expect(buildAzonosito({ querySelector: () => ({ content: sha }) as never })).toBe(sha);
    expect(buildAzonosito({ querySelector: () => null })).toBe('dev');
    expect(rovidBuild(sha)).toBe('aaaaaaa');
    expect(rovidBuild('dev')).toBe('dev');
  });
});

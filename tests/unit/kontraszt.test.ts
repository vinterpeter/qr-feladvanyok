import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** WCAG relatív fénysűrűség és kontrasztarány (TC-ELR-04 képlete). */
function fenysuruseg(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`nem #rrggbb szín: ${hex}`);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1]!.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function kontraszt(a: string, b: string): number {
  const [l1, l2] = [fenysuruseg(a), fenysuruseg(b)].sort((x, y) => y - x) as [number, number];
  return (l1 + 0.05) / (l2 + 0.05);
}

function tokenek(): Map<string, string> {
  const css = readFileSync(new URL('../../src/styles/tokenek.css', import.meta.url), 'utf8');
  const t = new Map<string, string>();
  for (const m of css.matchAll(/(--szin-[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) t.set(m[1]!, m[2]!);
  return t;
}

describe('kontraszt-tokenek (KH12, TC-ELR-04)', () => {
  it('a képlet a tesztesetek számpéldáit adja', () => {
    expect(kontraszt('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(kontraszt('#767676', '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(kontraszt('#777777', '#ffffff')).toBeLessThan(4.5);
  });

  // A fő szín/háttér párok; a feladványok saját párjai az U2–U5-ben bővülnek.
  const parok: Array<[string, string]> = [
    ['--szin-szoveg', '--szin-hatter'],
    ['--szin-szoveg', '--szin-jatekter'],
    ['--szin-gomb-szoveg', '--szin-gomb-uj'],
    ['--szin-gomb-szoveg', '--szin-gomb-ujra'],
    ['--szin-gomb-szoveg', '--szin-gomb-hang'],
    ['--szin-gomb-szoveg', '--szin-gomb-masik'],
    ['--szin-jutalom-szoveg', '--szin-jutalom-hatter'],
    ['--szin-keret', '--szin-jatekter'],
    ['--szin-fokusz', '--szin-hatter'],
  ];

  it.each(parok)('%s a(z) %s háttéren ≥ 4,5:1', (elo, hat) => {
    const t = tokenek();
    const a = t.get(elo);
    const b = t.get(hat);
    expect(a, `${elo} hiányzik`).toBeDefined();
    expect(b, `${hat} hiányzik`).toBeDefined();
    expect(kontraszt(a!, b!)).toBeGreaterThanOrEqual(4.5);
  });
});

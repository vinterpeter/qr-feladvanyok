import { describe, expect, it } from 'vitest';
import { mondatokSzama, szavakSzama, utasitasMegfelel } from '../../src/core/keret';

describe('utasítás hossza (KH8, B10, TC-UTAS-01)', () => {
  it('szószámlálás: írásjel nem szó', () => {
    expect(szavakSzama('Vezesd el a robotot a zászlóig a nyilakkal!')).toBe(8);
    expect(szavakSzama('Nyisd ki a lakatot – nézd a képeket!')).toBe(7);
    expect(szavakSzama('  3 + 4 = 7  ')).toBe(3);
    expect(szavakSzama('')).toBe(0);
  });

  it('mondatszámlálás', () => {
    expect(mondatokSzama('Kösd össze a párokat!')).toBe(1);
    expect(mondatokSzama('Forgasd a darabokat. Gyújtsd meg az izzót!')).toBe(2);
    expect(mondatokSzama('Egy. Kettő! Három?')).toBe(3);
    expect(mondatokSzama('Nincs írásjel a végén')).toBe(1);
  });

  it('megfelelés: ≤ 2 mondat és ≤ 12 szó, nem csupa nagybetű', () => {
    expect(utasitasMegfelel('Vezesd el a robotot a zászlóig a nyilakkal!')).toBe(true);
    const tizenketto = 'egy kettő három négy öt hat hét nyolc kilenc tíz tizenegy tizenkettő.';
    expect(utasitasMegfelel(`E${tizenketto.slice(1)}`)).toBe(true);
    expect(utasitasMegfelel(`E${tizenketto.slice(1)} tizenhárom`)).toBe(false);
    expect(utasitasMegfelel('Egy. Kettő. Három.')).toBe(false);
    expect(utasitasMegfelel('KÖSD ÖSSZE A PÁROKAT!')).toBe(false);
    expect(utasitasMegfelel('')).toBe(false);
  });
});

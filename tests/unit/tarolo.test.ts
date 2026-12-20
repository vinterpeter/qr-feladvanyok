import { describe, expect, it } from 'vitest';
import { MAX_NYERS_HOSSZ, TAROLO_KULCS, ertelmez, ujTarolo } from '../../src/core/tarolo';

function alTar(kezdo: Record<string, string> = {}, { dobOlvas = false, dobIr = false } = {}) {
  const m = new Map(Object.entries(kezdo));
  return {
    m,
    localStorage: {
      getItem(k: string) {
        if (dobOlvas) throw new Error('SecurityError');
        return m.get(k) ?? null;
      },
      setItem(k: string, v: string) {
        if (dobIr) throw new Error('QuotaExceededError');
        m.set(k, v);
      },
    },
  };
}

const u = (i: number) => i.toString(16).padStart(16, '0');

describe('tároló (D8, TC-ISM)', () => {
  it('megőrzi típusonként az utolsó 10 azonosítót, és újratöltés után is visszaadja (ISM-02, 03)', () => {
    const w = alTar();
    const t = ujTarolo(w);
    for (let i = 1; i <= 15; i++) t.hozzaad('robot', u(i));
    expect(t.lista('robot')).toEqual(Array.from({ length: 10 }, (_, k) => u(k + 6)));
    const ujra = ujTarolo(w);
    expect(ujra.lista('robot')).toEqual(t.lista('robot'));
    expect(JSON.parse(w.m.get(TAROLO_KULCS)!)).toEqual({ v: 1, utolso: { robot: t.lista('robot') } });
  });

  it('a meglepetés utolsó típusát is tárolja, csak érvényes azonosítót (A1, MEGL-07)', () => {
    const w = alTar();
    const t = ujTarolo(w);
    t.utolsoTipusBeallit('kabel');
    t.utolsoTipusBeallit('xyz' as never);
    expect(ujTarolo(w).utolsoTipus()).toBe('kabel');
  });

  it.each([
    ['{'],
    ['42'],
    ['null'],
    ['[]'],
    ['"x"'.repeat(1)],
    [JSON.stringify({ v: 2, utolso: {} })],
    [JSON.stringify({ v: 1, utolso: {}, ismeretlen: 1 })],
    [JSON.stringify({ v: 1, utolso: { ismeretlen: [] } })],
    [JSON.stringify({ v: 1, utolso: { robot: ['<img src=x onerror=alert(1)>'] } })],
    [JSON.stringify({ v: 1, utolso: { robot: Array.from({ length: 11 }, (_, i) => u(i)) } })],
    [JSON.stringify({ v: 1, utolso: { robot: [1] } })],
    [JSON.stringify({ v: 1, utolso: {}, utolsoTipus: '<script>' })],
    [JSON.stringify({ v: 1, utolso: {}, utolsoTipus: 'x'.repeat(100_000) })],
    ['{"v":1,"utolso":{"__proto__":["a"]}}'],
    ['x'.repeat(MAX_NYERS_HOSSZ + 1)],
  ])('sérült érték eldobva, üres állapot, a következő mentés érvényes (ISM-06): %#', (nyers) => {
    expect(ertelmez(nyers)).toBeNull();
    const w = alTar({ [TAROLO_KULCS]: nyers });
    const t = ujTarolo(w);
    expect(t.lista('robot')).toEqual([]);
    expect(t.utolsoTipus()).toBeNull();
    t.hozzaad('robot', u(1));
    expect(ertelmez(w.m.get(TAROLO_KULCS)!)).toEqual({ v: 1, utolso: { robot: [u(1)] } });
  });

  it('érvényes állapotot elfogad', () => {
    const a = { v: 1, utolso: { robot: [u(1)], szokitalalo: ['csiga'] }, utolsoTipus: 'robot' };
    expect(ertelmez(JSON.stringify(a))).toEqual(a);
  });

  it('elérhetetlen tároló: memóriában fut tovább, nem dob (ISM-07, B14)', () => {
    for (const w of [alTar({}, { dobOlvas: true }), alTar({}, { dobIr: true }), {}, { localStorage: undefined }]) {
      const t = ujTarolo(w);
      for (let i = 1; i <= 11; i++) t.hozzaad('robot', u(i));
      t.utolsoTipusBeallit('robot');
      expect(t.lista('robot')).toHaveLength(10);
      expect(t.utolsoTipus()).toBe('robot');
    }
  });
});

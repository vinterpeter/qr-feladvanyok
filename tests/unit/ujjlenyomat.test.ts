import { describe, expect, it } from 'vitest';
import { fnv1a64, kanonikusJson, ujjlenyomat } from '../../src/core/ujjlenyomat';

describe('ujjlenyomat – kanonikus JSON + FNV-1a 64 bit (D9)', () => {
  it('FNV-1a 64 a hivatalos tesztvektorokra', () => {
    expect(fnv1a64('')).toBe('cbf29ce484222325');
    expect(fnv1a64('a')).toBe('af63dc4c8601ec8c');
    expect(fnv1a64('foobar')).toBe('85944171f73967e8');
  });

  it('UTF-8 bájtokon számol (ékezetes szöveg)', () => {
    const h = fnv1a64('árvíztűrő');
    expect(h).toMatch(/^[0-9a-f]{16}$/);
    expect(h).not.toBe(fnv1a64('arvizturo'));
  });

  it('a kulcsok sorrendje nem számít, a tömbök sorrendje igen', () => {
    expect(kanonikusJson({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe('{"a":[2,{"c":2,"d":1}],"b":1}');
    expect(kanonikusJson({ x: 1, y: 2 })).toBe(kanonikusJson({ y: 2, x: 1 }));
    expect(kanonikusJson([1, 2])).not.toBe(kanonikusJson([2, 1]));
  });

  it('szövegek és különleges karakterek JSON-szerűen kódolva', () => {
    expect(kanonikusJson({ s: 'a"b\\c\n' })).toBe('{"s":"a\\"b\\\\c\\n"}');
    expect(kanonikusJson({ t: true, n: null, z: 0, m: -2.5 })).toBe('{"m":-2.5,"n":null,"t":true,"z":0}');
  });

  it('a saját "__proto__" kulcsot adatként kezeli (nincs prototípus-szennyezés)', () => {
    const o = JSON.parse('{"__proto__":{"x":1},"a":2}') as Record<string, unknown>;
    expect(kanonikusJson(o)).toBe('{"__proto__":{"x":1},"a":2}');
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  it('nem leírható értéknél zártan hibázik (nem hagyja ki csendben)', () => {
    for (const rossz of [
      { a: undefined },
      { a: Number.NaN },
      { a: Number.POSITIVE_INFINITY },
      { a: () => 1 },
      { a: new Map() },
      { a: new Date(0) },
      { a: 10n },
      { a: Symbol('x') },
      [undefined],
    ]) {
      expect(() => kanonikusJson(rossz)).toThrow(TypeError);
    }
  });

  it('körkörös hivatkozásra hibát dob', () => {
    const o: Record<string, unknown> = {};
    o.en = o;
    expect(() => kanonikusJson(o)).toThrow(TypeError);
  });

  it('ujjlenyomat(): 16 hex jegy, szerkezetre stabil, eltérő szerkezetre eltér', () => {
    const p1 = { racs: [[0, 1], [1, 0]], start: { x: 1, y: 1 } };
    const p2 = { start: { y: 1, x: 1 }, racs: [[0, 1], [1, 0]] };
    const p3 = { racs: [[0, 1], [0, 1]], start: { x: 1, y: 1 } };
    expect(ujjlenyomat(p1)).toMatch(/^[0-9a-f]{16}$/);
    expect(ujjlenyomat(p1)).toBe(ujjlenyomat(p2));
    expect(ujjlenyomat(p1)).not.toBe(ujjlenyomat(p3));
  });
});

/**
 * Pálya-ujjlenyomat (terv D9): kanonikus JSON (rendezett kulcsok) → FNV-1a 64 bit,
 * 16 hexadecimális jegy. Amit nem tud egyértelműen leírni, arra hibát dob.
 */

function kodol(ertek: unknown, ut: Set<object>): string {
  if (ertek === null) return 'null';
  switch (typeof ertek) {
    case 'boolean':
      return ertek ? 'true' : 'false';
    case 'number':
      if (!Number.isFinite(ertek)) throw new TypeError(`Nem véges szám: ${ertek}`);
      return JSON.stringify(ertek);
    case 'string':
      return JSON.stringify(ertek);
    case 'object':
      break;
    default:
      throw new TypeError(`Nem leírható típus: ${typeof ertek}`);
  }
  const o = ertek as object;
  if (ut.has(o)) throw new TypeError('Körkörös hivatkozás.');
  ut.add(o);
  let ki: string;
  if (Array.isArray(o)) {
    const elemek: string[] = [];
    for (let i = 0; i < o.length; i++) {
      if (!(i in o)) throw new TypeError('Lyukas tömb.');
      elemek.push(kodol(o[i], ut));
    }
    ki = `[${elemek.join(',')}]`;
  } else {
    const proto = Object.getPrototypeOf(o) as unknown;
    if (proto !== Object.prototype && proto !== null) {
      throw new TypeError(`Csak sima objektum írható le, ez nem az: ${Object.prototype.toString.call(o)}`);
    }
    // Saját kulcsok (a JSON.parse-ból jövő "__proto__" is adat), rendezve.
    const kulcsok = Object.keys(o).sort();
    const reszek = kulcsok.map((k) => {
      const v = (o as Record<string, unknown>)[k];
      if (v === undefined) throw new TypeError(`Hiányzó érték a(z) ${JSON.stringify(k)} kulcsnál.`);
      return `${JSON.stringify(k)}:${kodol(v, ut)}`;
    });
    ki = `{${reszek.join(',')}}`;
  }
  ut.delete(o);
  return ki;
}

export function kanonikusJson(ertek: unknown): string {
  return kodol(ertek, new Set());
}

const FNV_ALAP = 0xcbf29ce484222325n;
const FNV_PRIM = 0x100000001b3n;
const MASZK64 = 0xffffffffffffffffn;

/** FNV-1a 64 bit a szöveg UTF-8 bájtjain, 16 jegyű kisbetűs hex. */
export function fnv1a64(s: string): string {
  let h = FNV_ALAP;
  for (const b of new TextEncoder().encode(s)) {
    h ^= BigInt(b);
    h = (h * FNV_PRIM) & MASZK64;
  }
  return h.toString(16).padStart(16, '0');
}

export function ujjlenyomat(ertek: unknown): string {
  return fnv1a64(kanonikusJson(ertek));
}

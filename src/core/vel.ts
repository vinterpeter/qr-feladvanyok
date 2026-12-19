/**
 * Magolható véletlengenerátor (terv D5): mulberry32, 32 bites mag. Minden pálya
 * a magjából reprodukálható; a mag élesben a crypto.getRandomValues-ból jön.
 */

const UINT32 = 2 ** 32;

function ellenorizMag(mag: number): number {
  if (!Number.isInteger(mag) || mag < 0 || mag >= UINT32) {
    throw new RangeError(`A mag 32 bites előjel nélküli egész legyen, ez nem az: ${mag}`);
  }
  return mag;
}

export class Vel {
  /** A kiinduló mag (naplózáshoz és újragyártáshoz). */
  readonly mag: number;
  private allapot: number;

  constructor(mag: number) {
    this.mag = ellenorizMag(mag);
    this.allapot = mag | 0;
  }

  /** Következő 32 bites előjel nélküli egész (mulberry32). */
  kovetkezo(): number {
    this.allapot = (this.allapot + 0x6d2b79f5) | 0;
    let t = this.allapot;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  /** Egyenletes lebegőpontos szám a [0, 1) tartományban. */
  szam(): number {
    return this.kovetkezo() / UINT32;
  }

  /** Egyenletes egész a [min, max] zárt tartományban, modulo-torzítás nélkül. */
  egesz(min: number, max: number): number {
    if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
      throw new RangeError(`Érvénytelen tartomány: [${min}, ${max}]`);
    }
    const meret = max - min + 1;
    if (meret > UINT32) throw new RangeError(`Túl nagy tartomány: [${min}, ${max}]`);
    // Elutasító mintavétel: a 2^32 utolsó, nem teljes blokkját eldobjuk.
    const hatar = UINT32 - (UINT32 % meret);
    let x = this.kovetkezo();
    while (x >= hatar) x = this.kovetkezo();
    return min + (x % meret);
  }

  /** Egyenletes választás egy nem üres tömbből. */
  valaszt<T>(t: readonly T[]): T {
    if (t.length === 0) throw new RangeError('Üres tömbből nem lehet választani.');
    return t[this.egesz(0, t.length - 1)] as T;
  }

  /** Fisher–Yates keverés új tömbbe; a bemenet nem változik. */
  kever<T>(t: readonly T[]): T[] {
    const ki = [...t];
    for (let i = ki.length - 1; i > 0; i--) {
      const j = this.egesz(0, i);
      [ki[i], ki[j]] = [ki[j] as T, ki[i] as T];
    }
    return ki;
  }
}

/** Új 32 bites mag a kriptográfiai véletlenforrásból. */
export function ujMag(c: Pick<Crypto, 'getRandomValues'> = globalThis.crypto): number {
  const t = new Uint32Array(1);
  c.getRandomValues(t);
  return t[0] as number;
}

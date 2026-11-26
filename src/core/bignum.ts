/**
 * Immutable big number: value = m × 10^e, with 1 <= |m| < 10 (or m = 0).
 * Idle games outgrow double range quickly, so growth formulas work in log space.
 */
export class Big {
  readonly m: number;
  readonly e: number;

  private constructor(m: number, e: number) {
    this.m = m;
    this.e = e;
  }

  static readonly ZERO = new Big(0, 0);
  static readonly ONE = new Big(1, 0);

  static of(value: number): Big {
    if (!Number.isFinite(value)) throw new RangeError(`Big.of: ${value}`);
    if (value === 0) return Big.ZERO;
    const e = Math.floor(Math.log10(Math.abs(value)));
    return Big.norm(value / 10 ** e, e);
  }

  /** base × growth^n without overflow. */
  static grow(base: number, growth: number, n: number): Big {
    if (base === 0) return Big.ZERO;
    const log = Math.log10(Math.abs(base)) + n * Math.log10(growth);
    return Big.fromLog10(log, Math.sign(base));
  }

  static fromLog10(log: number, sign = 1): Big {
    const e = Math.floor(log);
    return Big.norm(sign * 10 ** (log - e), e);
  }

  static fromJSON(v: unknown): Big {
    if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number') {
      return Big.norm(v[0], v[1]);
    }
    if (typeof v === 'number') return Big.of(v);
    return Big.ZERO;
  }

  private static norm(m: number, e: number): Big {
    if (m === 0 || !Number.isFinite(m)) return Big.ZERO;
    let mm = m;
    let ee = e;
    while (Math.abs(mm) >= 10) {
      mm /= 10;
      ee += 1;
    }
    while (Math.abs(mm) < 1) {
      mm *= 10;
      ee -= 1;
    }
    return new Big(mm, ee);
  }

  toJSON(): [number, number] {
    return [this.m, this.e];
  }

  isZero(): boolean {
    return this.m === 0;
  }

  isNeg(): boolean {
    return this.m < 0;
  }

  log10(): number {
    return this.m === 0 ? -Infinity : Math.log10(Math.abs(this.m)) + this.e;
  }

  toNumber(): number {
    return this.m * 10 ** this.e;
  }

  add(o: Big): Big {
    if (this.m === 0) return o;
    if (o.m === 0) return this;
    const [hi, lo] = this.e >= o.e ? [this, o] : [o, this];
    const diff = hi.e - lo.e;
    if (diff > 15) return hi;
    return Big.norm(hi.m + lo.m / 10 ** diff, hi.e);
  }

  sub(o: Big): Big {
    return this.add(o.neg());
  }

  neg(): Big {
    return this.m === 0 ? this : new Big(-this.m, this.e);
  }

  mul(o: Big | number): Big {
    const b = typeof o === 'number' ? Big.of(o) : o;
    if (this.m === 0 || b.m === 0) return Big.ZERO;
    return Big.norm(this.m * b.m, this.e + b.e);
  }

  div(o: Big | number): Big {
    const b = typeof o === 'number' ? Big.of(o) : o;
    if (b.m === 0) throw new RangeError('Big.div by zero');
    if (this.m === 0) return Big.ZERO;
    return Big.norm(this.m / b.m, this.e - b.e);
  }

  /** this / o as a plain ratio (useful for HP bars). */
  ratio(o: Big): number {
    if (o.m === 0) return 0;
    return (this.m / o.m) * 10 ** (this.e - o.e);
  }

  cmp(o: Big): number {
    if (this.m === 0 && o.m === 0) return 0;
    if (this.m >= 0 !== o.m >= 0) return this.m >= 0 ? 1 : -1;
    if (this.m === 0) return o.m > 0 ? -1 : 1;
    if (o.m === 0) return this.m > 0 ? 1 : -1;
    const sign = this.m > 0 ? 1 : -1;
    if (this.e !== o.e) return this.e > o.e ? sign : -sign;
    return this.m === o.m ? 0 : this.m > o.m ? 1 : -1;
  }

  gte(o: Big): boolean {
    return this.cmp(o) >= 0;
  }

  lte(o: Big): boolean {
    return this.cmp(o) <= 0;
  }

  max(o: Big): Big {
    return this.cmp(o) >= 0 ? this : o;
  }

  min(o: Big): Big {
    return this.cmp(o) <= 0 ? this : o;
  }

  floor(): Big {
    if (this.e >= 15 || this.m === 0) return this;
    if (this.e < 0) return this.m > 0 ? Big.ZERO : Big.of(-1);
    return Big.of(Math.floor(this.toNumber()));
  }

  /** 1,234 / 12.3A / 4.56ZZ — A..Z then AA..ZZ, each step ×1000. */
  format(digits = 3): string {
    if (this.m === 0) return '0';
    if (this.e < 3) {
      const n = this.toNumber();
      const snapped = Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : n; // undo log-space drift
      return Math.abs(snapped) < 10 && !Number.isInteger(snapped)
        ? snapped.toFixed(1)
        : Math.floor(snapped).toLocaleString('en-US');
    }
    const k = Math.floor(this.e / 3);
    const unit = unitName(k);
    const scaled = this.m * 10 ** (this.e - k * 3);
    if (!unit) return `${this.m.toFixed(2)}e${this.e}`;
    const intDigits = Math.floor(Math.log10(Math.abs(scaled))) + 1;
    const decimals = Math.max(0, digits - intDigits);
    const factor = 10 ** decimals;
    return `${(Math.floor(scaled * factor + 1e-6) / factor).toFixed(decimals)}${unit}`;
  }
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function unitName(k: number): string | null {
  if (k <= 0) return '';
  if (k <= 26) return LETTERS[k - 1];
  if (k <= 52) return LETTERS[k - 27].repeat(2);
  return null;
}

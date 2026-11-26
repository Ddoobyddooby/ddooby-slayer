import { describe, expect, it } from 'vitest';
import { Big } from '../src/core/bignum';

describe('Big', () => {
  it('normalizes and converts', () => {
    const b = Big.of(12345);
    expect(b.m).toBeCloseTo(1.2345);
    expect(b.e).toBe(4);
    expect(b.toNumber()).toBeCloseTo(12345);
  });

  it('adds, subtracts, multiplies, divides', () => {
    expect(Big.of(1500).add(Big.of(500)).toNumber()).toBeCloseTo(2000);
    expect(Big.of(1500).sub(Big.of(500)).toNumber()).toBeCloseTo(1000);
    expect(Big.of(1500).sub(Big.of(1500)).isZero()).toBe(true);
    expect(Big.of(3).mul(Big.of(4)).toNumber()).toBeCloseTo(12);
    expect(Big.of(10).div(4).toNumber()).toBeCloseTo(2.5);
  });

  it('ignores negligible addends', () => {
    const huge = Big.fromLog10(400);
    expect(huge.add(Big.ONE).cmp(huge)).toBe(0);
  });

  it('grows beyond double range', () => {
    const g = Big.grow(10, 1.2, 5000);
    expect(g.e).toBeGreaterThan(308);
    expect(Number.isFinite(g.m)).toBe(true);
  });

  it('compares including signs and zero', () => {
    expect(Big.of(5).cmp(Big.of(3))).toBe(1);
    expect(Big.of(-5).cmp(Big.of(3))).toBe(-1);
    expect(Big.of(-5).cmp(Big.of(-3))).toBe(-1);
    expect(Big.ZERO.cmp(Big.of(-1))).toBe(1);
    expect(Big.ZERO.cmp(Big.ZERO)).toBe(0);
    expect(Big.fromLog10(50).cmp(Big.fromLog10(49))).toBe(1);
  });

  it('formats with letter units', () => {
    expect(Big.of(999).format()).toBe('999');
    expect(Big.of(1234).format()).toBe('1.23A');
    expect(Big.of(12_345_678).format()).toBe('12.3B');
    expect(Big.fromLog10(3 * 27).format()).toBe('1.00AA');
    expect(Big.fromLog10(3 * 53).format()).toMatch(/e159$/);
    // log-space values must not show 49 for 50
    expect(Big.grow(50, 1.15, 0).format()).toBe('50');
    expect(Big.grow(8000, 1.17, 0).format()).toBe('8.00A');
  });

  it('round-trips JSON', () => {
    const b = Big.grow(7, 1.3, 200);
    expect(Big.fromJSON(JSON.parse(JSON.stringify(b))).cmp(b)).toBe(0);
  });
});

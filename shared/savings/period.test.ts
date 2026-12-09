import { describe, expect, it } from 'vitest';

import { comparePeriods, isAfterPeriod, latestPeriod, periodOf } from './period';

describe('periodOf', () => {
  it('uses Lisbon time, not UTC (summer, UTC+1)', () => {
    expect(periodOf(new Date('2026-07-31T23:30:00Z'))).toEqual({ year: 2026, month: 8 });
  });

  it('uses Lisbon time, not UTC (winter, UTC+0)', () => {
    expect(periodOf(new Date('2026-12-31T23:30:00Z'))).toEqual({ year: 2026, month: 12 });
  });

  it('accepts another time zone', () => {
    expect(periodOf(new Date('2026-12-31T23:30:00Z'), 'Asia/Tokyo')).toEqual({
      year: 2027,
      month: 1,
    });
  });
});

describe('latestPeriod', () => {
  it('is already in the next month while Lisbon is not', () => {
    const now = new Date('2026-12-31T12:00:00Z');
    expect(periodOf(now)).toEqual({ year: 2026, month: 12 });
    expect(latestPeriod(now)).toEqual({ year: 2027, month: 1 });
  });
});

describe('comparePeriods', () => {
  it('orders by year, then month', () => {
    expect(comparePeriods({ year: 2026, month: 12 }, { year: 2027, month: 1 })).toBeLessThan(0);
    expect(comparePeriods({ year: 2026, month: 5 }, { year: 2026, month: 5 })).toBe(0);
    expect(isAfterPeriod({ year: 2026, month: 6 }, { year: 2026, month: 5 })).toBe(true);
    expect(isAfterPeriod({ year: 2025, month: 12 }, { year: 2026, month: 1 })).toBe(false);
  });
});

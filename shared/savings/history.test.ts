import { describe, expect, it } from 'vitest';

import { availableYears, summarizeYear } from './history';

const entries = [
  { id: 'a', amount: 100, year: 2026, month: 1 },
  { id: 'b', amount: 50.1, year: 2026, month: 1 },
  { id: 'c', amount: -30, year: 2026, month: 3 },
  { id: 'd', amount: 200, year: 2025, month: 12 },
];

const planMonths = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, savings: 120 }));

describe('summarizeYear', () => {
  it('groups deposits and withdrawals by month of the requested year', () => {
    const { rows, totalSaved } = summarizeYear(entries, 2026, null);

    expect(rows).toHaveLength(12);
    expect(rows[0].saved).toBe(150.1);
    expect(rows[0].entries.map((e) => e.id)).toEqual(['a', 'b']);
    expect(rows[1].saved).toBe(0);
    expect(rows[2].saved).toBe(-30);
    expect(rows[2].cumulativeSaved).toBe(120.1);
    expect(totalSaved).toBe(120.1);
  });

  it('leaves planned and difference empty without a plan', () => {
    const { rows, totalPlanned } = summarizeYear(entries, 2026, null);
    expect(rows[0].planned).toBeNull();
    expect(rows[0].difference).toBeNull();
    expect(totalPlanned).toBeNull();
  });

  it('compares with the stored plan', () => {
    const { rows, totalPlanned } = summarizeYear(entries, 2026, planMonths);
    expect(rows[0].planned).toBe(120);
    expect(rows[0].difference).toBe(30.1);
    expect(rows[1].difference).toBe(-120);
    expect(totalPlanned).toBe(1440);
  });

  it('returns an empty year when nothing was saved', () => {
    const { rows, totalSaved } = summarizeYear(entries, 2020, null);
    expect(rows.every((r) => r.saved === 0 && r.entries.length === 0)).toBe(true);
    expect(totalSaved).toBe(0);
  });
});

describe('availableYears', () => {
  it('merges entry years, plan years and the current year, newest first', () => {
    expect(availableYears(entries, [2024, 2026], 2027)).toEqual([2027, 2026, 2025, 2024]);
  });
});

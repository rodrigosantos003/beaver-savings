import { describe, expect, it } from 'vitest';

import { isSameInput } from './compare';
import type { SavingsInput } from './types';

const input: SavingsInput = {
  netSalary: 1200,
  holidaySubsidyNet: 1200,
  christmasSubsidyNet: 1200,
  holidayMonth: 6,
  christmasMonth: 12,
  subsidiesInTwelfths: false,
  extras: 0,
  includeSubsidies: true,
  includeExtras: false,
  monthlyExpenses: 800,
  savingsMethod: 'percent',
  savingsPercent: 15,
  savingsAmount: 200,
};

describe('isSameInput', () => {
  it('ignores key order', () => {
    const reordered = Object.fromEntries(Object.entries(input).reverse()) as SavingsInput;
    expect(isSameInput(input, reordered)).toBe(true);
  });

  it('detects a changed field', () => {
    expect(isSameInput(input, { ...input, savingsPercent: 16 })).toBe(false);
  });

  it('compares expense items', () => {
    const withItems = { ...input, expenseItems: [{ name: 'Rent', amount: 800 }] };
    expect(
      isSameInput(withItems, { ...withItems, expenseItems: [{ name: 'Rent', amount: 800 }] }),
    ).toBe(true);
    expect(isSameInput(withItems, input)).toBe(false);
    expect(
      isSameInput(withItems, { ...withItems, expenseItems: [{ name: 'Rent', amount: 700 }] }),
    ).toBe(false);
  });
});

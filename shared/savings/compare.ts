import type { SavingsInput } from './types';

const FIELDS: (keyof Omit<SavingsInput, 'expenseItems'>)[] = [
  'netSalary',
  'holidaySubsidyNet',
  'christmasSubsidyNet',
  'holidayMonth',
  'christmasMonth',
  'subsidiesInTwelfths',
  'extras',
  'includeSubsidies',
  'includeExtras',
  'monthlyExpenses',
  'savingsMethod',
  'savingsPercent',
  'savingsAmount',
];

/** Field-by-field equality, so key order and stray fields don't count as a change. */
export function isSameInput(a: SavingsInput, b: SavingsInput): boolean {
  if (FIELDS.some((field) => a[field] !== b[field])) return false;

  const itemsA = a.expenseItems ?? [];
  const itemsB = b.expenseItems ?? [];
  return (
    itemsA.length === itemsB.length &&
    itemsA.every((item, i) => item.name === itemsB[i].name && item.amount === itemsB[i].amount)
  );
}

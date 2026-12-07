import { describe, expect, it } from 'vitest';

import { latestPeriod } from '@/shared/savings/period';

import { saveCalculatorInputSchema } from './calculator/calculator.schema';
import { askCoachSchema, coachInsightsQuerySchema } from './coach/coach.schema';
import { createDamEntrySchema } from './dam/dam.schema';
import { planYearParamsSchema } from './plans/plans.schema';
import { savingsEmailSchema } from './savings/savings-email.schema';

const validInput = {
  netSalary: 1500,
  extras: 0,
  holidaySubsidyNet: 0,
  christmasSubsidyNet: 0,
  subsidiesInTwelfths: false,
  holidayMonth: 6,
  christmasMonth: 12,
  includeSubsidies: false,
  includeExtras: false,
  monthlyExpenses: 800,
  savingsMethod: 'percent',
  savingsPercent: 12.5,
  savingsAmount: 0,
};

describe('saveCalculatorInputSchema', () => {
  it('accepts a valid input and strips unknown keys', () => {
    const parsed = saveCalculatorInputSchema.parse({ ...validInput, admin: true });
    expect(parsed).toEqual(validInput);
  });

  it('coerces numeric strings like the old DTOs did', () => {
    expect(saveCalculatorInputSchema.parse({ ...validInput, netSalary: '1500.5' }).netSalary).toBe(
      1500.5,
    );
  });

  it('accepts itemised expenses', () => {
    const expenseItems = [{ name: 'Rent', amount: 500 }];
    expect(saveCalculatorInputSchema.parse({ ...validInput, expenseItems }).expenseItems).toEqual(
      expenseItems,
    );
  });

  it.each([
    ['an expense name that is too long', { expenseItems: [{ name: 'x'.repeat(61), amount: 1 }] }],
    ['a negative expense item', { expenseItems: [{ name: 'Rent', amount: -1 }] }],
    ['more than 2 decimals', { netSalary: 1.234 }],
    ['negative money', { monthlyExpenses: -1 }],
    ['money above the cap', { extras: 1_000_001 }],
    ['percent above 100', { savingsPercent: 101 }],
    ['month out of range', { holidayMonth: 13 }],
    ['non-integer month', { christmasMonth: 6.5 }],
    ['unknown savings method', { savingsMethod: 'magic' }],
    ['string boolean', { includeExtras: 'true' }],
    ['missing field', { netSalary: undefined }],
  ])('rejects %s', (_, override) => {
    expect(saveCalculatorInputSchema.safeParse({ ...validInput, ...override }).success).toBe(false);
  });
});

describe('createDamEntrySchema', () => {
  const period = { year: 2026, month: 3 };

  it('accepts amounts with up to 2 decimals', () => {
    expect(createDamEntrySchema.parse({ amount: 12.34, ...period })).toEqual({
      amount: 12.34,
      ...period,
    });
  });

  it('rejects amounts above the cap or with too many decimals', () => {
    expect(createDamEntrySchema.safeParse({ amount: 1_000_001, ...period }).success).toBe(false);
    expect(createDamEntrySchema.safeParse({ amount: 0.001, ...period }).success).toBe(false);
  });

  it('requires a valid period', () => {
    expect(createDamEntrySchema.safeParse({ amount: 10 }).success).toBe(false);
    expect(createDamEntrySchema.safeParse({ amount: 10, year: 2026, month: 13 }).success).toBe(
      false,
    );
    expect(createDamEntrySchema.safeParse({ amount: 10, year: 1999, month: 1 }).success).toBe(
      false,
    );
  });

  it('rejects future months', () => {
    const { year, month } = latestPeriod();
    const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
    expect(createDamEntrySchema.safeParse({ amount: 10, year, month }).success).toBe(true);
    expect(createDamEntrySchema.safeParse({ amount: 10, ...next }).success).toBe(false);
  });
});

describe('plan schemas', () => {
  it('accepts years up to next year', () => {
    const { year } = latestPeriod();
    expect(planYearParamsSchema.parse({ year: String(year) })).toEqual({ year });
    expect(planYearParamsSchema.safeParse({ year: String(year + 1) }).success).toBe(true);
    expect(planYearParamsSchema.safeParse({ year: String(year + 2) }).success).toBe(false);
    expect(planYearParamsSchema.safeParse({ year: 'abc' }).success).toBe(false);
  });
});

describe('savingsEmailSchema', () => {
  it('defaults the locale and validates the currency', () => {
    expect(savingsEmailSchema.parse({ year: 2026 })).toEqual({ year: 2026, locale: 'pt' });
    expect(savingsEmailSchema.safeParse({ year: 2026, currency: 'XYZ' }).success).toBe(false);
    expect(savingsEmailSchema.safeParse({}).success).toBe(false);
  });
});

describe('coach schemas', () => {
  it('defaults the locale to pt', () => {
    expect(coachInsightsQuerySchema.parse({})).toEqual({ locale: 'pt' });
    expect(askCoachSchema.parse({ question: 'How much?' })).toEqual({
      question: 'How much?',
      locale: 'pt',
    });
  });

  it('bounds the question length and the locale', () => {
    expect(askCoachSchema.safeParse({ question: 'hi' }).success).toBe(false);
    expect(askCoachSchema.safeParse({ question: 'x'.repeat(501) }).success).toBe(false);
    expect(askCoachSchema.safeParse({ question: 'Hello', locale: 'fr' }).success).toBe(false);
  });
});

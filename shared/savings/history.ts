import type { AnnualMonth } from './types';

type DatedAmount = { amount: number; year: number; month: number };

export type HistoryRow<T extends DatedAmount> = {
  month: number;
  /** Savings the stored plan set for this month; null when the year has no plan. */
  planned: number | null;
  saved: number;
  /** saved − planned; null when the year has no plan. */
  difference: number | null;
  cumulativeSaved: number;
  entries: T[];
};

export type YearHistory<T extends DatedAmount> = {
  rows: HistoryRow<T>[];
  totalSaved: number;
  totalPlanned: number | null;
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Groups dam entries (deposits and withdrawals) of one year by month, next to the stored plan. */
export function summarizeYear<T extends DatedAmount>(
  entries: T[],
  year: number,
  planMonths: Pick<AnnualMonth, 'month' | 'savings'>[] | null,
): YearHistory<T> {
  const plannedByMonth = new Map(planMonths?.map((m) => [m.month, m.savings]));
  let cumulativeSaved = 0;

  const rows = Array.from({ length: 12 }, (_, index): HistoryRow<T> => {
    const month = index + 1;
    const monthEntries = entries.filter((e) => e.year === year && e.month === month);
    const saved = round2(monthEntries.reduce((sum, e) => sum + e.amount, 0));
    const planned = planMonths ? (plannedByMonth.get(month) ?? 0) : null;
    cumulativeSaved = round2(cumulativeSaved + saved);

    return {
      month,
      planned,
      saved,
      difference: planned === null ? null : round2(saved - planned),
      cumulativeSaved,
      entries: monthEntries,
    };
  });

  return {
    rows,
    totalSaved: cumulativeSaved,
    totalPlanned: planMonths ? round2(planMonths.reduce((sum, m) => sum + m.savings, 0)) : null,
  };
}

/** Years worth offering in the year picker, newest first. */
export function availableYears(
  entries: Pick<DatedAmount, 'year'>[],
  planYears: number[],
  currentYear: number,
): number[] {
  const years = new Set([currentYear, ...planYears, ...entries.map((e) => e.year)]);
  return [...years].sort((a, b) => b - a);
}

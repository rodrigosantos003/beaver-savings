export type Period = { year: number; month: number };

/** The app shows dates in Lisbon time, so periods derived from timestamps use it too. */
export const SAVINGS_TIME_ZONE = 'Europe/Lisbon';

/** UTC+14, the first time zone to reach a new month. */
const EARLIEST_TIME_ZONE = 'Pacific/Kiritimati';

export const MIN_YEAR = 2000;

export function periodOf(date: Date, timeZone: string = SAVINGS_TIME_ZONE): Period {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(date);
  const read = (type: 'year' | 'month') => Number(parts.find((p) => p.type === type)?.value);

  return { year: read('year'), month: read('month') };
}

/**
 * The newest month any user can currently be in. Server-side bounds use it so a user whose clock
 * is already in the next month is not rejected.
 */
export function latestPeriod(now: Date = new Date()): Period {
  return periodOf(now, EARLIEST_TIME_ZONE);
}

export function comparePeriods(a: Period, b: Period): number {
  return a.year - b.year || a.month - b.month;
}

export function isAfterPeriod(period: Period, reference: Period): boolean {
  return comparePeriods(period, reference) > 0;
}

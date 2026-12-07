'use client';

import { useTranslations } from 'next-intl';

type Props = {
  year: number;
  /** Newest first. */
  years: number[];
  onChange: (year: number) => void;
};

export function YearPicker({ year, years, onChange }: Props) {
  const t = useTranslations('calculator');
  const index = years.indexOf(year);
  const newer = index > 0 ? years[index - 1] : undefined;
  const older = index >= 0 && index < years.length - 1 ? years[index + 1] : undefined;
  const button =
    'rounded-lg border border-stone-300 px-2.5 py-1 text-sm text-stone-700 hover:bg-white disabled:opacity-40';

  return (
    <div className="flex items-center gap-2 print:hidden">
      <button
        type="button"
        className={button}
        onClick={() => older !== undefined && onChange(older)}
        disabled={older === undefined}
        aria-label={t('yearPrevious')}
      >
        ‹
      </button>
      <span
        aria-live="polite"
        className="min-w-14 text-center text-base font-semibold text-stone-900 tabular-nums"
      >
        {year}
      </span>
      <button
        type="button"
        className={button}
        onClick={() => newer !== undefined && onChange(newer)}
        disabled={newer === undefined}
        aria-label={t('yearNext')}
      >
        ›
      </button>
    </div>
  );
}

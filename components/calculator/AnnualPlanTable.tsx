'use client';

import { useState } from 'react';

import { useTranslations } from 'next-intl';

import type { StoredPlan } from '@/lib/api/plans';

const planCell = 'px-4 py-2 print:px-1.5 print:py-1';
const planMoney = `${planCell} whitespace-nowrap`;

type Props = {
  year: number;
  plan: StoredPlan | null;
  loading: boolean;
  loadError: boolean;
  simulating: boolean;
  /** The form no longer matches the input the plan was simulated with. */
  outdated: boolean;
  onSimulate: () => void;
  onApply: (month: number, amount: number) => void;
  canApply: (month: number) => boolean;
  applying: boolean;
  monthNames: string[];
  money: (value: number) => string;
  dateFmt: Intl.DateTimeFormat;
};

export function AnnualPlanTable({
  year,
  plan,
  loading,
  loadError,
  simulating,
  outdated,
  onSimulate,
  onApply,
  canApply,
  applying,
  monthNames,
  money,
  dateFmt,
}: Props) {
  const t = useTranslations('calculator');
  const [confirming, setConfirming] = useState(false);
  const [prevYear, setPrevYear] = useState(year);
  if (prevYear !== year) {
    setPrevYear(year);
    setConfirming(false);
  }

  const primary =
    'rounded-xl bg-secondary px-4 py-2 text-sm font-medium text-white hover:bg-secondary-hover disabled:opacity-60';
  const secondary =
    'rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-60';

  function confirmResimulate() {
    setConfirming(false);
    onSimulate();
  }

  if (loading || loadError || !plan) {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm print:hidden">
        <h2 className="text-lg font-semibold text-stone-900">{t('annualTitleYear', { year })}</h2>
        {loading ? (
          <div className="mt-4 h-10 animate-pulse rounded-xl bg-stone-100" />
        ) : loadError ? (
          <p className="mt-2 text-sm text-red-600">{t('planLoadError')}</p>
        ) : (
          <>
            <p className="mt-2 max-w-2xl text-sm text-stone-600">{t('planEmpty', { year })}</p>
            <button
              type="button"
              onClick={onSimulate}
              disabled={simulating}
              className={`mt-4 ${primary}`}
            >
              {t('planSimulate', { year })}
            </button>
          </>
        )}
      </section>
    );
  }

  const exceeds = plan.months.some((r) => r.savingsExceedsDisposable);

  return (
    <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm print:overflow-visible">
      <div className="p-6 pb-2 print:px-3 print:pt-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-stone-900">
              {t('annualTitleYear', { year })}
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              {t(plan.input.subsidiesInTwelfths ? 'annualHintTwelfths' : 'annualHint')}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              {t('planSimulatedOn', { date: dateFmt.format(new Date(plan.simulatedAt)) })}
            </p>
          </div>
          {confirming ? null : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={simulating}
              className={`${secondary} print:hidden`}
            >
              {t('planResimulate')}
            </button>
          )}
        </div>

        {confirming ? (
          <div
            role="alertdialog"
            aria-labelledby="resimulate-text"
            className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 print:hidden"
          >
            <p id="resimulate-text" className="flex-1 text-sm text-stone-800">
              {t('planResimulateConfirm', { year })}
            </p>
            <button type="button" onClick={confirmResimulate} className={primary}>
              {t('planReplace')}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={secondary}>
              {t('planCancel')}
            </button>
          </div>
        ) : null}

        {outdated && !confirming ? (
          <p className="mt-3 rounded-xl bg-stone-100 px-3 py-2 text-sm text-stone-700 print:hidden">
            {t('planOutdated')}
          </p>
        ) : null}
        {exceeds ? (
          <p className="mt-3 rounded-xl bg-warning px-3 py-2 text-sm text-white">{t('warning')}</p>
        ) : null}
      </div>
      <div className="relative overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-160 text-left text-sm print:min-w-0 print:table-fixed print:text-xs">
          <thead className="border-y border-stone-200 bg-stone-50 text-stone-500">
            <tr>
              <th className={`${planCell} font-medium print:w-[16%]`}>{t('month')}</th>
              <th className={`${planCell} font-medium`}>{t('net')}</th>
              <th className={`${planCell} font-medium`}>{t('expensesLabel')}</th>
              <th className={`${planCell} font-medium`}>{t('savings')}</th>
              <th className={`${planCell} font-medium`}>{t('remaining')}</th>
              <th className={`${planCell} font-medium`}>{t('cumulative')}</th>
              <th className={`${planCell} print:hidden`}>
                <span className="sr-only">{t('apply')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {plan.months.map((row) => (
              <tr key={row.month} className="border-b border-stone-100">
                <th className={`${planCell} font-medium text-stone-800`}>
                  {monthNames[row.month - 1]}
                </th>
                <td className={planMoney}>{money(row.net)}</td>
                <td className={planMoney}>{money(row.expenses)}</td>
                <td className={`${planMoney} font-medium text-secondary`}>{money(row.savings)}</td>
                <td className={planMoney}>{money(row.remaining)}</td>
                <td className={planMoney}>{money(row.cumulativeSavings)}</td>
                <td className={`${planCell} print:hidden`}>
                  <button
                    type="button"
                    onClick={() => onApply(row.month, row.savings)}
                    disabled={applying || !canApply(row.month)}
                    className="rounded-lg border border-stone-300 px-2 py-1 text-xs hover:bg-stone-50 disabled:opacity-40"
                  >
                    {t('apply')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-beaver-50 font-semibold text-stone-900">
              <th className="px-4 py-3 text-left whitespace-nowrap print:px-1.5 print:py-2">
                {t('total')}
              </th>
              <td colSpan={4} />
              <td className="px-4 py-3 whitespace-nowrap print:px-1.5 print:py-2">
                {money(plan.totalSavings)}
              </td>
              <td className="print:hidden" />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

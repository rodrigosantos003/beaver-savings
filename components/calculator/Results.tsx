'use client';

import dynamic from 'next/dynamic';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import type { DashboardView } from '@/lib/hooks/useDashboardView';
import type { PlanState } from '@/lib/hooks/usePlan';
import type { Currency } from '@/shared/currency';
import { isSameInput } from '@/shared/savings/compare';
import { availableYears } from '@/shared/savings/history';
import { type Period, isAfterPeriod } from '@/shared/savings/period';
import type { MonthBreakdown, SavingsInput } from '@/shared/savings/types';

import { DamEntry, useDam } from '../../lib/hooks/useDam';
import { AnnualPlanTable } from './AnnualPlanTable';
import { SavingsHistory } from './SavingsHistory';
import { YearPicker } from './YearPicker';

const SavingsDam = dynamic(() => import('./SavingsDam').then((m) => m.SavingsDam), {
  ssr: false,
  loading: () => <div className="min-h-72 rounded-2xl border border-beaver-200 bg-beaver-50" />,
});

type ResultsProps = {
  userId?: string | null;
  currency: Currency;
  input: SavingsInput;
  month: MonthBreakdown;
  monthNames: string[];
  subsidiesInTwelfths: boolean;
  currentPeriod: Period;
  /** Only for signed-in users. */
  planState: PlanState | null;
  children?: ReactNode;
  damEntries: DamEntry[] | null;
  /** Signed-out users only ever get the calculator view. */
  view?: DashboardView;
  /** Rendered at the end of the plan view. */
  planFooter?: ReactNode;
};

type Feedback = { kind: 'success' | 'error'; message: string };

export function Results({
  userId,
  currency,
  input,
  month,
  monthNames,
  subsidiesInTwelfths,
  currentPeriod,
  planState,
  children,
  damEntries,
  view = 'calculator',
  planFooter,
}: ResultsProps) {
  const t = useTranslations('calculator');
  const locale = useLocale();
  const money = (value: number) => formatMoney(locale, value, currency);

  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [applying, setApplying] = useState(false);

  const { entries, total, adding, add, withdraw, remove } = useDam(userId, damEntries);
  const [applyInput, setApplyInput] = useState<string | null>(null);
  const [applyPeriod, setApplyPeriod] = useState<Period>(currentPeriod);

  const planYears = planState?.planYears;
  const years = useMemo(() => {
    const list = availableYears(entries, planYears ?? [], currentPeriod.year);
    // December is when next year's plan gets simulated.
    return currentPeriod.month === 12 && !list.includes(currentPeriod.year + 1)
      ? [currentPeriod.year + 1, ...list]
      : list;
  }, [entries, planYears, currentPeriod]);
  const pastYears = years.filter((y) => y <= currentPeriod.year);

  useEffect(() => {
    if (!feedback) return;
    const id = setTimeout(() => setFeedback(null), 4000);
    return () => clearTimeout(id);
  }, [feedback]);

  const isFuture = (period: Period) => isAfterPeriod(period, currentPeriod);
  const periodLabel = ({ year, month: m }: Period) => `${monthNames[m - 1]} ${year}`;

  async function applyAmount(amount: number, period: Period): Promise<boolean> {
    if (applying) return false;
    setApplying(true);
    try {
      const ok = await add(amount, period);
      setFeedback(
        ok
          ? {
              kind: 'success',
              message: t('applySuccess', { amount: money(amount), period: periodLabel(period) }),
            }
          : { kind: 'error', message: t('applyError') },
      );
      return Boolean(ok);
    } catch {
      setFeedback({ kind: 'error', message: t('applyError') });
      return false;
    } finally {
      setApplying(false);
    }
  }

  const applyValue = applyInput ?? month.savings.toFixed(2);

  async function handleApply() {
    const amount = Number(applyValue.trim().replace(',', '.'));
    if (applyValue.trim() === '' || Number.isNaN(amount)) {
      setFeedback({ kind: 'error', message: t('applyInvalid') });
      return;
    }
    if (await applyAmount(amount, applyPeriod)) setApplyInput(null);
  }

  function handleApplyYear(year: number) {
    // Moving to the current year can leave a month that hasn't happened yet selected.
    const next = { year, month: applyPeriod.month };
    setApplyPeriod(isFuture(next) ? currentPeriod : next);
  }

  async function handleSimulate() {
    if (!planState) return;
    const year = planState.year;
    const ok = await planState.simulate(input);
    setFeedback(
      ok
        ? { kind: 'success', message: t('planSimulateSuccess', { year }) }
        : { kind: 'error', message: t('planSimulateError') },
    );
  }

  const dateFmt = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'pt-PT', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Lisbon',
  });

  const plan = planState?.plan ?? null;
  const fieldClass =
    'rounded-xl border border-stone-300 bg-white px-3 py-2 text-base text-stone-900';

  // Inactive views stay in the printout, which has always held the month result and the plan.
  const shownIn = (name: DashboardView) => (view === name ? 'grid' : 'hidden print:grid');
  // minmax(0, 1fr) columns let the wide plan table scroll inside its card on phones.

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className={`items-start gap-6 md:grid-cols-2 md:gap-x-8 ${shownIn('calculator')}`}>
        {/* Left column: the form */}
        <div className="min-w-0">{children}</div>

        {/* Right column: this month's result */}
        <div className="flex min-w-0 flex-col gap-6">
          <section className="rounded-2xl border border-beaver-200 bg-beaver-50 p-6">
            <h2 className="text-lg font-semibold text-stone-900">{t('monthTitle')}</h2>
            <p className="mt-1 text-sm text-stone-600">
              {t(subsidiesInTwelfths ? 'monthHintTwelfths' : 'monthHint')}
            </p>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
              <ResultItem label={t('net')} value={money(month.net)} />
              <ResultItem label={t('expensesLabel')} value={money(month.expenses)} />
              <ResultItem label={t('disposable')} value={money(month.disposable)} />
              <ResultItem label={t('savings')} value={money(month.savings)} accent />
              <ResultItem label={t('remaining')} value={money(month.remaining)} />
            </dl>
            {month.savingsExceedsDisposable ? (
              <p className="mt-4 rounded-xl bg-warning px-3 py-2 text-sm text-white">
                {t('warning')}
              </p>
            ) : null}

            {userId ? (
              <div className="mt-4 flex flex-wrap items-end gap-3 print:hidden">
                <label className="grid gap-1 text-sm text-stone-600">
                  {t('applyLabel')}
                  <input
                    type="text"
                    inputMode="decimal"
                    value={applyValue}
                    onChange={(e) => setApplyInput(e.target.value)}
                    className={`w-32 ${fieldClass}`}
                  />
                </label>
                <label className="grid gap-1 text-sm text-stone-600">
                  {t('applyMonth')}
                  <select
                    value={applyPeriod.month}
                    onChange={(e) =>
                      setApplyPeriod({ year: applyPeriod.year, month: Number(e.target.value) })
                    }
                    className={fieldClass}
                  >
                    {monthNames.map((name, index) => (
                      <option
                        key={name}
                        value={index + 1}
                        disabled={isFuture({ year: applyPeriod.year, month: index + 1 })}
                      >
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm text-stone-600">
                  {t('applyYear')}
                  <select
                    value={applyPeriod.year}
                    onChange={(e) => handleApplyYear(Number(e.target.value))}
                    className={fieldClass}
                  >
                    {pastYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => void handleApply()}
                  disabled={applying}
                  className="rounded-xl bg-secondary px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {t('apply')}
                </button>
              </div>
            ) : null}

            {userId && (
              <FinancialBreakdown
                net={month.net}
                expenses={month.expenses}
                savings={month.savings}
                remaining={month.remaining}
                money={money}
                title={t('breakdownTitle')}
                labels={{
                  expenses: t('expensesLabel'),
                  savings: t('savings'),
                  remaining: t('remaining'),
                }}
                percentLocale={locale === 'en' ? 'en-GB' : 'pt-PT'}
              />
            )}
          </section>
        </div>
      </div>

      {/* Savings dam, full width: always the all-time total */}
      {userId && view === 'dam' ? (
        <SavingsDam
          total={total}
          onWithdraw={(amount) => withdraw(amount, currentPeriod)}
          busy={adding}
          money={money}
        />
      ) : null}

      {/* Stored plan and what was actually saved, for the selected year */}
      {userId && planState ? (
        <div className={`grid-cols-1 gap-6 ${shownIn('plan')}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <h2 className="text-xl font-semibold text-stone-900">{t('yearTitle')}</h2>
            <YearPicker year={planState.year} years={years} onChange={planState.selectYear} />
          </div>
          <AnnualPlanTable
            year={planState.year}
            plan={plan}
            loading={planState.loading}
            loadError={planState.loadError}
            simulating={planState.simulating}
            outdated={!!plan && !isSameInput(plan.input, input)}
            onSimulate={() => void handleSimulate()}
            onApply={(m, amount) => void applyAmount(amount, { year: planState.year, month: m })}
            canApply={(m) => !isFuture({ year: planState.year, month: m })}
            applying={applying}
            monthNames={monthNames}
            money={money}
            dateFmt={dateFmt}
          />
          <SavingsHistory
            year={planState.year}
            entries={entries}
            planMonths={plan?.months ?? null}
            onRemove={remove}
            monthNames={monthNames}
            money={money}
            dateFmt={dateFmt}
          />
          {planFooter}
        </div>
      ) : null}

      <div aria-live="polite" role="status" className="print:hidden">
        {feedback ? (
          <div
            className={`fixed right-4 bottom-[calc(1.5rem+var(--bottom-inset))] z-50 md:bottom-[calc(5rem+var(--bottom-inset))] max-w-sm rounded-xl px-4 py-3 text-sm text-white shadow-lg ${
              feedback.kind === 'success' ? 'bg-secondary' : 'bg-red-600'
            }`}
          >
            {feedback.message}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ResultItem({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl bg-white px-4 py-3">
      <dt className="text-sm text-stone-500">{label}</dt>
      <dd className={`mt-1 text-xl font-semibold ${accent ? 'text-secondary' : 'text-stone-900'}`}>
        {value}
      </dd>
    </div>
  );
}

function formatMoney(locale: string, value: number, currency: Currency): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'pt-PT', {
    style: 'currency',
    currency,
  }).format(value);
}

function FinancialBreakdown({
  net,
  expenses,
  savings,
  remaining,
  money,
  title,
  labels,
  percentLocale,
}: {
  net: number;
  expenses: number;
  savings: number;
  remaining: number;
  money: (value: number) => string;
  title: string;
  labels: {
    expenses: string;
    savings: string;
    remaining: string;
  };
  percentLocale: string;
}) {
  const items = [
    { label: labels.expenses, value: expenses, color: 'bg-stone-400' },
    { label: labels.savings, value: savings, color: 'bg-secondary' },
    { label: labels.remaining, value: remaining, color: 'bg-amber-300' },
  ];

  const total = items.reduce((sum, item) => sum + Math.max(0, item.value), 0);

  return (
    <div className="mt-6 border-t border-beaver-200 pt-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
        <span className="text-sm font-semibold text-stone-900">{money(net)}</span>
      </div>

      <div
        className="mt-3 flex h-3 overflow-hidden rounded-full bg-stone-200"
        role="img"
        aria-label={title}
      >
        {items.map((item) => {
          const percentage = total > 0 ? (Math.max(0, item.value) / total) * 100 : 0;

          return (
            <div
              key={item.label}
              className={`${item.color} h-full`}
              style={{ width: `${percentage}%` }}
            />
          );
        })}
      </div>

      <div className="mt-4 grid gap-3">
        {items.map((item) => {
          const percentage = total > 0 ? (Math.max(0, item.value) / total) * 100 : 0;

          return (
            <div key={item.label} className="flex items-center gap-2 text-sm">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${item.color}`} />
              <span className="min-w-0 flex-1 text-stone-600">{item.label}</span>
              <span className="text-xs text-stone-500">
                {percentage.toLocaleString(percentLocale, { maximumFractionDigits: 1 })}%
              </span>
              <span className="whitespace-nowrap font-medium text-stone-900">
                {money(item.value)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

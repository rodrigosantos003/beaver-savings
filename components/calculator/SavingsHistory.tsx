'use client';

import { Fragment, useMemo, useState } from 'react';

import { useTranslations } from 'next-intl';

import type { DamEntry } from '@/lib/api/dam';
import { summarizeYear } from '@/shared/savings/history';
import type { AnnualMonth } from '@/shared/savings/types';

const cell = 'px-4 py-2';
const moneyCell = `${cell} whitespace-nowrap`;

type Props = {
  year: number;
  entries: DamEntry[];
  planMonths: AnnualMonth[] | null;
  onRemove: (id: string) => void;
  monthNames: string[];
  money: (value: number) => string;
  dateFmt: Intl.DateTimeFormat;
};

export function SavingsHistory({
  year,
  entries,
  planMonths,
  onRemove,
  monthNames,
  money,
  dateFmt,
}: Props) {
  const t = useTranslations('calculator');
  const [open, setOpen] = useState<number | null>(null);
  const [prevYear, setPrevYear] = useState(year);
  if (prevYear !== year) {
    setPrevYear(year);
    setOpen(null);
  }

  const history = useMemo(
    () => summarizeYear(entries, year, planMonths),
    [entries, year, planMonths],
  );
  const hasPlan = history.totalPlanned !== null;
  const columns = hasPlan ? 6 : 4;
  const yearDifference =
    history.totalPlanned === null
      ? null
      : Math.round((history.totalSaved - history.totalPlanned) * 100) / 100;

  const signed = (value: number | null) =>
    value === null ? '—' : `${value > 0 ? '+' : ''}${money(value)}`;
  const tone = (value: number | null) =>
    value === null || value === 0 ? '' : value > 0 ? 'text-secondary' : 'text-red-600';

  return (
    <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm print:hidden">
      <div className="p-6 pb-2">
        <h2 className="text-lg font-semibold text-stone-900">{t('historyTitle', { year })}</h2>
        <p className="mt-1 text-sm text-stone-600">{t('historyHint')}</p>
      </div>
      {/* relative: the sr-only header label is absolute and would otherwise escape the scroll
          box and widen the whole page on phones. */}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-140 text-left text-sm">
          <thead className="border-y border-stone-200 bg-stone-50 text-stone-500">
            <tr>
              <th className={`${cell} font-medium`}>{t('month')}</th>
              {hasPlan ? <th className={`${cell} font-medium`}>{t('historyPlanned')}</th> : null}
              <th className={`${cell} font-medium`}>{t('historySaved')}</th>
              {hasPlan ? <th className={`${cell} font-medium`}>{t('historyDifference')}</th> : null}
              <th className={`${cell} font-medium`}>{t('cumulative')}</th>
              <th className={cell}>
                <span className="sr-only">{t('historyEntriesHeader')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {history.rows.map((row) => {
              const expanded = open === row.month;
              const panelId = `history-${year}-${row.month}`;
              return (
                <Fragment key={row.month}>
                  <tr className="border-b border-stone-100">
                    <th className={`${cell} font-medium text-stone-800`}>
                      {monthNames[row.month - 1]}
                    </th>
                    {hasPlan ? <td className={moneyCell}>{money(row.planned ?? 0)}</td> : null}
                    <td className={`${moneyCell} font-medium text-secondary`}>
                      {money(row.saved)}
                    </td>
                    {hasPlan ? (
                      <td className={`${moneyCell} ${tone(row.difference)}`}>
                        {signed(row.difference)}
                      </td>
                    ) : null}
                    <td className={moneyCell}>{money(row.cumulativeSaved)}</td>
                    <td className={`${cell} text-right`}>
                      {row.entries.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setOpen(expanded ? null : row.month)}
                          aria-expanded={expanded}
                          aria-controls={panelId}
                          className="rounded-lg border border-stone-300 px-2 py-1 text-xs whitespace-nowrap hover:bg-stone-50"
                        >
                          {t('historyEntries', { count: row.entries.length })}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                  {expanded ? (
                    <tr id={panelId} className="border-b border-stone-100 bg-stone-50">
                      <td colSpan={columns} className="px-4 py-2">
                        <ul className="divide-y divide-stone-200">
                          {row.entries.map((e) => (
                            <li
                              key={e.id}
                              className="flex items-center justify-between gap-3 py-2 text-sm"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-stone-800">
                                  {money(e.amount)}
                                  {e.amount < 0 ? (
                                    <span className="ml-2 rounded bg-stone-200 px-1.5 py-0.5 text-xs font-normal text-stone-700">
                                      {t('withdrawal')}
                                    </span>
                                  ) : null}
                                </p>
                                <p className="text-stone-500">
                                  {t('historyRecordedOn', {
                                    date: dateFmt.format(new Date(e.createdAt)),
                                  })}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => onRemove(e.id)}
                                className="rounded-lg border border-stone-300 px-3 py-1 text-red-600 hover:bg-white"
                              >
                                {t('remove')}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-beaver-50 font-semibold text-stone-900">
              <th className="px-4 py-3 text-left whitespace-nowrap">{t('historyTotal')}</th>
              {hasPlan ? (
                <td className="px-4 py-3 whitespace-nowrap">{money(history.totalPlanned ?? 0)}</td>
              ) : null}
              <td className="px-4 py-3 whitespace-nowrap">{money(history.totalSaved)}</td>
              {hasPlan ? (
                <td className={`px-4 py-3 whitespace-nowrap ${tone(yearDifference)}`}>
                  {signed(yearDifference)}
                </td>
              ) : null}
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

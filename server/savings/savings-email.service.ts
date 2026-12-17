import { randomUUID } from 'node:crypto';

import 'server-only';

import { logger } from '@/lib/logger';
import { withSpan } from '@/lib/tracing';
import { escapeHtml, renderEmailLayout, sendEmail } from '@/server/lib/email';
import { badGateway, notFound } from '@/server/lib/errors';
import { withRetry } from '@/server/lib/retry';
import * as plans from '@/server/plans/plans.service';
import { type Currency, DEFAULT_CURRENCY, isCurrency } from '@/shared/currency';
import { calculateTypicalMonth } from '@/shared/savings/calculate';
import type { AnnualPlan, MonthBreakdown } from '@/shared/savings/types';

import type { SavingsEmailRequest } from './savings-email.schema';

/** Each try gets 2s (Resend usually answers in well under that); 3 tries in total. */
const SEND_RETRY = { attempts: 3, timeoutMs: 2_000 };

/** The session fields the email needs; `preferredCurrency` is a Better Auth additional field. */
export type SavingsEmailUser = {
  id: string;
  email: string;
  preferredCurrency?: unknown;
};

/**
 * Sends the stored plan for the requested year to the signed-in user's own address only, so the
 * endpoint can't be used to mail third parties from our sender.
 *
 * Telemetry: the route span ("savings.email") comes from route(); each step below is a child span.
 * No amounts and no email address go into spans or logs (personal and financial data).
 */
export async function send(
  user: SavingsEmailUser,
  request: SavingsEmailRequest,
): Promise<{ sent: true }> {
  const plan = await withSpan(
    'savings.email.load_plan',
    { 'savings.year': request.year },
    async (span) => {
      const found = await plans.find(user.id, request.year);
      span.setAttribute('savings.plan_found', Boolean(found));
      return found;
    },
  );
  // Thrown outside the span on purpose: a missing plan is a 404, not a failure of the lookup.
  if (!plan) throw notFound('No plan for this year');

  const month = await withSpan('savings.email.calculate', {}, () =>
    calculateTypicalMonth(plan.input),
  );

  const currency =
    request.currency ??
    (isCurrency(user.preferredCurrency) ? user.preferredCurrency : DEFAULT_CURRENCY);

  const message = await withSpan(
    'savings.email.render',
    { 'email.locale': request.locale, 'savings.currency': currency },
    (span) => {
      const rendered = {
        to: user.email,
        subject: subject(request.locale, plan.year),
        text: formatSummary(request.locale, currency, month, plan),
        html: formatHtml(request.locale, currency, user.email, month, plan),
        // Same key on every try, so a timed-out attempt that did reach Resend is not sent twice.
        idempotencyKey: `savings-plan/${randomUUID()}`,
      };
      span.setAttribute('email.html_bytes', Buffer.byteLength(rendered.html));
      return rendered;
    },
  );

  let attempts = 0;
  try {
    await withSpan(
      'savings.email.deliver',
      {
        'email.provider': 'resend',
        'email.idempotency_key': message.idempotencyKey,
        'retry.max_attempts': SEND_RETRY.attempts,
        'retry.timeout_ms': SEND_RETRY.timeoutMs,
      },
      async (span) => {
        try {
          await withRetry(
            (signal) =>
              withSpan('email.send.attempt', { 'retry.attempt': ++attempts }, () =>
                sendEmail({ ...message, signal }),
              ),
            SEND_RETRY,
          );
        } finally {
          span.setAttribute('retry.attempts', attempts);
        }
      },
    );
  } catch (error) {
    logger.error(
      'savings.email.failed',
      { 'email.provider': 'resend', 'retry.attempts': attempts },
      error,
    );
    throw badGateway('The email could not be sent right now.');
  }

  if (attempts > 1) {
    // Delivered, but only after retrying: worth watching before it turns into failures.
    logger.warn('savings.email.retried', { 'retry.attempts': attempts });
  }
  logger.info('savings.email.sent', {
    'email.locale': request.locale,
    'retry.attempts': attempts,
  });

  return { sent: true };
}

function subject(locale: SavingsEmailRequest['locale'], year: number): string {
  return locale === 'en'
    ? `Your Beaver Savings plan for ${year}`
    : `O teu plano Beaver Savings para ${year}`;
}

function formatSummary(
  locale: SavingsEmailRequest['locale'],
  currency: Currency,
  month: MonthBreakdown,
  plan: AnnualPlan & { year: number },
): string {
  const labels = locale === 'en' ? englishLabels : portugueseLabels;
  const money = new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'pt-PT', {
    style: 'currency',
    currency,
  });
  const monthName = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'pt-PT', {
    month: 'long',
  });
  const lines = [
    labels.monthTitle,
    `${labels.net}: ${money.format(month.net)}`,
    `${labels.expenses}: ${money.format(month.expenses)}`,
    `${labels.disposable}: ${money.format(month.disposable)}`,
    `${labels.savings}: ${money.format(month.savings)}`,
    `${labels.remaining}: ${money.format(month.remaining)}`,
  ];

  if (month.savingsExceedsDisposable) {
    lines.push(labels.warning);
  }

  lines.push('', `${labels.annualTitle} ${plan.year}`);

  for (const row of plan.months) {
    const name = monthName.format(new Date(2024, row.month - 1, 1));
    lines.push(
      `${name}: ${labels.savings} ${money.format(row.savings)} (${labels.cumulative} ${money.format(row.cumulativeSavings)})`,
    );
  }

  lines.push(`${labels.total}: ${money.format(plan.totalSavings)}`);

  return lines.join('\n');
}

function formatHtml(
  locale: SavingsEmailRequest['locale'],
  currency: Currency,
  to: string,
  month: MonthBreakdown,
  plan: AnnualPlan & { year: number },
): string {
  const labels = locale === 'en' ? englishLabels : portugueseLabels;
  const tag = locale === 'en' ? 'en-GB' : 'pt-PT';
  const money = new Intl.NumberFormat(tag, {
    style: 'currency',
    currency,
  });
  const monthName = new Intl.DateTimeFormat(tag, { month: 'long' });

  const card = (inner: string) => `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
      style="margin-bottom:24px;background-color:#f0f5e9;border-radius:10px;">
      <tr><td style="padding:8px 16px;">${inner}</td></tr>
    </table>`;

  const cell = (content: string, opts: { align?: string; bold?: boolean; last?: boolean } = {}) =>
    `<td align="${opts.align ?? 'left'}" style="padding:9px 0;font-size:14px;color:${
      opts.bold ? '#173d2a' : '#526357'
    };font-weight:${opts.bold ? 'bold' : 'normal'};${
      opts.last ? '' : 'border-bottom:1px solid #dfe7d3;'
    }">${content}</td>`;

  const summaryRows: [string, number, boolean?][] = [
    [labels.net, month.net, true],
    [labels.expenses, month.expenses],
    [labels.disposable, month.disposable, true],
    [labels.savings, month.savings],
    [labels.remaining, month.remaining, true],
  ];

  const summary = card(`
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      ${summaryRows
        .map(([label, value, bold], i) => {
          const last = i === summaryRows.length - 1;
          return `<tr>${cell(label, { bold, last })}${cell(money.format(value), {
            align: 'right',
            bold,
            last,
          })}</tr>`;
        })
        .join('')}
    </table>`);

  const warning = month.savingsExceedsDisposable
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
        style="margin-bottom:24px;background-color:#fdf3e1;border-radius:10px;">
        <tr>
          <td width="48" valign="top" style="padding:16px 0 16px 16px;font-size:22px;">⚠️</td>
          <td style="padding:16px 16px 16px 8px;font-size:14px;line-height:1.7;color:#7a4b00;">
            ${escapeHtml(labels.warning)}
          </td>
        </tr>
      </table>`
    : '';

  const th = (content: string, align = 'left') =>
    `<td align="${align}" style="padding:9px 0;font-size:12px;font-weight:bold;text-transform:uppercase;letter-spacing:0.04em;color:#7b887d;border-bottom:1px solid #dfe7d3;">${content}</td>`;

  const annualRows = plan.months
    .map((row) => {
      const name = monthName.format(new Date(2024, row.month - 1, 1));
      return `<tr>
        <td style="padding:9px 0;font-size:14px;color:#526357;border-bottom:1px solid #dfe7d3;text-transform:capitalize;">${escapeHtml(name)}</td>
        ${cell(money.format(row.savings), { align: 'right' })}
        ${cell(money.format(row.cumulativeSavings), { align: 'right' })}
      </tr>`;
    })
    .join('');

  const annual = card(`
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr>${th('')}${th(escapeHtml(labels.savings), 'right')}${th(escapeHtml(labels.cumulative), 'right')}</tr>
      ${annualRows}
      <tr>
        ${cell(escapeHtml(labels.total), { bold: true, last: true })}
        <td></td>
        ${cell(money.format(plan.totalSavings), { align: 'right', bold: true, last: true })}
      </tr>
    </table>`);

  const sectionTitle = (text: string) =>
    `<h3 style="margin:0 0 12px;font-size:20px;color:#173d2a;">${escapeHtml(text)}</h3>`;

  const content = [
    sectionTitle(labels.monthTitle),
    summary,
    warning,
    sectionTitle(`${labels.annualTitle} ${plan.year}`),
    annual,
  ].join('');

  return renderEmailLayout({
    lang: locale === 'en' ? 'en' : 'pt',
    title: subject(locale, plan.year),
    preheader: labels.preheader,
    tagline: labels.tagline,
    content,
    footerNote: labels.sentTo(to),
    websiteLabel: labels.website,
  });
}

const portugueseLabels = {
  monthTitle: 'Calculadora do mês',
  annualTitle: 'Plano anual',
  net: 'Rendimento líquido',
  expenses: 'Despesas',
  disposable: 'Disponível',
  savings: 'Poupança',
  remaining: 'Remanescente',
  cumulative: 'acumulado',
  total: 'Total no ano',
  warning: 'A poupança é superior ao disponível depois das despesas.',
  preheader: 'O resumo da sua poupança mensal e anual.',
  tagline: 'Poupe passo a passo.',
  sentTo: (email: string) => `Este email foi enviado para ${email}.`,
  website: 'Visite o nosso site',
};

const englishLabels = {
  monthTitle: 'Monthly calculator',
  annualTitle: 'Annual plan',
  net: 'Net',
  expenses: 'Expenses',
  disposable: 'Disposable',
  savings: 'Savings',
  remaining: 'Remaining',
  cumulative: 'cumulative',
  total: 'Year total',
  warning: 'Savings are higher than what is left after expenses.',
  preheader: 'Your monthly and annual savings summary.',
  tagline: 'Save bit by bit.',
  sentTo: (email: string) => `This email was sent to ${email}.`,
  website: 'Visit our website',
};

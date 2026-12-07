import 'server-only';

import * as calculator from '@/server/calculator/calculator.service';
import * as dam from '@/server/dam/dam.service';
import { generateTextResponse, isAiApiError } from '@/server/lib/ai';
import { badGateway, gatewayTimeout, notFound } from '@/server/lib/errors';
import * as plans from '@/server/plans/plans.service';
import { DEFAULT_CURRENCY, isCurrency } from '@/shared/currency';
import { calculateAnnualPlan, calculateTypicalMonth } from '@/shared/savings/calculate';
import { summarizeYear } from '@/shared/savings/history';
import { periodOf } from '@/shared/savings/period';
import { suggestSavings } from '@/shared/savings/suggestions';
import type { AnnualPlan, SavingsInput } from '@/shared/savings/types';

import { askInstruction, insightsInstruction } from './coach.prompts';
import type { CoachLocale } from './coach.schema';

/** Each request is a paid LLM call, so the limit is much tighter than the global default. */
export const COACH_RATE_LIMIT = { limit: 10 };

/** The session fields the coach needs; `preferredCurrency` is a Better Auth additional field. */
export type CoachUser = {
  id: string;
  preferredCurrency?: unknown;
};

export type CoachResponse = {
  advice: string;
  generatedAt: string;
};

export async function insights(user: CoachUser, locale: CoachLocale): Promise<CoachResponse> {
  const context = await buildContext(user);
  if (!context.plan) {
    throw notFound('No savings plan found. Use the calculator first.');
  }

  return generate(
    `User data (JSON):\n${JSON.stringify(context)}`,
    insightsInstruction(locale, context.currency),
  );
}

export async function ask(
  user: CoachUser,
  question: string,
  locale: CoachLocale,
): Promise<CoachResponse> {
  const context = await buildContext(user);

  return generate(
    [
      `User data (JSON):\n${JSON.stringify(context)}`,
      `User question:\n"""\n${question.trim()}\n"""`,
    ].join('\n\n'),
    askInstruction(locale, context.currency),
  );
}

/** Aggregates everything the coach knows about the user into a compact, model-friendly object. */
async function buildContext(user: CoachUser) {
  const now = periodOf(new Date());
  const [{ input }, habits, damState, storedPlan] = await Promise.all([
    calculator.getLatest(user.id),
    calculator.getHabits(user.id),
    dam.list(user.id),
    plans.find(user.id, now.year),
  ]);

  // The stored plan for this year is the commitment; the latest form input is only a fallback.
  const plan = storedPlan
    ? { year: storedPlan.year, ...describePlan(storedPlan.input, storedPlan) }
    : input
      ? describePlan(input)
      : null;

  return {
    currency: isCurrency(user.preferredCurrency) ? user.preferredCurrency : DEFAULT_CURRENCY,
    plan,
    habits: habits.samples > 0 ? habits : null,
    dam: { totalSaved: damState.total, deposits: damState.entries.length },
    yearToDate: describeYearToDate(damState.entries, storedPlan?.months ?? null, now),
  };
}

function describeYearToDate(
  entries: { amount: number; year: number; month: number }[],
  planMonths: AnnualPlan['months'] | null,
  now: { year: number; month: number },
) {
  const { rows } = summarizeYear(entries, now.year, planMonths);
  const elapsed = rows.filter((r) => r.month <= now.month);
  const round2 = (n: number) => Math.round(n * 100) / 100;

  return {
    year: now.year,
    throughMonth: now.month,
    saved: round2(elapsed.reduce((sum, r) => sum + r.saved, 0)),
    planned: planMonths ? round2(elapsed.reduce((sum, r) => sum + (r.planned ?? 0), 0)) : null,
  };
}

async function generate(input: string, instruction: string): Promise<CoachResponse> {
  let text: string | undefined;
  try {
    text = await generateTextResponse(input, instruction);
  } catch (error) {
    // generateTextResponse already logs the details; map to a gateway error for the client.
    const isTimeout =
      !isAiApiError(error) &&
      error instanceof Error &&
      /timeout|timed out|abort/i.test(`${error.name} ${error.message}`);
    if (isTimeout) {
      throw gatewayTimeout('The savings coach took too long to respond.');
    }
    throw badGateway('The savings coach is unavailable right now.');
  }

  const advice = text?.trim();
  if (!advice) {
    throw badGateway('The savings coach returned an empty response.');
  }

  return { advice, generatedAt: new Date().toISOString() };
}

function describePlan(input: SavingsInput, plan: AnnualPlan = calculateAnnualPlan(input)) {
  const month = calculateTypicalMonth(input);

  return {
    input,
    typicalMonth: month,
    annualSavings: plan.totalSavings,
    /** Smallest amount left over in any month of the year (negative means a shortfall). */
    tightestMonthRemaining: Math.min(...plan.months.map((m) => m.remaining)),
    suggestion: suggestSavings(input),
  };
}

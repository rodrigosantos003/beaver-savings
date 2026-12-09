import 'server-only';

import { notFound } from '@/server/lib/errors';
import { toObjectId } from '@/server/lib/object-id';
import { calculateAnnualPlan } from '@/shared/savings/calculate';
import type { AnnualMonth, SavingsInput } from '@/shared/savings/types';

import * as repo from './plans.repository';
import type { AnnualPlanDocument } from './plans.repository';

export type PlanResponse = {
  year: number;
  input: SavingsInput;
  months: AnnualMonth[];
  totalSavings: number;
  simulatedAt: string;
};

function toResponse(doc: AnnualPlanDocument): PlanResponse {
  return {
    year: doc.year,
    input: doc.input,
    months: doc.months,
    totalSavings: doc.totalSavings,
    simulatedAt: doc.simulatedAt.toISOString(),
  };
}

export async function find(userId: string, year: number): Promise<PlanResponse | null> {
  const doc = await repo.findByUserIdAndYear(toObjectId(userId, 'userId'), year);
  return doc ? toResponse(doc) : null;
}

export async function get(userId: string, year: number): Promise<PlanResponse> {
  const plan = await find(userId, year);
  if (!plan) throw notFound('No plan for this year');
  return plan;
}

export async function listYears(userId: string): Promise<{ years: number[] }> {
  return { years: await repo.listYears(toObjectId(userId, 'userId')) };
}

export async function simulate(
  userId: string,
  year: number,
  input: SavingsInput,
): Promise<PlanResponse> {
  const { months, totalSavings } = calculateAnnualPlan(input);
  const doc = await repo.upsert({
    userId: toObjectId(userId, 'userId'),
    year,
    input,
    months,
    totalSavings,
    simulatedAt: new Date(),
  });
  return toResponse(doc);
}

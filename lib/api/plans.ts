import type { AnnualMonth, SavingsInput } from '@/shared/savings/types';

import { HttpError, request } from './index';

export type StoredPlan = {
  year: number;
  input: SavingsInput;
  months: AnnualMonth[];
  totalSavings: number;
  simulatedAt: string;
};

export function listPlanYears() {
  return request<{ years: number[] }>('/plans');
}

/** Resolves to null when the year has no plan yet. */
export async function getPlan(year: number): Promise<StoredPlan | null> {
  try {
    return await request<StoredPlan>(`/plans/${year}`);
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error;
  }
}

export function simulatePlan(year: number, input: SavingsInput) {
  return request<StoredPlan>(`/plans/${year}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

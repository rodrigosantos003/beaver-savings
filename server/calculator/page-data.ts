import 'server-only';

import { logger } from '@/lib/logger';
import { getSession } from '@/server/auth/session';
import * as dam from '@/server/dam/dam.service';
import * as plans from '@/server/plans/plans.service';
import { periodOf } from '@/shared/savings/period';

import * as calculator from './calculator.service';

/** Resolves to null on any failure, so a data hiccup renders the page without saved data. */
async function orNull<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    logger.error('calculator.pageData.failed', undefined, error);
    return null;
  }
}

/** Everything the calculator page needs for the signed-in user, read straight from the services. */
export async function getCalculatorPageData() {
  const session = await getSession();
  const user = session?.user;
  // Computed here and passed down so server and client render the same "current" month.
  const currentPeriod = periodOf(new Date());

  if (!user) {
    return {
      user: null,
      currentPeriod,
      savedInput: null,
      habits: null,
      damEntries: null,
      plan: null,
      planYears: null,
    };
  }

  const [latest, damState, plan, planYears] = await Promise.all([
    orNull(calculator.getLatest(user.id)),
    orNull(dam.list(user.id)),
    orNull(plans.find(user.id, currentPeriod.year)),
    orNull(plans.listYears(user.id)),
  ]);

  return {
    user,
    currentPeriod,
    savedInput: latest?.input ?? null,
    damEntries: damState?.entries ?? null,
    plan,
    planYears: planYears?.years ?? null,
  };
}

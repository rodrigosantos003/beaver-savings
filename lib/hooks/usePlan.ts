'use client';

import { useCallback, useEffect, useState } from 'react';

import type { SavingsInput } from '@/shared/savings/types';

import { type StoredPlan, getPlan, simulatePlan } from '../api/plans';

export type { StoredPlan };

/** `undefined` = not fetched yet, `null` = the year has no plan. */
type PlanCache = Record<number, StoredPlan | null | undefined>;

export function usePlan(
  enabled: boolean,
  initialYear: number,
  initialPlan: StoredPlan | null,
  initialYears: number[],
) {
  const [year, setYear] = useState(initialYear);
  const [cache, setCache] = useState<PlanCache>(() => ({ [initialYear]: initialPlan }));
  const [planYears, setPlanYears] = useState(initialYears);
  const [loadFailed, setLoadFailed] = useState<number | null>(null);
  const [simulating, setSimulating] = useState(false);

  const cached = cache[year];

  useEffect(() => {
    if (!enabled || cached !== undefined || loadFailed === year) return;
    let cancelled = false;
    getPlan(year)
      .then((plan) => {
        if (!cancelled) setCache((prev) => ({ ...prev, [year]: plan }));
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(year);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, year, cached, loadFailed]);

  const selectYear = useCallback((next: number) => {
    setLoadFailed(null);
    setYear(next);
  }, []);

  const simulate = useCallback(
    async (input: SavingsInput): Promise<boolean> => {
      setSimulating(true);
      try {
        const plan = await simulatePlan(year, input);
        setCache((prev) => ({ ...prev, [year]: plan }));
        setPlanYears((prev) => (prev.includes(year) ? prev : [...prev, year]));
        setLoadFailed(null);
        return true;
      } catch {
        return false;
      } finally {
        setSimulating(false);
      }
    },
    [year],
  );

  return {
    year,
    selectYear,
    plan: cached ?? null,
    loading: enabled && cached === undefined && loadFailed !== year,
    loadError: loadFailed === year,
    planYears,
    simulating,
    simulate,
  };
}

export type PlanState = ReturnType<typeof usePlan>;

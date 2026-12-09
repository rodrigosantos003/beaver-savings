import { z } from 'zod';

import { saveCalculatorInputSchema } from '@/server/calculator/calculator.schema';
import { MIN_YEAR, latestPeriod } from '@/shared/savings/period';

/** Next year is allowed so a plan can be simulated in December. */
export const planYearParamsSchema = z.object({
  year: z.coerce
    .number()
    .int()
    .min(MIN_YEAR)
    .refine((year) => year <= latestPeriod().year + 1, 'is too far in the future'),
});

export const simulatePlanSchema = saveCalculatorInputSchema;

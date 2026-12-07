import { z } from 'zod';

import { money, month } from '@/server/lib/validation';
import { MIN_YEAR, isAfterPeriod, latestPeriod } from '@/shared/savings/period';

export const createDamEntrySchema = z
  .object({
    amount: money({ max: 1_000_000 }),
    year: z.coerce.number().int().min(MIN_YEAR),
    month: month(),
  })
  .refine((period) => !isAfterPeriod(period, latestPeriod()), {
    message: 'cannot be in the future',
    path: ['month'],
  });

export type CreateDamEntry = z.infer<typeof createDamEntrySchema>;

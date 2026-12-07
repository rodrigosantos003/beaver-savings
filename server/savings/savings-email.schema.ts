import { z } from 'zod';

import { planYearParamsSchema } from '@/server/plans/plans.schema';
import { CURRENCIES } from '@/shared/currency';

/** No recipient field: the email always goes to the signed-in user's own address. */
export const savingsEmailSchema = planYearParamsSchema.extend({
  locale: z.enum(['pt', 'en']).default('pt'),
  /** The currency the calculator showed; falls back to the user's preference. */
  currency: z.enum(CURRENCIES).optional(),
});

export type SavingsEmailRequest = z.infer<typeof savingsEmailSchema>;

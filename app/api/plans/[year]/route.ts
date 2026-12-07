import { readJson, route } from '@/server/lib/route';
import { planYearParamsSchema, simulatePlanSchema } from '@/server/plans/plans.schema';
import * as plans from '@/server/plans/plans.service';

export const GET = route<{ year: string }>({ name: 'plans.get' }, ({ params, user }) =>
  plans.get(user.id, planYearParamsSchema.parse(params).year),
);

export const PUT = route<{ year: string }>(
  { name: 'plans.simulate' },
  async ({ req, params, user }) =>
    plans.simulate(
      user.id,
      planYearParamsSchema.parse(params).year,
      await readJson(req, simulatePlanSchema),
    ),
);

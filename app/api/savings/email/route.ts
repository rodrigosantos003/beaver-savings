import { readJson, route } from '@/server/lib/route';
import { savingsEmailSchema } from '@/server/savings/savings-email.schema';
import * as savingsEmail from '@/server/savings/savings-email.service';

export const POST = route(
  { name: 'savings.email', rateLimit: { limit: 5 }, status: 201 },
  async ({ req, user }) => savingsEmail.send(user, await readJson(req, savingsEmailSchema)),
);

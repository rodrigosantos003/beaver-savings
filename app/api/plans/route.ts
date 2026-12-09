import { route } from '@/server/lib/route';
import * as plans from '@/server/plans/plans.service';

export const GET = route({ name: 'plans.list' }, ({ user }) => plans.listYears(user.id));

import 'server-only';

import { notFound } from '@/server/lib/errors';
import { toObjectId } from '@/server/lib/object-id';
import { periodOf } from '@/shared/savings/period';

import * as repo from './dam.repository';
import type { DamEntryDocument } from './dam.repository';
import type { CreateDamEntry } from './dam.schema';

export type DamEntryResponse = {
  id: string;
  amount: number;
  year: number;
  month: number;
  createdAt: string;
};

export type DamResponse = {
  entries: DamEntryResponse[];
  /** All-time total, across every year and month. */
  total: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

function toResponse(doc: DamEntryDocument): DamEntryResponse {
  const period =
    doc.year && doc.month ? { year: doc.year, month: doc.month } : periodOf(doc.createdAt);

  return {
    id: doc._id.toString(),
    amount: doc.amount,
    ...period,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function list(userId: string): Promise<DamResponse> {
  const docs = await repo.findByUserId(toObjectId(userId, 'userId'));
  return {
    entries: docs.map(toResponse),
    total: round2(docs.reduce((sum, d) => sum + d.amount, 0)),
  };
}

export async function create(userId: string, input: CreateDamEntry): Promise<DamEntryResponse> {
  const doc = await repo.create({
    userId: toObjectId(userId, 'userId'),
    amount: round2(input.amount),
    year: input.year,
    month: input.month,
  });
  return toResponse(doc);
}

export async function remove(userId: string, id: string): Promise<void> {
  const deleted = await repo.deleteByIdAndUserId(
    toObjectId(id, 'id'),
    toObjectId(userId, 'userId'),
  );
  if (!deleted) throw notFound('Dam entry not found');
}

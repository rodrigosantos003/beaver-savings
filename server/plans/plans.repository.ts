import { Schema, Types } from 'mongoose';
import 'server-only';

import { getModel } from '@/server/db/connection';
import type { AnnualMonth, SavingsInput } from '@/shared/savings/types';

export interface AnnualPlan {
  userId: Types.ObjectId;
  year: number;
  input: SavingsInput;
  /** Stored as calculated, so later changes to the formula don't rewrite past plans. */
  months: AnnualMonth[];
  totalSavings: number;
  simulatedAt: Date;
}

const AnnualPlanSchema = new Schema<AnnualPlan>(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    year: { type: Number, required: true },
    input: { type: Schema.Types.Mixed, required: true },
    months: { type: Schema.Types.Mixed, required: true },
    totalSavings: { type: Number, required: true },
    simulatedAt: { type: Date, required: true },
  },
  { collection: 'annual_plans' },
);

AnnualPlanSchema.index({ userId: 1, year: 1 }, { name: 'by_userId_year', unique: true });

export type AnnualPlanDocument = AnnualPlan & { _id: Types.ObjectId };

const model = () => getModel('AnnualPlan', AnnualPlanSchema);

export function findByUserIdAndYear(
  userId: Types.ObjectId,
  year: number,
): Promise<AnnualPlanDocument | null> {
  return model().findOne({ userId, year }).lean<AnnualPlanDocument>().exec();
}

export async function listYears(userId: Types.ObjectId): Promise<number[]> {
  const docs = await model()
    .find({ userId }, { _id: 0, year: 1 })
    .sort({ year: -1 })
    .lean<{ year: number }[]>()
    .exec();
  return docs.map((d) => d.year);
}

/** One plan per user and year: a new simulation replaces the old one. */
export function upsert(data: Omit<AnnualPlanDocument, '_id'>): Promise<AnnualPlanDocument> {
  const { userId, year, ...rest } = data;
  return model()
    .findOneAndUpdate(
      { userId, year },
      { $set: rest },
      { upsert: true, returnDocument: 'after', runValidators: true },
    )
    .lean<AnnualPlanDocument>()
    .orFail()
    .exec();
}

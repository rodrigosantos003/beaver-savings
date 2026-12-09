import { Schema, Types } from 'mongoose';
import 'server-only';

import { getModel } from '@/server/db/connection';

export interface DamEntry {
  userId: Types.ObjectId;
  amount: number;
  /** Missing on entries created before savings were dated; derive them from `createdAt`. */
  year?: number;
  month?: number;
  createdAt: Date;
}

const DamEntrySchema = new Schema<DamEntry>(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    amount: { type: Number, required: true },
    year: { type: Number },
    month: { type: Number, min: 1, max: 12 },
  },
  {
    collection: 'dam_entries',
    timestamps: { createdAt: true, updatedAt: false },
  },
);

DamEntrySchema.index({ userId: 1, createdAt: -1 }, { name: 'by_userId_createdAt' });
DamEntrySchema.index({ userId: 1, year: 1, month: 1 }, { name: 'by_userId_period' });

export type DamEntryDocument = DamEntry & { _id: Types.ObjectId };

const model = () => getModel('DamEntry', DamEntrySchema);

export function findByUserId(userId: Types.ObjectId): Promise<DamEntryDocument[]> {
  return model().find({ userId }).sort({ createdAt: -1 }).lean<DamEntryDocument[]>().exec();
}

export async function create(
  data: Omit<DamEntryDocument, '_id' | 'createdAt'>,
): Promise<DamEntryDocument> {
  const doc = await model().create(data);
  return doc.toObject();
}

/** Scoped by userId so users can only delete their own entries. */
export async function deleteByIdAndUserId(id: Types.ObjectId, userId: Types.ObjectId) {
  const { deletedCount } = await model().deleteOne({ _id: id, userId });
  return deletedCount === 1;
}

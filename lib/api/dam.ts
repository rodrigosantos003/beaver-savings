import type { Period } from '@/shared/savings/period';

import { request } from './index';

export type DamEntry = {
  id: string;
  amount: number;
  /** The month the saving belongs to, which may differ from when it was recorded. */
  year: number;
  month: number;
  createdAt: string;
};

export type DamState = {
  entries: DamEntry[];
  total: number;
};

export function listDam() {
  return request<DamState>('/dam');
}

export function addDamEntry(amount: number, period: Period) {
  return request<DamEntry>('/dam', {
    method: 'POST',
    body: JSON.stringify({ amount, ...period }),
  });
}

export function removeDamEntry(id: string) {
  return request<void>(`/dam/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

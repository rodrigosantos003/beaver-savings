'use client';

import { useSearchParams } from 'next/navigation';

export const DASHBOARD_PATH = '/calculator';
export const DASHBOARD_VIEWS = ['calculator', 'dam', 'plan'] as const;
export type DashboardView = (typeof DASHBOARD_VIEWS)[number];

const DEFAULT_VIEW: DashboardView = 'calculator';

function parseView(value: string | null): DashboardView {
  return DASHBOARD_VIEWS.find((view) => view === value) ?? DEFAULT_VIEW;
}

export function dashboardHref(view: DashboardView): string {
  return view === DEFAULT_VIEW ? DASHBOARD_PATH : `${DASHBOARD_PATH}?view=${view}`;
}

export function useDashboardView(): DashboardView {
  return parseView(useSearchParams().get('view'));
}

/**
 * Switches views with the History API so the calculator's form and plan state survive and no
 * server round trip happens. Next.js syncs useSearchParams with pushState.
 */
export function showDashboardView(view: DashboardView) {
  const params = new URLSearchParams(window.location.search);
  if (view === DEFAULT_VIEW) params.delete('view');
  else params.set('view', view);
  const query = params.toString();
  window.history.pushState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  window.scrollTo({ top: 0 });
}

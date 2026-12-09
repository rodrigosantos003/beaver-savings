'use client';

import type { MouseEvent, ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import { Link, usePathname } from '@/i18n/navigation';
import {
  DASHBOARD_PATH,
  type DashboardView,
  dashboardHref,
  showDashboardView,
  useDashboardView,
} from '@/lib/hooks/useDashboardView';

const ICONS: Record<DashboardView, ReactNode> = {
  calculator: (
    <>
      <rect x="5" y="2.5" width="14" height="19" rx="2" />
      <path d="M8.5 6.5h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h.01M15.5 18h.01" />
    </>
  ),
  dam: (
    <>
      <path d="M3 20h18" />
      <rect x="4" y="13.5" width="16" height="6.5" rx="1" />
      <rect x="6" y="7.5" width="12" height="6" rx="1" />
      <path d="M9 4.5h6M12 7.5v6M8 13.5v6.5M16 13.5v6.5" />
    </>
  ),
  plan: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" />
    </>
  ),
};

const ITEMS: { view: DashboardView; label: 'calculator' | 'dam' | 'plan' }[] = [
  { view: 'calculator', label: 'calculator' },
  { view: 'dam', label: 'dam' },
  { view: 'plan', label: 'plan' },
];

export function NavIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** The current dashboard view, or null when another page is open. */
function useActiveView(): DashboardView | null {
  const onDashboard = usePathname() === DASHBOARD_PATH;
  const view = useDashboardView();
  return onDashboard ? view : null;
}

function useSwitchView(onDashboard: boolean) {
  return (event: MouseEvent<HTMLAnchorElement>, view: DashboardView) => {
    // Modified clicks keep the browser's open-in-new-tab behaviour.
    if (!onDashboard || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    showDashboardView(view);
  };
}

/** Header tabs on tablets and desktops. */
export function DashboardTabs() {
  const t = useTranslations('nav');
  const active = useActiveView();
  const switchView = useSwitchView(active !== null);

  return (
    <nav aria-label={t('dashboard')} className="hidden items-center gap-1 md:flex">
      {ITEMS.map(({ view, label }) => (
        <Link
          key={view}
          href={dashboardHref(view)}
          onClick={(event) => switchView(event, view)}
          aria-current={active === view ? 'page' : undefined}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
            active === view
              ? 'bg-secondary-subtle text-secondary'
              : 'text-stone-500 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          {t(label)}
        </Link>
      ))}
    </nav>
  );
}

type TabBarProps = {
  /** Raised button in the middle of the bar. */
  coach: ReactNode;
  /** Last tab, which opens the account sheet. */
  account: ReactNode;
};

/** Bottom tab bar on phones. */
export function TabBar({ coach, account }: TabBarProps) {
  const t = useTranslations('nav');
  const active = useActiveView();
  const switchView = useSwitchView(active !== null);

  const tab = ({ view, label }: (typeof ITEMS)[number]) => (
    <li key={view}>
      <Link
        href={dashboardHref(view)}
        onClick={(event) => switchView(event, view)}
        aria-current={active === view ? 'page' : undefined}
        className={tabClass(active === view)}
      >
        <NavIcon>{ICONS[view]}</NavIcon>
        {t(label)}
      </Link>
    </li>
  );

  return (
    <nav
      id="app-tab-bar"
      aria-label={t('dashboard')}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/90 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] backdrop-blur-sm md:hidden print:hidden"
    >
      <ul className="mx-auto grid h-(--tab-bar-height) max-w-md grid-cols-5">
        {ITEMS.slice(0, 2).map(tab)}
        <li>{coach}</li>
        {ITEMS.slice(2).map(tab)}
        <li>{account}</li>
      </ul>
    </nav>
  );
}

export function tabClass(active: boolean) {
  return `flex h-full w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
    active ? 'text-secondary' : 'text-stone-500 hover:text-stone-900'
  }`;
}

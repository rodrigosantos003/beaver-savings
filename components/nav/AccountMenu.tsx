'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { useTranslations } from 'next-intl';

import { CurrencySelect } from '@/components/CurrencySelect';
import { LanguageSelect } from '@/components/LanguageSwitcher';
import { DownloadDataLink } from '@/components/account/DownloadDataLink';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import type { Currency } from '@/shared/currency';

import { NavIcon, tabClass } from './DashboardNav';

const selectClass =
  'w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 sm:text-sm';
const itemBase =
  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors';
const itemClass = `${itemBase} text-stone-700 hover:bg-stone-100 hover:text-stone-900`;
const dangerItemClass = `${itemBase} text-red-600 hover:bg-red-50 hover:text-red-700`;
const labelClass = 'flex items-center gap-1.5';

const MENU_ICONS = {
  language: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
    </>
  ),
  currency: (
    <>
      <ellipse cx="9" cy="7" rx="6" ry="3" />
      <path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7" />
      <path d="M9 18c0 1.7 2.7 3 6 3s6-1.3 6-3v-5c0-1.6-2.4-2.9-5.5-3" />
    </>
  ),
  passkeys: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m10.8 12.2 8.7-8.7M16 7l3 3M18.5 4.5l2 2" />
    </>
  ),
  download: <path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" />,
  delete: (
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" />
  ),
  signOut: <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16.5 14.5 12 10 7.5M14.5 12H4" />,
} satisfies Record<string, ReactNode>;

function MenuIcon({ name, size = 18 }: { name: keyof typeof MENU_ICONS; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {MENU_ICONS[name]}
    </svg>
  );
}

/** Open state that resets when the page changes and closes on Escape or a click outside `ref` and `panelRef`. */
function useDisclosure() {
  const pathname = usePathname();
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  const ref = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenedOn(null);
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!ref.current?.contains(target) && !panelRef.current?.contains(target)) setOpenedOn(null);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return {
    open,
    ref,
    panelRef,
    toggle: () => setOpenedOn(open ? null : pathname),
    close: () => setOpenedOn(null),
  };
}

function AccountPanel({ currency }: { currency: Currency }) {
  const t = useTranslations();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user;

  async function signOut() {
    await authClient.signOut();
    router.replace('/');
    router.refresh();
  }

  return (
    <div className="grid gap-4">
      {user ? (
        <div className="min-w-0 px-3">
          <p className="truncate text-sm font-semibold text-stone-900">{user.name}</p>
          <p className="truncate text-sm text-stone-500">{user.email}</p>
        </div>
      ) : null}

      <div className="grid gap-3 border-t border-stone-200 px-3 pt-4">
        <label className="grid gap-1 text-xs font-medium text-stone-500">
          <span className={labelClass}>
            <MenuIcon name="language" size={14} />
            {t('nav.language')}
          </span>
          <LanguageSelect className={selectClass} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-500">
          <span className={labelClass}>
            <MenuIcon name="currency" size={14} />
            {t('currencySwitcher.label')}
          </span>
          <CurrencySelect initial={currency} className={selectClass} />
        </label>
      </div>

      <div className="grid border-t border-stone-200 pt-2">
        <Link href="/passkeys" prefetch={false} className={itemClass}>
          <MenuIcon name="passkeys" />
          {t('passkeys.link')}
        </Link>
        <DownloadDataLink className={itemClass} icon={<MenuIcon name="download" />} />
        <Link href="/delete-account" prefetch={false} className={dangerItemClass}>
          <MenuIcon name="delete" />
          {t('calculator.deleteAccount')}
        </Link>
      </div>

      <div className="grid border-t border-stone-200 pt-2">
        <button type="button" onClick={() => void signOut()} className={itemClass}>
          <MenuIcon name="signOut" />
          {t('nav.signOut')}
        </button>
      </div>
    </div>
  );
}

function initialOf(name: string | undefined, email: string | undefined) {
  return (name?.trim() || email || '?').charAt(0).toUpperCase();
}

/** Avatar button and dropdown in the header on tablets and desktops. */
export function AccountMenu({ currency }: { currency: Currency }) {
  const t = useTranslations('nav');
  const { data: session } = authClient.useSession();
  const { open, ref, toggle } = useDisclosure();

  return (
    <div ref={ref} className="relative hidden md:block">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="account-menu"
        aria-label={t('accountMenu')}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-beaver-100 text-sm font-semibold text-beaver-900 transition-colors hover:bg-beaver-200"
      >
        {initialOf(session?.user.name, session?.user.email)}
      </button>

      {open && (
        <div
          id="account-menu"
          className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-stone-200 bg-white py-4 shadow-lg"
        >
          <AccountPanel currency={currency} />
        </div>
      )}
    </div>
  );
}

/** Last tab of the phone tab bar; opens the account settings as a bottom sheet. */
export function AccountTab({ currency }: { currency: Currency }) {
  const t = useTranslations('nav');
  const { open, ref, panelRef, toggle, close } = useDisclosure();
  const onAccountPage = ['/passkeys', '/delete-account'].includes(usePathname());

  return (
    <div ref={ref} className="h-full">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="account-sheet"
        className={tabClass(open || onAccountPage)}
      >
        <NavIcon>
          <circle cx="12" cy="8.5" r="3.5" />
          <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
        </NavIcon>
        {t('account')}
      </button>

      {/* Portalled: the tab bar's backdrop-filter would otherwise contain this fixed overlay. */}
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 flex flex-col justify-end print:hidden">
            <button
              type="button"
              tabIndex={-1}
              aria-label={t('closeMenu')}
              onClick={close}
              className="absolute inset-0 bg-stone-900/30"
            />
            <div
              ref={panelRef}
              id="account-sheet"
              role="dialog"
              aria-modal="true"
              aria-label={t('account')}
              className="relative max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-white pt-2 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] shadow-2xl"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-stone-300" aria-hidden="true" />
              <AccountPanel currency={currency} />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

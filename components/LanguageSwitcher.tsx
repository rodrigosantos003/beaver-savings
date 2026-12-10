'use client';

import { useEffect, useRef, useState, useTransition } from 'react';

import type { FlagComponent } from 'country-flag-icons/react/3x2';
import GB from 'country-flag-icons/react/3x2/GB';
import PT from 'country-flag-icons/react/3x2/PT';
import { useLocale, useTranslations } from 'next-intl';

import { usePathname, useRouter } from '@/i18n/navigation';
import { type Locale, isLocale, routing } from '@/i18n/routing';
import { authClient } from '@/lib/auth-client';

const FLAGS: Record<string, FlagComponent> = {
  en: GB,
  pt: PT,
};

/**
 * Switches the app language. Signed in, the choice is saved to the account first, so other
 * devices (and LocaleSync after this navigation) pick it up; signed out, next-intl keeps it in
 * the NEXT_LOCALE cookie.
 */
function useSwitchLocale() {
  const t = useTranslations('languageSwitcher');
  const locale = useLocale();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [isPending, startTransition] = useTransition();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function switchTo(next: Locale, href: string) {
    if (next === locale) return;
    setError(null);

    if (session) {
      setSaving(true);
      const { error } = await authClient.updateUser({ preferredLocale: next });
      setSaving(false);
      if (error) {
        setError(t('saveFailed'));
        return;
      }
    }

    startTransition(() => {
      router.replace(href, { locale: next });
    });
  }

  return { locale, switchTo, isPending: isPending || saving, error };
}

function SaveError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="mt-2 text-sm text-danger">
      {error}
    </p>
  );
}

function Flag({ locale, className }: { locale: string; className?: string }) {
  const Component = FLAGS[locale];
  if (!Component) return null;
  return <Component aria-hidden className={className} />;
}

export function LanguageSwitcher() {
  const t = useTranslations('languageSwitcher');
  const pathname = usePathname();
  const { locale, switchTo, isPending, error } = useSwitchLocale();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  function select(next: Locale) {
    setOpen(false);
    void switchTo(next, pathname);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={isPending}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('label')}
        className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 px-2.5 py-1.5 sm:gap-2 sm:px-3 text-sm font-medium text-stone-600 transition-colors hover:text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-300 disabled:opacity-50"
      >
        <Flag locale={locale} className="h-3.5 w-5 rounded-xs" />
        <span className="hidden sm:inline">{t(`locales.${locale as Locale}`)}</span>
        <span className="uppercase sm:hidden">{locale}</span>
        <svg
          aria-hidden
          viewBox="0 0 20 20"
          fill="currentColor"
          className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t('label')}
          className="absolute right-0 z-50 mt-2 min-w-40 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 shadow-lg"
        >
          {routing.locales.map((l) => (
            <li key={l} role="option" aria-selected={l === locale}>
              <button
                type="button"
                onClick={() => select(l)}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-stone-50 ${
                  l === locale ? 'font-semibold text-stone-900' : 'text-stone-600'
                }`}
              >
                <Flag locale={l} className="h-3.5 w-5 rounded-xs" />
                {t(`locales.${l}`)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <div className="absolute right-0 z-50 mt-2 w-60 rounded-xl border border-stone-200 bg-white px-3 py-2 shadow-lg">
          <SaveError error={error} />
        </div>
      )}
    </div>
  );
}

export function LanguageSelect({ className }: { className?: string }) {
  const t = useTranslations('languageSwitcher');
  const pathname = usePathname();
  const { locale, switchTo, isPending, error } = useSwitchLocale();

  function select(next: string) {
    // Keeps the query, e.g. the open dashboard view.
    if (isLocale(next)) void switchTo(next, `${pathname}${window.location.search}`);
  }

  return (
    <>
      <select
        aria-label={t('label')}
        value={locale}
        disabled={isPending}
        onChange={(event) => select(event.target.value)}
        className={className}
      >
        {routing.locales.map((l) => (
          <option key={l} value={l}>
            {t(`locales.${l}`)}
          </option>
        ))}
      </select>
      <SaveError error={error} />
    </>
  );
}

/**
 * Moves a signed-in user to the language saved on their account, e.g. right after sign-in or on
 * a new device. The saved locale comes from the server render, so it is current after a switch.
 */
export function LocaleSync({ savedLocale }: { savedLocale?: Locale }) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (savedLocale && savedLocale !== locale) {
      router.replace(`${pathname}${window.location.search}`, { locale: savedLocale });
    }
  }, [savedLocale, locale, pathname, router]);

  return null;
}

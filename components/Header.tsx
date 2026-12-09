import { headers } from 'next/headers';
import Image from 'next/image';
import { Suspense } from 'react';

import { getSessionCookie } from 'better-auth/cookies';
import { getTranslations } from 'next-intl/server';

import { QuickLogin } from '@/components/auth/QuickLogin';
import { Coach, CoachTab } from '@/components/calculator/Coach';
import { Link } from '@/i18n/navigation';
import { resolveCurrency } from '@/lib/resolve-currency';

import { BackButton } from './BackButton';
import { CurrencySync } from './CurrencySelect';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MobileMenu } from './MobileMenu';
import { NavLinks } from './NavLinks';
import { AccountMenu, AccountTab } from './nav/AccountMenu';
import { DashboardTabs, TabBar } from './nav/DashboardNav';

export async function Header() {
  const hasSession = !!getSessionCookie(new Headers(await headers()));
  const t = await getTranslations();
  const currency = await resolveCurrency();

  const getStartedClasses =
    'inline-flex h-9 items-center justify-center whitespace-nowrap rounded-full bg-secondary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-secondary-hover';

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/80 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-1">
            <BackButton label={t('nav.back')} />
            <Link
              href={hasSession ? '/calculator' : '/landing'}
              className="flex min-w-0 items-center gap-2 sm:gap-2.5"
            >
              <Image
                src="/beaver-savings.png"
                alt="Beaver Savings"
                width={42}
                height={42}
                draggable={false}
                className="h-9 w-9 shrink-0 sm:h-10.5 sm:w-10.5"
              />
              {/* Signed out, narrow phones need the room for the sign-up and menu buttons. */}
              <span
                className={`whitespace-nowrap text-base font-semibold leading-tight tracking-tight text-beaver-900 sm:text-lg ${
                  hasSession ? 'inline' : 'hidden min-[400px]:inline'
                }`}
              >
                Beaver Savings
              </span>
            </Link>
          </div>

          {hasSession ? (
            <div className="flex shrink-0 items-center gap-4">
              <Suspense fallback={null}>
                <DashboardTabs />
              </Suspense>
              <AccountMenu currency={currency} />
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
              <nav className="hidden items-center gap-3 md:flex">
                <NavLinks />
                <QuickLogin />
              </nav>

              <Link href="/signup" className={`hidden sm:inline-flex ${getStartedClasses}`}>
                {t('nav.getStarted')}
              </Link>

              <LanguageSwitcher />

              <MobileMenu openLabel={t('nav.openMenu')} closeLabel={t('nav.closeMenu')}>
                <nav className="flex flex-row flex-wrap items-center gap-x-4 gap-y-3">
                  <NavLinks />
                  <QuickLogin />
                </nav>
              </MobileMenu>
            </div>
          )}
        </div>
      </header>

      {hasSession && (
        <>
          <Suspense fallback={null}>
            <TabBar coach={<CoachTab />} account={<AccountTab currency={currency} />} />
          </Suspense>
          <Coach />
          <CurrencySync initial={currency} />
        </>
      )}
    </>
  );
}

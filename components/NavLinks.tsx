'use client';

import { useTranslations } from 'next-intl';

import { usePathname } from '@/i18n/navigation';
import { Link } from '@/i18n/navigation';

const BACK_PAGES = ['/privacy-policy', '/terms-and-conditions', '/signup', '/login'];

export function NavLinks() {
  const pathname = usePathname();
  const t = useTranslations('nav');
  const showBack = BACK_PAGES.includes(pathname);

  if (showBack) {
    return (
      <Link
        href="/landing"
        className="text-sm font-medium text-stone-500 transition-colors hover:text-stone-900"
      >
        {t('backToHome')}
      </Link>
    );
  }

  return (
    <>
      <Link
        href="/landing#features"
        className="text-sm font-medium text-stone-500 transition-colors hover:text-stone-900"
      >
        {t('features')}
      </Link>
      <Link
        href="/landing#how-it-works"
        className="text-sm font-medium text-stone-500 transition-colors hover:text-stone-900"
      >
        {t('howItWorks')}
      </Link>
    </>
  );
}

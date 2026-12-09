'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import { authClient } from '@/lib/auth-client';
import { CURRENCIES, type Currency, isCurrency } from '@/shared/currency';

const COOKIE = 'NEXT_CURRENCY';

function writeCurrencyCookie(currency: Currency) {
  document.cookie = `${COOKIE}=${currency}; path=/; max-age=31536000; samesite=lax`;
}

function useSavedCurrency(): Currency | null {
  const { data: session } = authClient.useSession();
  const saved = session?.user.preferredCurrency;
  return saved && isCurrency(saved) ? saved : null;
}

/**
 * Brings the currency cookie in line with the account's saved currency, e.g. on a new device.
 * Rendered on every signed-in page because the currency select sits in a closed menu.
 */
export function CurrencySync({ initial }: { initial: Currency }) {
  const router = useRouter();
  const savedCurrency = useSavedCurrency();
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (savedCurrency && savedCurrency !== initial) {
      writeCurrencyCookie(savedCurrency);
      startTransition(() => router.refresh());
    }
  }, [savedCurrency, initial, router]);

  return null;
}

export function CurrencySelect({ initial, className }: { initial: Currency; className?: string }) {
  const t = useTranslations('currencySwitcher');
  const locale = useLocale();
  const router = useRouter();
  const savedCurrency = useSavedCurrency();

  const [override, setOverride] = useState<Currency | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const currency = override ?? savedCurrency ?? initial;

  async function select(next: Currency) {
    if (next === currency) return;

    const previous = currency;
    setError(null);
    setOverride(next);
    writeCurrencyCookie(next);

    const { error } = await authClient.updateUser({ preferredCurrency: next });
    if (error) {
      setOverride(previous);
      writeCurrencyCookie(previous);
      setError(t('saveFailed'));
      return;
    }

    startTransition(() => router.refresh());
  }

  const names = new Intl.DisplayNames([locale], { type: 'currency' });

  return (
    <>
      <select
        aria-label={t('label')}
        value={currency}
        disabled={isPending}
        onChange={(event) => {
          const next = event.target.value;
          if (isCurrency(next)) void select(next);
        }}
        className={className}
      >
        {CURRENCIES.map((code) => (
          <option key={code} value={code}>
            {code} · {names.of(code)}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}

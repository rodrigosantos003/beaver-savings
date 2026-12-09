'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { useTranslations } from 'next-intl';

import { authClient } from '@/lib/auth-client';

import { CredentialsForm } from './CredentialsForm';

export function QuickLogin() {
  const t = useTranslations('nav');
  const { data: session } = authClient.useSession();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) {
      return;
    }

    function onPointerDown(event: PointerEvent) {
      if (!panelRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  // Signed-in users get the account menu instead.
  if (session || pathname === '/login' || pathname === '/signup') {
    return null;
  }

  return (
    <div className="md:relative" ref={panelRef}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        className="text-sm font-medium text-stone-500 transition-colors hover:text-stone-900"
        onClick={() => setOpen((current) => !current)}
      >
        {t('login')}
      </button>
      {open ? (
        <div className="absolute inset-x-0 top-full z-20 border-b border-stone-200 bg-white p-4 shadow-lg md:inset-x-auto md:right-0 md:mt-2 md:w-72 md:rounded-2xl md:border">
          <CredentialsForm mode="login" compact />
        </div>
      ) : null}
    </div>
  );
}

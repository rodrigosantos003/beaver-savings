'use client';

import { type ReactNode, useState } from 'react';

import { useTranslations } from 'next-intl';

import { exportAccountData } from '@/lib/api/account';
import { authClient } from '@/lib/auth-client';
import { logger } from '@/lib/logger';
import { downloadFile, shareFile } from '@/lib/share-file';

export function DownloadDataLink({ className, icon }: { className?: string; icon?: ReactNode }) {
  const t = useTranslations('dataExport');
  const { data: session, isPending } = authClient.useSession();
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle');

  if (isPending || !session) {
    return null;
  }

  async function download() {
    setStatus('loading');
    try {
      const data = await exportAccountData();
      const file = new File(
        [JSON.stringify(data, null, 2)],
        `beaver-savings-data-${new Date().toISOString().slice(0, 10)}.json`,
        { type: 'application/json' },
      );

      if (!(await shareFile(file))) downloadFile(file);
      setStatus('idle');
    } catch (error) {
      logger.error(
        'download.data.failed',
        { 'user.id': session?.user.id, 'session.id': session?.session.id },
        error,
      );
      setStatus('failed');
    }
  }

  return (
    <button
      type="button"
      onClick={download}
      disabled={status === 'loading'}
      className={`disabled:cursor-wait disabled:opacity-60 ${className ?? ''}`}
    >
      {icon}
      {status === 'loading' ? t('downloading') : status === 'failed' ? t('failed') : t('link')}
    </button>
  );
}

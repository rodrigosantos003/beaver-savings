'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { useFormatter, useTranslations } from 'next-intl';

import { type HealthLevel, type HealthResult, getHealth } from '@/lib/api/health';

const REFRESH_INTERVAL_MS = 300_000;

const ctaClass =
  'inline-flex items-center justify-center rounded-full bg-secondary font-semibold text-white transition-colors hover:bg-secondary-hover disabled:cursor-not-allowed disabled:opacity-60';

const levelStyles: Record<HealthLevel, { dot: string; text: string; badge: string }> = {
  ok: {
    dot: 'bg-emerald-500',
    text: 'text-emerald-700',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  degraded: {
    dot: 'bg-amber-500',
    text: 'text-amber-700',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  down: {
    dot: 'bg-rose-500',
    text: 'text-rose-700',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
};

export function HealthPanel() {
  const t = useTranslations('health');
  const format = useFormatter();

  const [result, setResult] = useState<HealthResult | null>(null);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [checking, setChecking] = useState(true);
  const inFlight = useRef(false);

  const check = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setChecking(true);
    try {
      setResult(await getHealth());
      setCheckedAt(new Date());
    } finally {
      inFlight.current = false;
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void check();
    const id = setInterval(() => {
      if (!document.hidden) void check();
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, [check]);

  const level = result?.status;
  const headline = level ? t(`status.${level}`) : t('status.checking');

  const SLOW_MS = 300;
  const VERY_SLOW_MS = 1000;

  function latencyLevel(ms: number): HealthLevel {
    if (ms > VERY_SLOW_MS) return 'down';
    if (ms > SLOW_MS) return 'degraded';
    return 'ok';
  }

  return (
    <div className="mx-auto mt-10 w-full max-w-xl text-left">
      <div
        className="rounded-3xl border border-stone-200 bg-white/90 p-6 shadow-sm backdrop-blur"
        aria-busy={checking}
      >
        {/* Estado geral */}
        <div className="flex items-center gap-3" role="status" aria-live="polite">
          <span className="relative flex h-3 w-3" aria-hidden>
            {level && (
              <span
                className={`absolute inline-flex h-full w-full rounded-full opacity-60 motion-safe:animate-ping ${levelStyles[level].dot}`}
              />
            )}
            <span
              className={`relative inline-flex h-3 w-3 rounded-full ${level ? levelStyles[level].dot : 'bg-stone-300'}`}
            />
          </span>
          <p
            className={`text-lg font-semibold ${level ? levelStyles[level].text : 'text-stone-500'}`}
          >
            {headline}
          </p>
        </div>

        {/* Componentes */}
        <ul className="mt-6 divide-y divide-stone-100 border-t border-stone-100">
          {!result && <ComponentRow name={t('components.api')} label={(l) => t(`level.${l}`)} />}
          {result?.checks.map((c) => (
            <ComponentRow
              key={c.name}
              name={t.has(`components.${c.name}`) ? t(`components.${c.name}`) : c.name}
              level={c.status}
              detail={c.latencyMs ? t('latency', { ms: c.latencyMs }) : undefined}
              label={(l) => t(`level.${l}`)}
            />
          ))}
          {result?.latencyMs !== undefined && (
            <li className="flex items-center justify-between gap-4 py-3">
              <p className="font-medium text-stone-800">{t('responseTime')}</p>
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold tabular-nums ring-1 ring-inset ${levelStyles[latencyLevel(result.latencyMs)].badge}`}
              >
                {t('latency', { ms: result.latencyMs })}
              </span>
            </li>
          )}
        </ul>

        {/* Rodapé */}
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-stone-500">
            {checkedAt && (
              <p>
                {t('lastChecked', {
                  time: format.dateTime(checkedAt, {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  }),
                })}
              </p>
            )}
            <p>{t('autoRefresh', { minutes: REFRESH_INTERVAL_MS / 60_000 })}</p>
            {result?.version && <p>{t('version', { version: result.version })}</p>}
          </div>
          <button
            type="button"
            onClick={() => void check()}
            disabled={checking}
            className={`${ctaClass} h-11 px-6 text-sm`}
          >
            {checking ? t('checking') : t('refresh')}
          </button>
        </div>
      </div>
    </div>
  );
}

function ComponentRow({
  name,
  level,
  detail,
  label,
}: {
  name: string;
  level?: HealthLevel;
  detail?: string;
  label: (level: HealthLevel) => string;
}) {
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <div>
        <p className="font-medium text-stone-800">{name}</p>
        {detail && <p className="text-sm text-stone-500">{detail}</p>}
      </div>
      {level ? (
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${levelStyles[level].badge}`}
        >
          {label(level)}
        </span>
      ) : (
        <span className="h-6 w-20 animate-pulse rounded-full bg-stone-100" aria-hidden />
      )}
    </li>
  );
}

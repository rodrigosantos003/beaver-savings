import { Metadata } from 'next';
import Image from 'next/image';

import { getTranslations } from 'next-intl/server';

import { HealthPanel } from '@/components/HealthPanel';
import { RiverWaveBackground } from '@/components/RiverWaveBackground';
import { Link } from '@/i18n/navigation';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('health');

  return {
    title: t('title'),
    robots: { index: false, follow: false },
  };
}

export default async function HealthPage() {
  const t = await getTranslations('health');

  return (
    <div className="flex min-h-full flex-col bg-white text-stone-900">
      <main className="flex-1">
        <section className="relative flex min-h-[calc(100svh-4rem)] items-center overflow-hidden px-6 py-20">
          <RiverWaveBackground />
          <div className="relative z-10 mx-auto w-full max-w-3xl text-center">
            <Image
              src="/beaver-savings.png"
              alt=""
              width={72}
              height={72}
              className="mx-auto"
              aria-hidden
            />
            <h1 className="mt-6 text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
              {t('title')}
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-stone-600">
              {t('description')}
            </p>

            <HealthPanel />

            <div className="mt-8">
              <Link
                href="/"
                className="text-sm font-semibold text-stone-600 underline-offset-4 transition-colors hover:text-stone-900 hover:underline"
              >
                {t('backHome')}
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

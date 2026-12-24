import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';

import { PageHead, Views } from '@/components/Dashboard/kit';
import { Reach } from '@/components/Dashboard/Reach';
import { fetchChatBadgeReads } from '@/actions/dashboard';

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ view?: string }>;
}

const SPANS = ['30', '7', '90'];

export const generateMetadata = async ({ params }: PageProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/reach', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.nav.reach')} · Dashboard`
  };
};

export default async function ReachPage({ params, searchParams }: PageProps) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const asked = (await searchParams).view ?? '30';
  const view = SPANS.includes(asked) ? asked : '30';
  const result = await fetchChatBadgeReads(Number(view));

  return (
    <>
      <PageHead title={t('dash.nav.reach')} />
      <Views
        href="/dashboard/reach"
        current={view}
        options={SPANS.map((key) => ({ key, label: t('dash.lastDays', { count: Number(key) }) }))}
      />
      {result.ok ? (
        <Reach reads={result.data} locale={locale} />
      ) : (
        <section className="enter pb-6">
          <div className="panel">
            <p className="text-read text-primary-300">{t('dash.reach.unreadable')}</p>
          </div>
        </section>
      )}
    </>
  );
}

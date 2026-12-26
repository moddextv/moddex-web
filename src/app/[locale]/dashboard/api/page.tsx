import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';

import { fetchApiUsage } from '@/actions/dashboard';
import { ApiUsage } from '@/components/Dashboard/ApiUsage';
import { SPANS, usageHref, type Span } from '@/components/Dashboard/usageLinks';
import { LocaleLink } from '@/components/UI/LocaleLink';
import clsx from 'clsx';

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<'view' | 'client' | 'endpoint', string | string[] | undefined>>;
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export const generateMetadata = async ({ params }: PageProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/api', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.nav.api')} · Dashboard`
  };
};

export default async function ApiPage({ params, searchParams }: PageProps) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const asked = await searchParams;
  const client = one(asked.client);
  const endpoint = client ? undefined : one(asked.endpoint);
  const view = SPANS.find((span) => span === one(asked.view)) ?? '7';
  const result = await fetchApiUsage(Number(view), { client, endpoint });

  const spans = (
    <div className="flex flex-wrap gap-2">
      {SPANS.map((span: Span) => (
        <LocaleLink
          key={span}
          href={usageHref({ view: span, client, endpoint })}
          className={clsx('option usage-option', view === span && 'is-active')}
          aria-pressed={view === span}
        >
          {span === '1' ? t('dash.api.day') : t('dash.api.days', { count: span })}
        </LocaleLink>
      ))}
    </div>
  );

  return result.ok ? (
    <ApiUsage
      key={`${view}|${client ?? ''}|${endpoint ?? ''}`}
      usage={result.data}
      view={view}
      client={client}
      endpoint={endpoint}
      spans={spans}
    />
  ) : (
    <section className="enter pb-6">
      <h1 className="text-h1 pb-6">{t('dash.nav.api')}</h1>
      <div className="panel">
        <p className="text-read text-primary-300">{t('dash.api.unreadable')}</p>
      </div>
    </section>
  );
}

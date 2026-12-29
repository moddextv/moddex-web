import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';
import { PageHead, Pager, Stat, Stats, Views } from '@/components/Dashboard/kit';
import { CONNECTIONS_PAGE } from '@/utils/api/moddex/admin';

import { Connections } from '@/components/Dashboard/Connections';
import { fetchEventsubHealth, listConnections } from '@/actions/dashboard';

interface MetaProps {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ view?: string; page?: string }>;
}

export const generateMetadata = async ({ params }: MetaProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/channels', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.nav.channels')} · Dashboard`
  };
};

export default async function ChannelsPage({ params, searchParams }: MetaProps) {
  const query = await searchParams;
  const view = query?.view === 'withdrawn' ? 'withdrawn' : 'live';
  const asked = Number(query?.page ?? 1);
  const page = Number.isInteger(asked) && asked >= 1 ? asked : 1;
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const [connectionsResult, eventsubResult] = await Promise.all([
    listConnections(view, page),
    fetchEventsubHealth()
  ]);

  if (!connectionsResult.ok) {
    return (
      <section className="enter pb-6">
        <div className="panel">
          <p className="text-read text-primary-300">{t('dash.connectionsUnreadable')}</p>
        </div>
      </section>
    );
  }

  const { counts, total } = connectionsResult.data;
  const eventsub = eventsubResult.ok ? eventsubResult.data : null;
  const last = Math.max(1, Math.ceil(total / CONNECTIONS_PAGE));
  const pageHref = (n: number) => {
    const params = new URLSearchParams();
    if (view === 'withdrawn') params.set('view', view);
    if (n > 1) params.set('page', String(n));
    const qs = params.toString();
    return qs ? '/dashboard/channels?' + qs : '/dashboard/channels';
  };
  const healthy = eventsub?.status === 'ok' && (eventsub.enabledShards ?? 0) > 0;

  return (
    <>
      <PageHead title={t('dash.nav.channels')} />
      <Stats>
        <Stat label={t('dash.conn.liveCount')} value={t.number(counts.live)} tone="good" />
        <Stat label={t('dash.conn.withdrawnCount')} value={t.number(counts.withdrawn)} />
        <Stat label={t('dash.conn.sharedCount')} value={t.number(counts.shared)} />
        <Stat
          label={t('dash.conn.eventsub')}
          value={
            eventsub
              ? `${eventsub.enabledShards ?? 0}/${eventsub.totalShards ?? 0}`
              : t('dash.conn.unknown')
          }
          note={eventsub ? eventsub.eventsub : undefined}
          tone={healthy ? 'good' : 'bad'}
          href="/dashboard/jobs"
        />
      </Stats>
      <Views
        href="/dashboard/channels"
        current={view}
        options={[
          { key: 'live', label: t('dash.conn.viewLive'), count: counts.live },
          {
            key: 'withdrawn',
            label: t('dash.conn.viewWithdrawn'),
            count: counts.withdrawn
          }
        ]}
      />
      <section className="enter pb-6">
        <Connections
          connections={connectionsResult.data}
          view={view}
          eventsub={eventsub}
          locale={locale}
        />
        <Pager
          href={pageHref}
          page={page}
          last={last}
          labels={{
            nav: t('misc.pagination'),
            previous: t('common.previous'),
            next: t('common.next')
          }}
        />
      </section>
    </>
  );
}

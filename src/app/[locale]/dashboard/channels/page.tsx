import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';
import { PageHead, Stat, Stats, Views } from '@/components/Dashboard/kit';

import { Connections } from '@/components/Dashboard/Connections';
import { fetchEventsubHealth, listConnections } from '@/actions/dashboard';

interface MetaProps {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ view?: string }>;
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
  const view = (await searchParams)?.view === 'withdrawn' ? 'withdrawn' : 'live';
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const [connectionsResult, eventsubResult] = await Promise.all([
    listConnections(),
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

  const { items } = connectionsResult.data;
  const eventsub = eventsubResult.ok ? eventsubResult.data : null;
  const live = items.filter((connection) => !connection.revokedAt);
  const shared = live.filter((connection) => connection.moderatedSyncedAt).length;
  const healthy = eventsub?.status === 'ok' && (eventsub.enabledShards ?? 0) > 0;

  return (
    <>
      <PageHead title={t('dash.nav.channels')} />
      <Stats>
        <Stat label={t('dash.conn.liveCount')} value={t.number(live.length)} tone="good" />
        <Stat label={t('dash.conn.withdrawnCount')} value={t.number(items.length - live.length)} />
        <Stat
          label={t('dash.conn.sharedCount')}
          value={t.number(shared)}
        />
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
          { key: 'live', label: t('dash.conn.viewLive'), count: live.length },
          {
            key: 'withdrawn',
            label: t('dash.conn.viewWithdrawn'),
            count: items.length - live.length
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
      </section>
    </>
  );
}

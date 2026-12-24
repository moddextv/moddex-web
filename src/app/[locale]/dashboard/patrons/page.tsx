import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';

import {
  Card,
  Empty,
  PageHead,
  Person,
  Pill,
  Stat,
  Stats,
  Views,
  type Tone
} from '@/components/Dashboard/kit';
import { PatronTime } from '@/components/Dashboard/PatronTime';
import { fetchOverview, listPatrons } from '@/actions/dashboard';
import { listPatronGrants } from '@/actions/codes';
import type { PatronEntry, PatronStatus } from '@/utils/api/moddex/admin';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ view?: string }>;
}

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/patrons', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.nav.patrons')} · Dashboard`
  };
};

const SOURCE_TONE: Record<PatronEntry['source'], Tone> = {
  subscription: 'good',
  gift: 'warn',
  grant: 'quiet',
  other: 'quiet'
};

const WEEK = 7 * 86_400_000;

export default async function PatronsPage({ params, searchParams }: Props) {
  const t = getTranslator(asLocale((await params).locale));
  const asked = (await searchParams).view;
  const view: PatronStatus = asked === 'expired' || asked === 'all' ? asked : 'active';

  const [patrons, overview, grants] = await Promise.all([
    listPatrons(view),
    fetchOverview(),
    listPatronGrants()
  ]);
  const counts = overview.ok ? overview.data.patrons : null;
  const now = Date.now();

  return (
    <>
      <PageHead title={t('dash.nav.patrons')} />

      {counts && (
        <Stats>
          <Stat label={t('dash.patrons.active')} value={t.number(counts.active)} />
          <Stat
            label={t('dash.patrons.paying')}
            value={t.number(counts.paying)}
            tone="good"
          />
          <Stat
            label={t('dash.patrons.expiring')}
            value={t.number(counts.expiring)}
            tone={counts.expiring ? 'warn' : undefined}
          />
          <Stat
            label={t('dash.patrons.lapsed')}
            value={t.number(counts.lapsed)}
          />
        </Stats>
      )}

      <Views
        href="/dashboard/patrons"
        current={view}
        options={[
          { key: 'active', label: t('dash.patrons.viewActive') },
          { key: 'expired', label: t('dash.patrons.viewExpired') },
          { key: 'all', label: t('dash.patrons.viewAll') }
        ]}
      />

      <Card className="mb-6">
        {!patrons.ok ? (
          <p className="text-ui text-primary-400">{t('dash.patrons.unreadable')}</p>
        ) : patrons.data.items.length === 0 ? (
          <Empty>{t('dash.patrons.none')}</Empty>
        ) : (
          <ul className="dash-list">
            {patrons.data.items.map((patron) => {
              const until = Date.parse(patron.until);
              const active = until > now;
              const soon = active && until - now < WEEK;

              return (
                <li key={patron.id} className="flex flex-wrap items-center justify-between gap-3">
                  <Person person={patron} />
                  <span className="flex flex-wrap items-center gap-3 sm:gap-5 text-ui">
                    <Pill tone={SOURCE_TONE[patron.source]}>
                      {t(`dash.patrons.source.${patron.source}`)}
                    </Pill>
                    <span className="text-micro text-primary-400 hidden md:inline">
                      {patron.paidCents > 0
                        ? t('dash.patrons.paid', { amount: t.money(patron.paidCents, 'USD') })
                        : patron.giftedMonths > 0
                          ? t('dash.patrons.giftedMonths', { count: patron.giftedMonths })
                          : patron.grantedDays > 0
                            ? t('dash.codes.daysCount', { count: patron.grantedDays })
                            : ''}
                    </span>
                    <span
                      className={
                        soon
                          ? 'text-founder tabular'
                          : active
                            ? 'tabular'
                            : 'text-primary-400 tabular'
                      }
                    >
                      {active
                        ? t('dash.patrons.until', { date: t.date(patron.until) })
                        : t('dash.patrons.ended', { date: t.date(patron.until) })}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card title={t('dash.patron.heading')}>
        <PatronTime grants={grants.ok ? grants.data.items : []} />
      </Card>
    </>
  );
}

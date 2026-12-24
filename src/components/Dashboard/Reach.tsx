import { Locale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { FC } from 'react';

import { Card, Empty, Pill, Stat, Stats } from '@/components/Dashboard/kit';
import { buildPath, H, W } from '@/utils/sparkline';
import { clientNamed } from '@/misc/chatClients';
import type { ChatBadgeReads } from '@/utils/api/moddex/admin';

const Spark: FC<{ values: number[] }> = ({ values }) =>
  buildPath(values) ? (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
      className="w-full h-7 overflow-visible"
      preserveAspectRatio="none"
    >
      <path
        d={buildPath(values)}
        fill="none"
        stroke="var(--mod)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  ) : null;

export const Reach: FC<{ reads: ChatBadgeReads; locale: Locale }> = ({ reads, locale }) => {
  const t = getTranslator(locale);
  const today = reads.daily.at(-1);
  const todayKey = today?.day ?? '';
  const total = reads.daily.reduce((sum, day) => sum + day.hits, 0);
  const activeToday = reads.clients.filter((client) => client.lastDay === todayKey).length;

  return (
    <>
      <Stats>
        <Stat label={t('dash.reach.hitsToday')} value={t.number(today?.hits ?? 0)} />
        <Stat label={t('dash.reach.clientsToday')} value={t.number(activeToday)} />
        <Stat label={t('dash.reach.addressesToday')} value={t.number(today?.addresses ?? 0)} />
        <Stat
          label={t('dash.reach.hitsTotal')}
          value={t.number(total)}
          note={t('dash.lastDays', { count: reads.days })}
        />
      </Stats>

      <section className="enter pb-6 pt-6">
        <Card title={t('dash.reach.perDay')}>
          <Spark values={reads.daily.map((day) => day.hits)} />
        </Card>
      </section>

      <section className="enter pb-6">
        <div className="panel-flush">
          {reads.clients.length === 0 ? (
            <Empty>{t('dash.reach.empty')}</Empty>
          ) : (
            <div className="rows">
              <div className="row-head cols-reach">
                <span>{t('dash.reach.client')}</span>
                <span className="text-right">{t('dash.reach.hits')}</span>
                <span className="text-right">{t('dash.reach.peak')}</span>
                <span />
                <span className="text-right">{t('dash.reach.lastSeen')}</span>
              </div>
              {reads.clients.map((entry) => {
                const known = clientNamed(entry.client);

                return (
                  <div key={entry.client} className="row cols-reach">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="text-base font-bold truncate">
                        {known?.name ?? entry.client}
                      </span>
                      {known && <Pill tone="good">{entry.client}</Pill>}
                    </span>
                    <span className="text-ui tabular text-right">{t.number(entry.hits)}</span>
                    <span className="text-ui tabular text-right text-primary-300">
                      {t.number(entry.peakAddresses)}
                    </span>
                    <span className="flex items-center">
                      <Spark values={entry.series} />
                    </span>
                    <span className="text-ui tabular text-right text-primary-400">
                      {entry.lastDay === todayKey
                        ? t('dash.reach.today')
                        : t.date(`${entry.lastDay}T12:00:00Z`)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
};

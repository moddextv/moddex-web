import { FC } from 'react';

import { Locale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { Card, Empty, Person, Stat, Stats } from '@/components/Dashboard/kit';
import type { ArtistSightings } from '@/utils/api/moddex/admin';

const DAYS = 30;
const DAY_MS = 86_400_000;

const lastDays = (days: ArtistSightings['days']) => {
  const found = new Map(days.map((one) => [one.day, one.pairs]));
  const now = Date.now();

  return Array.from({ length: DAYS }, (_, index) => {
    const day = new Date(now - (DAYS - 1 - index) * DAY_MS).toISOString().slice(0, 10);
    return { day, pairs: found.get(day) ?? 0 };
  });
};

export const Artists: FC<{ sightings: ArtistSightings; locale: Locale }> = ({
  sightings,
  locale
}) => {
  const t = getTranslator(locale);
  const days = lastDays(sightings.days);
  const top = Math.max(1, ...days.map((one) => one.pairs));

  return (
    <>
      <Stats>
        <Stat
          label={t('dash.artists.pairs')}
          value={t.number(sightings.pairs)}
          note={
            sightings.since
              ? t('dash.artists.since', { date: t.dayMonth(sightings.since) })
              : undefined
          }
        />
        <Stat label={t('dash.artists.artists')} value={t.number(sightings.artists)} />
        <Stat label={t('dash.artists.channels')} value={t.number(sightings.channels)} />
        <Stat label={t('dash.artists.today')} value={t.number(days.at(-1)?.pairs ?? 0)} />
      </Stats>

      {sightings.pairs === 0 ? (
        <Card>
          <Empty>{t('dash.artists.none')}</Empty>
        </Card>
      ) : (
        <div className="grid gap-6 pb-6">
          <Card title={t('dash.artists.perDay')}>
            <div
              className="dash-bars dash-bars-sm"
              role="img"
              aria-label={t('dash.artists.perDay')}
            >
              {days.map((one) => (
                <div
                  key={one.day}
                  className="dash-bar"
                  title={`${t.dayMonth(one.day)}: ${t.number(one.pairs)}`}
                >
                  {one.pairs > 0 && (
                    <span
                      className="dash-bar-stack"
                      style={{ height: `${(one.pairs / top) * 100}%`, background: 'var(--artist)' }}
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-between pt-2 text-micro text-primary-400">
              <span>{t.dayMonth(days[0]?.day)}</span>
              <span>{t.dayMonth(days.at(-1)?.day)}</span>
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2 items-start">
            <Card title={t('dash.artists.top')}>
              <ul className="dash-list">
                {sightings.topChannels.map((row) => (
                  <li key={row.channel.id} className="flex items-center justify-between gap-3">
                    <Person person={row.channel} />
                    <span className="text-ui tabular">{t.number(row.artists)}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card title={t('dash.artists.recent')}>
              <ul className="dash-list">
                {sightings.recent.map((row) => (
                  <li
                    key={`${row.channel.id}:${row.artist.id}`}
                    className="flex items-center justify-between gap-3"
                  >
                    <Person person={row.artist} />
                    <span className="flex flex-col items-end min-w-0 text-right">
                      <span className="text-ui truncate max-w-full">
                        {row.channel.displayName ?? row.channel.login ?? row.channel.id}
                      </span>
                      <span className="text-micro text-primary-400">
                        {t.dayMonth(row.firstSeen)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}
    </>
  );
};

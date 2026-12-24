import { Locale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { FC } from 'react';

import { Card, Empty, Person, Pill } from '@/components/Dashboard/kit';
import type { EventsubHealth } from '@/utils/api/moddex/public';
import type { ChannelConnections } from '@/utils/api/moddex/admin';

export const Connections: FC<{
  connections: ChannelConnections;
  view: 'live' | 'withdrawn';
  eventsub?: EventsubHealth | null;
  locale: Locale;
}> = ({ connections, view, eventsub = null, locale }) => {
  const t = getTranslator(locale);
  const subscribed = (eventsub?.enabledShards ?? 0) > 0;
  const items = connections.items.filter((connection) =>
    view === 'live' ? !connection.revokedAt : connection.revokedAt
  );
  const capped = connections.total > connections.items.length;

  return (
    <Card
      blurb={
        capped
          ? t('dash.conn.capped', { shown: connections.items.length, total: connections.total })
          : undefined
      }
    >
      {items.length === 0 ? (
        <Empty>
          {view === 'live' ? t('dash.conn.nobodyConnected') : t('dash.conn.nobodyWithdrew')}
        </Empty>
      ) : (
        <ul className="dash-list">
          {items.map((connection) => (
            <li key={connection.id} className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="flex items-center gap-2 min-w-0 flex-1">
                <Person
                  person={{
                    id: connection.id,
                    login: connection.login,
                    displayName: connection.name,
                    avatar: connection.avatar
                  }}
                />
                {connection.ignored && <Pill tone="warn">{t('dash.conn.optedOut')}</Pill>}
              </span>

              <span className="flex flex-col text-right">
                <span className="text-micro text-primary-400">{t('dash.connected')}</span>
                <span className="text-ui" title={t.dateLong(connection.connectedAt)}>
                  {connection.revokedAt
                    ? t('dash.conn.until', { date: t.date(connection.revokedAt) })
                    : t.ago(connection.connectedAt)}
                </span>
              </span>

              <span className="flex flex-col text-right w-28">
                <span className="text-micro text-primary-400">{t('dash.modList')}</span>
                <span
                  className="text-ui"
                  title={
                    connection.moderatedSyncedAt
                      ? t.dateLong(connection.moderatedSyncedAt)
                      : t('dash.conn.neverHandedOver')
                  }
                >
                  {connection.moderatedSyncedAt
                    ? t.ago(connection.moderatedSyncedAt)
                    : t('dash.conn.never')}
                </span>
              </span>

              {!connection.revokedAt && (
                <span className="w-24 text-right">
                  <Pill tone={subscribed ? 'good' : 'bad'}>
                    {subscribed ? t('dash.conn.liveRoles') : t('dash.conn.none')}
                  </Pill>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};

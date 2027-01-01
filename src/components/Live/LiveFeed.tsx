'use client';

import { FC, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';

import { Avatar } from '@/components/UI/Avatar';
import { useI18n } from '@/i18n/context';
import {
  LIVE_ROLES,
  LiveEvent,
  LiveFilter,
  LivePage,
  LiveRole,
  LIVE_DISPATCH,
  liveQuery,
  matches
} from '@/utils/api/moddex/live';

const POLL_MS = 15_000;
// with the socket up the poll is only a net for a dropped push
const SAFETY_POLL_MS = 60_000;
const RETRY_MS = [2_000, 5_000, 15_000, 30_000];
const KEEP = 400;
const LATE_MS = 5 * 60_000;

const TONE: Record<LiveRole, string> = {
  mod: 'text-mod',
  vip: 'text-vip',
  founder: 'text-founder',
  artist: 'text-artist'
};

const CORNER: Record<LiveRole, string> = {
  mod: 'corner-tl',
  vip: 'corner-br',
  founder: 'corner-bl',
  artist: 'corner-tr'
};

type Group = { key: string; events: LiveEvent[] };

// one read ends or grants several at once, those read as one line
const grouped = (items: LiveEvent[]): Group[] => {
  const out: Group[] = [];
  for (const event of items) {
    const last = out.at(-1);
    const head = last?.events[0];
    if (
      head &&
      head.channel.id === event.channel.id &&
      head.kind === event.kind &&
      head.role === event.role
    ) {
      last.events.push(event);
    } else {
      out.push({ key: String(event.id), events: [event] });
    }
  }
  return out;
};

export const LiveFeed: FC<{
  initial: LivePage;
  filter: LiveFilter;
  apiUrl: string;
  wsUrl?: string;
  compact?: boolean;
  fold?: number;
  showFollowers?: boolean;
}> = ({ initial, filter, apiUrl, wsUrl, compact = false, fold, showFollowers = true }) => {
  const { t, rich, path } = useI18n();
  const [items, setItems] = useState(initial.items);
  const [today, setToday] = useState(initial.today);
  const [older, setOlder] = useState({ hasMore: initial.hasMore, cursor: initial.cursor });
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkedAt, setCheckedAt] = useState(() => Date.now());
  const [, tick] = useState(0);
  const [connected, setConnected] = useState(false);
  const top = useRef(initial.items[0]?.id ?? 0);

  // newest first, anything already shown is dropped
  const accept = useCallback((events: LiveEvent[]) => {
    const newer = events.filter((event) => event.id > top.current);
    setCheckedAt(Date.now());
    if (!newer.length) return;

    top.current = newer[0]?.id ?? top.current;
    setFresh(new Set(newer.map((event) => event.id)));
    setItems((current) => [...newer, ...current].slice(0, KEEP));
  }, []);

  const poll = useCallback(async () => {
    try {
      const response = await fetch(`${apiUrl}/v1/live${liveQuery(filter)}`);
      if (!response.ok) return;
      const page = (await response.json()) as LivePage;
      if (page.today) setToday(page.today);
      accept(page.items);
    } catch {
      // a missed poll is caught up by the next one
    }
  }, [apiUrl, filter, accept]);

  useEffect(() => {
    if (paused || compact) return;
    const timer = setInterval(
      () => {
        if (document.visibilityState === 'visible') void poll();
      },
      connected ? SAFETY_POLL_MS : POLL_MS
    );
    return () => clearInterval(timer);
  }, [paused, compact, connected, poll]);

  useEffect(() => {
    if (paused || compact || !wsUrl || typeof WebSocket === 'undefined') return;

    let socket: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let stopped = false;
    let opened = false;

    const open = () => {
      socket = new WebSocket(wsUrl);
      socket.onmessage = (message) => {
        const { op, d } = JSON.parse(String(message.data)) as {
          op: string;
          d: { topic?: string; type?: string; items?: LiveEvent[] } | null;
        };
        if (op === 'HELLO') socket?.send(JSON.stringify({ op: 'SUBSCRIBE', d: { topic: 'live' } }));
        if (op === 'SUBSCRIBED' && d?.topic === 'live') {
          attempt = 0;
          setConnected(true);
          // nothing is replayed, so a reconnect reads what it missed over http
          if (opened) void poll();
          opened = true;
        }
        if (op === 'DISPATCH' && d?.type === LIVE_DISPATCH && d.items) {
          setToday((current) => {
            if (!current) return current;
            const next = {
              ...current,
              granted: { ...current.granted },
              removed: { ...current.removed }
            };
            for (const event of d.items ?? []) {
              if (!event.role) continue;
              const side = event.kind === 'granted' ? next.granted : next.removed;
              side[event.role] = (side[event.role] ?? 0) + 1;
            }
            return next;
          });
          accept(d.items.filter((event) => matches(filter, event)).sort((a, b) => b.id - a.id));
        }
      };
      socket.onclose = () => {
        setConnected(false);
        if (stopped) return;
        retry = setTimeout(open, RETRY_MS[Math.min(attempt++, RETRY_MS.length - 1)]);
      };
    };

    open();
    return () => {
      stopped = true;
      clearTimeout(retry);
      socket?.close();
      setConnected(false);
    };
  }, [paused, compact, wsUrl, filter, poll, accept]);

  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 5_000);
    return () => clearInterval(timer);
  }, []);

  const loadOlder = async () => {
    if (!older.cursor || loading) return;
    setLoading(true);
    try {
      const response = await fetch(
        `${apiUrl}/v1/live${liveQuery(filter, { before: older.cursor })}`
      );
      if (response.ok) {
        const page = (await response.json()) as LivePage;
        setItems((current) => [...current, ...page.items]);
        setOlder({ hasMore: page.hasMore, cursor: page.cursor });
      }
    } finally {
      setLoading(false);
    }
  };

  const who = (event: LiveEvent) => (
    <Link
      prefetch={false}
      href={path(`/user/${event.user.login}`)}
      className="font-bold text-primary-100 hover:underline"
    >
      {event.user.displayName}
    </Link>
  );

  const where = (event: LiveEvent) => (
    <Link
      prefetch={false}
      href={path(`/channel/${event.channel.login}`)}
      className="font-bold text-primary-100 hover:underline"
    >
      {event.channel.displayName}
    </Link>
  );

  // twitch's own date only when it differs from the moment we found it
  const granted = (event: LiveEvent) =>
    event.kind === 'granted' &&
    event.at &&
    event.noticedAt &&
    Date.parse(event.noticedAt) - Date.parse(event.at) > LATE_MS;

  const when = (event: LiveEvent) => (
    <span className="flex flex-col items-end gap-0.5 shrink-0 text-right">
      <span
        className="text-meta text-primary-300 tabular whitespace-nowrap"
        suppressHydrationWarning
      >
        {event.source === 'eventsub' && (
          <span
            className="inline-block w-1.5 h-1.5 rounded-full bg-mod mr-1.5 align-middle"
            title={t('live.eventsub')}
            aria-label={t('live.eventsub')}
          />
        )}
        {t.ago(event.noticedAt ?? event.at)}
      </span>
      {event.kind === 'removed' && event.seenAfter && (
        <span className="text-micro text-primary-500 whitespace-nowrap">
          {t('live.seenAfter', { date: t.dayMonth(event.seenAfter) })}
        </span>
      )}
      {granted(event) && (
        <span className="text-micro text-primary-500 whitespace-nowrap" suppressHydrationWarning>
          {t('live.grantedAt', { ago: t.ago(event.at) })}
        </span>
      )}
    </span>
  );

  const followers = (event: LiveEvent) =>
    event.channel.followers !== null && (
      <span className="text-micro text-primary-500 tabular">
        {t('live.followers', {
          count: event.channel.followers,
          n: t.number(event.channel.followers)
        })}
      </span>
    );

  const [unfolded, setUnfolded] = useState(false);
  const all = grouped(items);
  const folded = Boolean(fold && !unfolded && all.length > fold);
  const groups = folded ? all.slice(0, fold) : all;

  return (
    <div className="flex flex-col gap-6">
      {today && !compact && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {LIVE_ROLES.map((role) => (
            <div key={role} className="panel flex flex-col gap-1.5 py-4">
              <span className="flex items-center gap-2 text-ui text-primary-300">
                <span aria-hidden="true" className={clsx('corner', CORNER[role], TONE[role])} />
                {t(`roles.title.channel.${role}`)}
              </span>
              <span className="flex items-baseline gap-3 tabular">
                <span className="text-h2 font-bold text-mod">+{t.number(today.granted[role])}</span>
                <span className="text-lead text-vip">−{t.number(today.removed[role])}</span>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className={clsx('flex items-center gap-3 flex-wrap', compact && 'hidden')}>
        <span className="flex items-center gap-2 text-ui text-primary-200" suppressHydrationWarning>
          {paused ? (
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary-500" />
          ) : (
            <span className="key-pulse" aria-hidden="true" />
          )}
          {paused
            ? t('live.paused')
            : connected
              ? t('live.connected')
              : t('live.checked', { ago: t.ago(new Date(checkedAt).toISOString()) })}
        </span>
        <button type="button" className="chip ml-auto" onClick={() => setPaused(!paused)}>
          {paused ? t('live.resume') : t('live.pause')}
        </button>
      </div>

      {groups.length ? (
        <ol className="panel-flush flex flex-col">
          {groups.map(({ key, events }) => {
            const head = events[0]!;
            const isNew = events.some((event) => fresh.has(event.id));
            const role = t(`roles.short.${head.role}`);
            const roleTag = (chunk: string) => (
              <span className={clsx('font-bold', TONE[head.role])}>{chunk}</span>
            );

            return (
              <li
                key={key}
                className={clsx(
                  'live-row flex items-start gap-3.5 px-4 py-3 border-t border-[var(--line-soft)] first:border-t-0',
                  isNew && 'is-new'
                )}
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    'mt-3 w-1 h-5 rounded-full shrink-0',
                    head.kind === 'granted' ? 'bg-mod' : 'bg-vip'
                  )}
                />
                {events.length === 1 ? (
                  <Avatar
                    src={head.user.avatar}
                    name={head.user.displayName}
                    size={36}
                    className="w-9 h-9 shrink-0"
                  />
                ) : (
                  <Avatar
                    src={head.channel.avatar}
                    name={head.channel.displayName}
                    size={36}
                    className="w-9 h-9 shrink-0"
                  />
                )}

                <span className="flex flex-col gap-1 min-w-0 flex-1">
                  <span className="text-ui text-primary-300 leading-snug">
                    {events.length === 1
                      ? rich(
                          `live.${head.kind}`,
                          {
                            user: () => who(head),
                            role: roleTag,
                            channel: () => where(head)
                          },
                          { user: head.user.displayName, role, channel: head.channel.displayName }
                        )
                      : rich(
                          `live.group.${head.kind}`,
                          {
                            role: roleTag,
                            channel: () => where(head)
                          },
                          {
                            count: events.length,
                            role: t(`roles.title.channel.${head.role}`),
                            channel: head.channel.displayName
                          }
                        )}
                  </span>
                  {events.length > 1 && (
                    <span className="flex flex-wrap gap-x-3 gap-y-1.5">
                      {events.map((event) => (
                        <span key={event.id} className="flex items-center gap-1.5 text-ui">
                          <Avatar
                            src={event.user.avatar}
                            name={event.user.displayName}
                            size={20}
                            className="w-5 h-5"
                          />
                          {who(event)}
                        </span>
                      ))}
                    </span>
                  )}
                  {showFollowers && followers(head)}
                </span>

                {when(head)}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="panel text-ui text-primary-400">{t('live.empty')}</p>
      )}

      {folded && (
        <button
          type="button"
          className="btn btn-soft self-center"
          onClick={() => setUnfolded(true)}
        >
          {t('live.more')}
        </button>
      )}

      {older.hasMore && !folded && (
        <button
          type="button"
          className="btn btn-soft self-center"
          onClick={loadOlder}
          disabled={loading}
        >
          {t('live.older')}
        </button>
      )}
    </div>
  );
};

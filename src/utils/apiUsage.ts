import { CHAT_CLIENTS, clientNamed, UNLISTED } from '@/misc/chatClients';
import type { ApiUsage, UsageClient, UsageSeries } from '@/utils/api/moddex/admin';

export type UsageKind = 'app' | 'bot' | 'script';
export type MetricKey = 'hits' | 'reach' | 'refused' | 'time';

type Points = (number | null)[];
export interface Metric {
  value: number;
  change: number | null;
  now: Points;
  before: Points | null;
}

export interface UsageRow {
  key: string;
  name: string | null;
  keyId: number | null;
  sub: string | null;
  kind: UsageKind;
  hits: number;
  change: number | null;
  refused: number;
  series: number[];
  isNew: boolean;
  silentDays: number;
}

export interface EndpointRow {
  path: string;
  hits: number;
  change: number | null;
  notFound: number;
  limited: number;
  errors: number;
  ms: number | null;
}

export interface UsageView {
  slots: string[];
  before: string[] | null;
  metrics: Record<MetricKey, Metric>;
  clientsBefore: number | null;
  limited: number;
  errors: number;
  clients: UsageRow[];
  endpoints: EndpointRow[];
}

const DAY = 86_400_000;
const NEW_DAYS = 7;
const SILENT_DAYS = 2;
const KEY = /^key:(\d+)$/;
const SCRIPTS =
  /^(browser|unknown|other|localhost|curl|wget|node|undici|axios|got|deno|bun|python.*|aiohttp|go-http-client|okhttp|java|ruby|php|guzzlehttp|postmanruntime|insomnia|httpie)$/;
const BOTS = /bot|streamelements|streamlabs|moobot|botrix|wizebot/;

const sum = (values: number[]) => values.reduce((left, right) => left + right, 0);

// the running hour or day is left out on both sides, half a day is no comparison
export const changeOf = ({ now, before }: UsageSeries): number | null => {
  if (!before) return null;

  const then = sum(before.slice(0, -1));

  return then ? sum(now.slice(0, -1)) / then - 1 : null;
};

const plus = (left: UsageSeries, right: UsageSeries): UsageSeries => ({
  now: left.now.map((value, index) => value + (right.now[index] ?? 0)),
  before: left.before?.map((value, index) => value + (right.before?.[index] ?? 0)) ?? null
});

const ratio = (top: UsageSeries, bottom: UsageSeries): { now: Points; before: Points | null } => {
  const over = (up: number[], down: number[]) =>
    down.map((value, index) => (value ? (up[index] ?? 0) / value : null));

  return {
    now: over(top.now, bottom.now),
    before: top.before && bottom.before ? over(top.before, bottom.before) : null
  };
};

export const productOf = (client: string): string => clientNamed(client)?.key ?? client;

// a product answers to several names, and the api only knows the names
export const sourcesOf = (key: string): string[] =>
  [...CHAT_CLIENTS, ...UNLISTED].find((client) => client.key === key)?.reads ?? [key];

const kindOf = (client: string): UsageKind => {
  if (KEY.test(client)) return 'bot';
  if (clientNamed(client)) return 'app';
  if (SCRIPTS.test(client)) return 'script';
  return BOTS.test(client) && !client.includes('.') ? 'bot' : 'app';
};

const daysBetween = (from: string, to: number) =>
  Math.floor((to - Date.parse(`${from}T00:00:00Z`)) / DAY);

export const clientRows = (usage: ApiUsage, now = Date.now()): UsageRow[] => {
  const groups = new Map<string, UsageClient[]>();
  for (const entry of usage.clients) {
    const key = productOf(entry.client);
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }

  return [...groups]
    .map(([key, entries]) => {
      const [first, ...rest] = entries as [UsageClient, ...UsageClient[]];
      const hits = rest.reduce((total, entry) => plus(total, entry.hits), first.hits);
      const total = sum(hits.now);
      const known = clientNamed(first.client);
      const id = KEY.exec(first.client)?.[1];
      const kind = kindOf(first.client);
      const seen = entries.flatMap((entry) => entry.firstDay ?? []).sort()[0];
      const last = entries
        .flatMap((entry) => entry.lastDay ?? [])
        .sort()
        .at(-1);
      const name = known?.name ?? (id ? first.label : first.client);
      const sources = entries.map((entry) => entry.client).join(', ');
      const quiet = last ? daysBetween(last, now) : 0;

      return {
        key,
        name,
        keyId: id ? Number(id) : null,
        sub: id ? (first.owner ?? null) : sources === name ? null : sources,
        kind,
        hits: total,
        change: changeOf(hits),
        refused: total ? sum(entries.map((entry) => entry.limited + entry.errors)) / total : 0,
        // the running hour or day would end every curve in a drop
        series: hits.now.length > 2 ? hits.now.slice(0, -1) : hits.now,
        // on the day counting began everybody is new, so nobody is
        isNew:
          kind !== 'script' &&
          !!seen &&
          !!usage.countedSince &&
          seen > usage.countedSince &&
          daysBetween(seen, now) < NEW_DAYS,
        silentDays: kind !== 'script' && quiet >= SILENT_DAYS ? quiet : 0
      };
    })
    .filter((row) => row.hits > 0 || row.silentDays > 0)
    .sort((left, right) => right.hits - left.hits);
};

const activeClients = (usage: ApiUsage): { series: UsageSeries; now: number; before: number } => {
  const products = new Map<string, UsageSeries>();
  for (const entry of usage.clients) {
    const key = productOf(entry.client);
    const known = products.get(key);
    products.set(key, known ? plus(known, entry.hits) : entry.hits);
  }

  const all = [...products.values()];
  const count = (half: 'now' | 'before', index: number) =>
    all.filter((series) => (series[half]?.[index] ?? 0) > 0).length;

  return {
    series: {
      now: usage.slots.map((_, index) => count('now', index)),
      before: usage.before?.map((_, index) => count('before', index)) ?? null
    },
    now: all.filter((series) => sum(series.now) > 0).length,
    before: all.filter((series) => sum(series.before ?? []) > 0).length
  };
};

export const usageView = (usage: ApiUsage, now = Date.now()): UsageView => {
  const { total } = usage;
  const refused = plus(total.limited, total.errors);
  const active = activeClients(usage);
  const hits = sum(total.hits.now);
  const timed = sum(total.timed.now);
  const time = ratio(total.micros, total.timed);
  const inMs = (points: Points) => points.map((value) => (value === null ? null : value / 1000));

  const settled = (series: UsageSeries, half: 'now' | 'before') =>
    sum((series[half] ?? []).slice(0, -1));
  const speed = (half: 'now' | 'before') => {
    const count = settled(total.timed, half);
    return count ? settled(total.micros, half) / count : null;
  };
  const [fast, was] = [speed('now'), speed('before')];

  return {
    slots: usage.slots,
    before: usage.before,
    limited: sum(total.limited.now),
    errors: sum(total.errors.now),
    clientsBefore: usage.before ? active.before : null,
    metrics: {
      hits: { value: hits, change: changeOf(total.hits), ...total.hits },
      reach: usage.addresses
        ? { value: Math.max(0, ...usage.addresses.now), change: null, ...usage.addresses }
        : { value: active.now, change: null, ...active.series },
      refused: {
        value: hits ? sum(refused.now) / hits : 0,
        change: null,
        ...ratio(refused, total.hits)
      },
      time: {
        value: timed ? sum(total.micros.now) / timed / 1000 : 0,
        change: fast && was ? fast / was - 1 : null,
        now: inMs(time.now),
        before: time.before && inMs(time.before)
      }
    },
    clients: clientRows(usage, now),
    endpoints: usage.endpoints
      .map((entry) => ({
        path: entry.endpoint,
        hits: sum(entry.hits.now),
        change: changeOf(entry.hits),
        notFound: entry.notFound,
        limited: entry.limited,
        errors: entry.errors,
        ms: entry.timed ? entry.micros / entry.timed / 1000 : null
      }))
      .filter((entry) => entry.hits > 0)
      .sort((left, right) => right.hits - left.hits)
  };
};

const ENDPOINT_NAMES: Record<string, string> = {
  unknown: 'unknown',
  '/v1/chat-badges': 'badgeList',
  '/v1/badges': 'badgeCatalogue',
  '/v1/badges/:slug': 'badge',
  '/v1/badges/:slug/wearers': 'wearers',
  '/v1/channels': 'channels',
  '/v1/channels/:login': 'channel',
  '/v1/channels/:login/:role': 'channelRole',
  '/v1/channels/:login/:role/past': 'channelPast',
  '/v1/channels/:login/roles': 'channelRoles',
  '/v1/channels/:login/shared/:other': 'shared',
  '/v1/channels/:login/reindex': 'reindex',
  '/v1/chat/channels/:login/:role': 'chatChannel',
  '/v1/chat/users/:login/:role': 'chatUser',
  '/v1/chat/users/:login/:role/rank': 'chatRank',
  '/v1/donations/top': 'donors',
  '/v1/eventsub/health': 'eventsub',
  '/v1/leaderboards/:role': 'leaderboard',
  '/v1/live': 'live',
  '/v1/search': 'search',
  '/v1/stats': 'stats',
  '/v1/stats/history': 'statsHistory',
  '/v1/users': 'users',
  '/v1/users/:login': 'user',
  '/v1/users/:login/:role': 'userRole',
  '/v1/users/:login/:role/past': 'userPast',
  '/v1/users/:login/roles/:channel': 'userInChannel'
};

// the by-id twin is the same question, its path beside the name tells them apart
export const endpointName = (path: string): string | null =>
  ENDPOINT_NAMES[path.replace('/by-id/:id', '/:login')] ?? null;

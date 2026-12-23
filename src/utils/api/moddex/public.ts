import { headers } from 'next/headers';

import type { User } from '@/misc/account';
import type { Badge, BadgeCatalogueEntry } from '@/misc/badges';
import type { BrowsePage } from '@/misc/browse';
import type { RolePage } from '@/misc/roleList';
import { asParams, call, query } from '@/utils/api/moddex/client';
import { isCrawler } from '@/misc/crawler';
import {
  badgesShape,
  browsePageShape,
  historyShape,
  leaderboardShape,
  rolePageShape,
  statsShape,
  suggestShape,
  sharedRolesShape,
  topDonationShape,
  userShape
} from '@/utils/api/moddex/shapes';

export type Role = 'mods' | 'vips' | 'founders';

export type { RolePage } from '@/misc/roleList';

type RoleAxis = { channel_id: string } | { user_id: string };

type UserQuery = { id: string } | { login: string };

type BrowseQuery = {
  sort: string;
  limit: number;
  offset: number;
};

type RoleQuery = RoleAxis & {
  role: Role;
  limit?: number;
  cursor?: string | null;
  sort?: 'granted' | 'followers';
  dir?: 'asc' | 'desc';
  q?: string;
};

const subjectPath = (axis: RoleAxis): string =>
  'channel_id' in axis
    ? `/v1/channels/by-id/${encodeURIComponent(axis.channel_id)}`
    : `/v1/users/by-id/${encodeURIComponent(axis.user_id)}`;

const roleParams = ({ role, ...rest }: RoleQuery): Record<string, string | undefined> => {
  void role;

  const { channel_id: channelId, user_id: userId, ...query } = rest as Record<string, unknown>;
  void channelId;
  void userId;

  return Object.fromEntries(
    Object.entries(query).map(([key, value]) => [key, value == null ? undefined : String(value)])
  );
};

/**
 * A stale channel read queues a scrape, and the queue's depth is what tells the
 * sweeps that people are waiting. A crawler walking every profile fills it with
 * demand nobody is waiting on, so the api is told to serve the read and queue
 * nothing. Only moddex-web knows the visitor's agent; the api cannot see it.
 */
const crawlerHeaders = async (): Promise<Record<string, string>> => {
  try {
    const agent = (await headers()).get('user-agent') ?? '';

    return isCrawler(agent) ? { 'x-moddex-refresh': 'skip' } : {};
  } catch {
    return {};
  }
};

// a server render never queues; only a browser running DemandSignal does
export const getRolePage = async (
  params: RoleQuery & { limit: number },
  { enqueue = true }: { enqueue?: boolean } = {}
): Promise<RolePage> =>
  call(`${subjectPath(params)}/${params.role}${query(roleParams(params))}`, {
    expect: rolePageShape,
    headers: enqueue ? await crawlerHeaders() : { 'x-moddex-refresh': 'skip' }
  });

export const getPastRolePage = (
  params: RoleAxis & { role: Role; limit: number; cursor?: string | null }
): Promise<RolePage> =>
  call(
    `${subjectPath(params)}/${params.role}/past${query({
      limit: String(params.limit),
      cursor: params.cursor ?? undefined
    })}`,
    { expect: rolePageShape }
  );

export const getUserProfile = (params: UserQuery, actor?: string): Promise<User> =>
  call(
    'login' in params
      ? `/v1/users/${encodeURIComponent(params.login)}`
      : `/v1/users/by-id/${encodeURIComponent(params.id)}`,
    {
      ...(actor ? { actor } : {}),
      expect: userShape
    }
  );

export const getChannels = (params: BrowseQuery): Promise<BrowsePage> =>
  call(`/v1/channels${query(asParams(params))}`, { revalidate: 60, expect: browsePageShape });

export const getAccounts = (
  params: BrowseQuery & { bots: 'include' | 'exclude' }
): Promise<BrowsePage> =>
  call(`/v1/users${query(asParams(params))}`, { revalidate: 60, expect: browsePageShape });

export const getSuggestions = (q: string, limit: number): Promise<{ items: User[] }> =>
  call(`/v1/search${query({ q, limit: String(limit) })}`, {
    revalidate: 60,
    expect: suggestShape
  });

export const getStats = () =>
  call<{
    channels: number;
    users: number;
    mods: number;
    vips: number;
    founders: number | null;
    takenAt: string | null;
  }>('/v1/stats', { expect: statsShape });

export interface HistoryPoint {
  day: string;
  channels: number;
  users: number;
  mods: number;
  vips: number;
  founders: number | null;
}

export const getStatsHistory = (days = 30) =>
  call<HistoryPoint[]>(`/v1/stats/history?days=${days}`, {
    revalidate: 3600,
    expect: historyShape
  });

export type LeaderScale = 'mod' | 'vip' | 'founder' | 'roles';

export interface LeaderRow {
  place: number;
  moved: number | null;
  count: number;
  id: string;
  login: string;
  name: string | null;
  avatar: string | null;
  bot: boolean;
  badges: Badge[];
}

export interface Leaderboard {
  role: string;
  comparedTo: string | null;
  computedAt: string | null;
  depth: number;
  of: number | null;
  items: LeaderRow[];
  limit: number;
  hasMore: boolean;
  after: number | null;
}

// this site's own ?scale= is singular and public; the api's path segment is plural
const BOARD_PATH: Record<LeaderScale, string> = {
  mod: 'mods',
  vip: 'vips',
  founder: 'founders',
  roles: 'roles'
};

export const getLeaderboard = (
  scale: LeaderScale,
  params: { limit?: number; after?: number; bots?: 'include' | 'exclude' } = {}
): Promise<Leaderboard> =>
  call(`/v1/leaderboards/${BOARD_PATH[scale]}${query(asParams(params))}`, {
    revalidate: 900,
    expect: leaderboardShape
  });

export interface Membership {
  mod: { grantedAt: string | null } | null;
  vip: { grantedAt: string | null } | null;
  founder: { grantedAt: string | null } | null;
}

// the internal token is what makes an opted-out account say so, rather than
// reading as a name that does not exist
export const getMembership = (login: string, channel: string) =>
  call<Membership>(`/v1/users/${encodeURIComponent(login)}/roles/${encodeURIComponent(channel)}`, {
    authenticated: true
  });

export interface EventsubHealth {
  status: string;
  eventsub: string;
  enabledShards?: number;
  totalShards?: number;
}

export const getEventsubHealth = () =>
  call<EventsubHealth>('/v1/eventsub/health', { revalidate: 30 });

type CatalogueEntry = {
  slug: string;
  name: string;
  group: string;
  order: number;
  animated: boolean;
  wearable: boolean;
  images: { icon: string; 1: string; 2: string; 4: string };
  price?: number;
  sale?: { from: string | null; until: string | null };
  variantOf?: string;
  unlock?: number;
  holders: number;
  visibility?: 'public' | 'private' | 'draft';
};

// TODO drop the second form once api.moddex.tv serves only the first
export const fromApi = (entry: CatalogueEntry | BadgeCatalogueEntry): BadgeCatalogueEntry => {
  if (!('group' in entry)) return entry;
  const { icon, ...chat } = entry.images;

  return {
    slug: entry.slug,
    name: entry.name,
    order: entry.order,
    wearable: entry.wearable,
    variantOf: entry.variantOf ?? null,
    unlockCents: entry.unlock ?? null,
    staticOf: entry.group === entry.slug ? null : entry.group,
    priceCents: entry.price ?? null,
    saleFrom: entry.sale?.from ?? null,
    saleUntil: entry.sale?.until ?? null,
    visibility: entry.visibility,
    holders: entry.holders,
    images: { icon: { svg: icon, png: icon.replace(/\.svg$/, '.png') }, chat }
  };
};

export const getBadges = async () =>
  (await call<(CatalogueEntry | BadgeCatalogueEntry)[]>('/v1/badges', { expect: badgesShape })).map(
    fromApi
  );

export const getTopDonation = () =>
  call<{ totalCents: number | null }>('/v1/donations/top', {
    expect: topDonationShape,
    revalidate: 300
  });

export interface SharedRole {
  only: number;
  shared: number;
  otherOnly: number;
  items: User[];
}

export interface SharedRoles {
  channel: Pick<User, 'id' | 'login' | 'name' | 'avatar'>;
  other: Pick<User, 'id' | 'login' | 'name' | 'avatar'>;
  roles: Record<Role, SharedRole>;
}

export const getSharedRoles = (login: string, other: string) =>
  call<SharedRoles>(
    `/v1/channels/${encodeURIComponent(login)}/shared/${encodeURIComponent(other)}`,
    { revalidate: 300, expect: sharedRolesShape }
  );

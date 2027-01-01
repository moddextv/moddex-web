export type LiveRole = 'mod' | 'vip' | 'founder' | 'artist';

export interface LiveEvent {
  id: number;
  kind: 'granted' | 'removed';
  role: LiveRole;
  source: 'scrape' | 'eventsub';
  at: string | null;
  noticedAt?: string | null;
  seenAfter: string | null;
  user: { id: string; login: string; displayName: string; avatar: string | null; bot: boolean };
  channel: {
    id: string;
    login: string;
    displayName: string;
    avatar: string | null;
    followers: number | null;
  };
}

export interface LivePage {
  items: LiveEvent[];
  limit: number;
  hasMore: boolean;
  cursor: number | null;
  today?: {
    since: string | null;
    granted: Record<LiveRole, number>;
    removed: Record<LiveRole, number>;
  };
}

export interface LiveFilter {
  role?: LiveRole;
  kind?: 'granted' | 'removed';
  min?: number;
  bots?: 'include' | 'exclude';
  channelId?: string;
  userId?: string;
  limit?: number;
}

export const LIVE_ROLES: LiveRole[] = ['mod', 'vip', 'founder', 'artist'];

export const liveQuery = (
  filter: LiveFilter,
  extra: Record<string, number | string> = {}
): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filter, ...extra })) {
    if (value !== undefined && value !== null) params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
};

// the socket carries every event, the page shows the ones its filter asks for
export const matches = (filter: LiveFilter, event: LiveEvent) =>
  (!filter.role || event.role === filter.role) &&
  (!filter.kind || event.kind === filter.kind) &&
  (!filter.min || (event.channel.followers ?? 0) >= filter.min) &&
  (filter.bots !== 'exclude' || !event.user.bot) &&
  (!filter.channelId || event.channel.id === filter.channelId) &&
  (!filter.userId || event.user.id === filter.userId);

// moddex-ws dispatch type, a template so the i18n key scan does not read it as a key
export const LIVE_DISPATCH = `live.events`;

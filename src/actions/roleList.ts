'use server';

import { RoleType, UserType } from '@/misc/roles';
import type { ListDirection, ListSort } from '@/hooks/pageQuery';
import { ModdexApiError } from '@/utils/api/moddex/client';
import { getPastRolePage, getRolePage, type RolePage } from '@/utils/api/moddex/public';

const notFound = (error: unknown) => error instanceof ModdexApiError && error.status === 404;

const ROLE_FOR: Record<UserType, Record<string, 'mods' | 'vips' | 'founders' | 'artists'>> = {
  channel: { mods: 'mods', vips: 'vips', founders: 'founders', artists: 'artists' },
  user: { modding: 'mods', viping: 'vips', founding: 'founders', arting: 'artists' }
};

const PAST_PAGE_SIZE = 25;

const EMPTY_PAGE: RolePage = { items: [], hasMore: false, cursor: null, total: null };

export async function fetchUserListPage(
  userId: string,
  type: UserType,
  role: RoleType,
  options: {
    limit: number;
    cursor?: string | null;
    sort: ListSort;
    dir: ListDirection;
    search?: string;
    enqueue?: boolean;
  }
): Promise<RolePage> {
  const endpoint = ROLE_FOR[type]?.[role];
  if (!endpoint) return EMPTY_PAGE;

  const searching = type === 'user' && (options.search?.trim().length ?? 0) >= 3;

  const sort: ListSort = type === 'channel' ? 'granted' : options.sort;

  const axis = type === 'channel' ? { channel_id: userId } : { user_id: userId };

  try {
    const page = await getRolePage(
      {
        role: endpoint,
        ...axis,
        limit: options.limit,
        sort,
        dir: options.dir,
        cursor: options.cursor ?? undefined,
        q: searching ? options.search?.trim() : undefined
      },
      { enqueue: options.enqueue ?? true }
    );

    return {
      items: page.items,
      hasMore: page.hasMore,
      cursor: page.hasMore ? page.cursor : null,
      total: page.total ?? null
    };
  } catch (error) {
    if (notFound(error)) return EMPTY_PAGE;

    throw error;
  }
}

// the one read that may queue a stale channel, sent from the browser after hydration
export async function signalDemand(channelId: string): Promise<void> {
  if (!/^[0-9]{1,20}$/.test(channelId)) return;

  try {
    await getRolePage({ role: 'mods', channel_id: channelId, limit: 1 });
  } catch {
    // a lost signal costs one queued scrape, never the page
  }
}

export async function fetchPastRolePage(
  userId: string,
  type: UserType,
  role: RoleType,
  cursor?: string | null
): Promise<RolePage> {
  const endpoint = ROLE_FOR[type]?.[role];
  if (!endpoint || !/^[0-9]{1,20}$/.test(userId)) return EMPTY_PAGE;

  const axis = type === 'channel' ? { channel_id: userId } : { user_id: userId };

  try {
    const page = await getPastRolePage({ role: endpoint, ...axis, limit: PAST_PAGE_SIZE, cursor });

    return {
      items: page.items,
      hasMore: page.hasMore,
      cursor: page.hasMore ? page.cursor : null,
      total: page.total ?? null
    };
  } catch (error) {
    if (notFound(error)) return EMPTY_PAGE;

    throw error;
  }
}

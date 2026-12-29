'use server';

import { getEventsubHealth, type EventsubHealth } from '@/utils/api/moddex/public';
import {
  blockClientKey,
  createClientKey,
  getClientKeys,
  revokeClientKey,
  rotateClientKey,
  type ClientKeyEntry,
  getApiUsage,
  getArtistSightings,
  type ArtistSightings,
  getAuditLog,
  getConnections,
  getDonorBoard,
  getJobHealth,
  type AuditPage,
  type ChannelConnections,
  type JobHealth,
  type DonorBoard,
  getAdminOverview,
  getMembers,
  getMemberChatBadges,
  setMemberChatBadge as putMemberChatBadge,
  setMemberDesign as putMemberDesign,
  getPatrons,
  getPayments,
  getMember,
  type AdminOverview,
  type PatronEntry,
  type MemberEntry,
  type MemberChatBadges,
  type MemberSort,
  type PatronStatus,
  type PaymentContent,
  type PaymentPage,
  type Member
} from '@/utils/api/moddex/admin';
import { sourcesOf, usageView, type UsageView } from '@/utils/apiUsage';
import { ModdexApiError } from '@/utils/api/moddex/client';
import { requirePermission } from '@/utils/authz';
import { attempt } from '@/actions/attempt';
import type { ActionResult } from '@/actions/result';
import { permissions } from '@/utils/permissions';

// the reads behind /dashboard; writes keep their own files

const admin = () => requirePermission(permissions.admin);

export async function fetchJobHealth(
  withDepth = false,
  historyDays?: number
): Promise<ActionResult<JobHealth>> {
  return attempt('fetchJobHealth', async () => {
    const { userId } = await admin();

    return getJobHealth(userId, withDepth, historyDays);
  });
}

export async function fetchEventsubHealth(): Promise<ActionResult<EventsubHealth>> {
  return attempt('fetchEventsubHealth', async () => {
    await admin();

    return getEventsubHealth();
  });
}

export async function listDonors(): Promise<ActionResult<DonorBoard>> {
  return attempt('listDonors', async () => {
    const { userId } = await admin();

    return getDonorBoard(userId);
  });
}

export type AuditView =
  | 'actions'
  | 'logins'
  | 'everything'
  | 'money'
  | 'badges'
  | 'patron'
  | 'codes'
  | 'keys'
  | 'settings';

// the view picks the filter here, so an action id cannot widen it
const FILTERS: Record<AuditView, { type?: string; exclude?: string }> = {
  actions: { exclude: 'login,settings' },
  logins: { type: 'login' },
  everything: {},
  money: { type: 'donation' },
  badges: { type: 'badge,booster' },
  patron: { type: 'patron' },
  codes: { type: 'code' },
  keys: { type: 'client-key' },
  settings: { type: 'settings' }
};

export async function listAudit(
  view: AuditView = 'actions',
  cursor?: string,
  user?: string
): Promise<ActionResult<AuditPage>> {
  return attempt('listAudit', async () => {
    const { userId } = await admin();

    return getAuditLog(userId, {
      limit: 100,
      ...(FILTERS[view] ?? FILTERS.actions),
      ...(cursor ? { cursor } : {}),
      ...(user && /^\d{1,20}$/.test(user) ? { user } : {})
    });
  });
}

export async function listConnections(
  view: 'live' | 'withdrawn',
  page: number
): Promise<ActionResult<ChannelConnections>> {
  return attempt('listConnections', async () => {
    const { userId } = await admin();
    const safe = Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1;

    return getConnections(userId, view === 'withdrawn' ? 'withdrawn' : 'live', safe);
  });
}

export async function fetchArtistSightings(): Promise<ActionResult<ArtistSightings>> {
  return attempt('fetchArtistSightings', async () => {
    const { userId } = await admin();

    return getArtistSightings(userId);
  });
}

export async function listClientKeys(): Promise<ActionResult<{ items: ClientKeyEntry[] }>> {
  return attempt('listClientKeys', async () => {
    const { userId } = await admin();

    return getClientKeys(userId);
  });
}

export async function mintClientKey(
  label: string,
  owner = ''
): Promise<ActionResult<{ id: number; prefix: string; label: string; key: string }>> {
  return attempt('mintClientKey', async () => {
    const { userId } = await admin();

    return createClientKey(userId, label, owner);
  });
}

export async function swapClientKey(
  id: number
): Promise<ActionResult<{ id: number; prefix: string; label: string; key: string }>> {
  return attempt('swapClientKey', async () => {
    const { userId } = await admin();

    return rotateClientKey(userId, id);
  });
}

export async function killClientKey(id: number): Promise<ActionResult<{ revoked: boolean }>> {
  return attempt('killClientKey', async () => {
    const { userId } = await admin();

    return revokeClientKey(userId, id);
  });
}

export async function blockKey(id: number, blocked: boolean): Promise<ActionResult> {
  return attempt('blockKey', async () => {
    const { userId } = await admin();

    await blockClientKey(userId, id, blocked);
  });
}

export async function fetchOverview(): Promise<ActionResult<AdminOverview>> {
  return attempt('fetchOverview', async () => {
    const { userId } = await admin();

    return getAdminOverview(userId);
  });
}

export async function listPatrons(
  status: PatronStatus = 'active'
): Promise<ActionResult<{ items: PatronEntry[] }>> {
  return attempt('listPatrons', async () => {
    const { userId } = await admin();

    return getPatrons(userId, status);
  });
}

export async function listPayments(
  before?: string,
  what?: PaymentContent,
  login?: string
): Promise<ActionResult<PaymentPage>> {
  return attempt('listPayments', async () => {
    const { userId } = await admin();
    const who = login?.trim().replace(/^@/, '').toLowerCase();

    return getPayments(userId, {
      limit: 50,
      ...(before ? { before } : {}),
      ...(what ? { what } : {}),
      ...(who && /^[a-z0-9_]{1,25}$/.test(who) ? { login: who } : {})
    });
  });
}

export async function listMembers(
  sort: MemberSort = 'recent'
): Promise<ActionResult<{ items: MemberEntry[] }>> {
  return attempt('listMembers', async () => {
    const { userId } = await admin();

    return getMembers(userId, sort);
  });
}

export async function fetchMember(login: string): Promise<ActionResult<Member | null>> {
  return attempt('fetchMember', async () => {
    const { userId } = await admin();

    try {
      return await getMember(userId, login.trim().replace(/^@/, '').toLowerCase());
    } catch (error) {
      if (error instanceof ModdexApiError && error.status === 404) return null;
      throw error;
    }
  });
}

const TWITCH_ID = /^\d{1,20}$/;

export async function fetchMemberChatBadges(id: string): Promise<ActionResult<MemberChatBadges>> {
  return attempt('fetchMemberChatBadges', async () => {
    const { userId } = await admin();
    if (!TWITCH_ID.test(id)) throw new RangeError('not a twitch id');

    return getMemberChatBadges(userId, id);
  });
}

export async function setMemberChatBadge(id: string, badge: string): Promise<ActionResult> {
  return attempt('setMemberChatBadge', async () => {
    const { userId } = await admin();
    if (!TWITCH_ID.test(id) || typeof badge !== 'string') throw new RangeError('bad input');

    await putMemberChatBadge(userId, id, { badge });
  });
}

export async function setMemberChatBadgeAnimate(
  id: string,
  animate: boolean
): Promise<ActionResult> {
  return attempt('setMemberChatBadgeAnimate', async () => {
    const { userId } = await admin();
    if (!TWITCH_ID.test(id) || typeof animate !== 'boolean') throw new RangeError('bad input');

    await putMemberChatBadge(userId, id, { animate });
  });
}

export async function setMemberDesign(
  id: string,
  slug: string,
  on: boolean
): Promise<ActionResult> {
  return attempt('setMemberDesign', async () => {
    const { userId } = await admin();
    if (!TWITCH_ID.test(id) || !/^[a-z0-9-]{1,60}$/.test(slug) || typeof on !== 'boolean')
      throw new RangeError('bad input');

    await putMemberDesign(userId, id, slug, on);
  });
}

export async function fetchApiUsage(
  days: number,
  filter: { client?: string; endpoint?: string }
): Promise<ActionResult<UsageView>> {
  return attempt('fetchApiUsage', async () => {
    const { userId } = await admin();
    const usage = await getApiUsage(userId, days, {
      clients: filter.client ? sourcesOf(filter.client) : undefined,
      endpoint: filter.endpoint
    });

    return usageView(usage);
  });
}

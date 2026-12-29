import type { Badge } from '@/misc/badges';
import { asParams, call, query } from '@/utils/api/moddex/client';

export interface BotEntry {
  userId: string;
  login: string | null;
  name: string | null;
  avatar: string | null;
  badges?: Badge[];
  addedBy: string | null;
  addedByLogin: string | null;
  addedAt: string;
  known: boolean;
}

export const getBots = (actor: string) =>
  call<BotEntry[]>('/v1/admin/bots', { authenticated: true, actor });

export const flagBot = (actor: string, userId: string) =>
  call<{ userId: string; bot: boolean }>(`/v1/admin/bots/${encodeURIComponent(userId)}`, {
    authenticated: true,
    method: 'PUT',
    actor
  });

export const unflagBot = (actor: string, userId: string) =>
  call<{ userId: string; bot: boolean }>(`/v1/admin/bots/${encodeURIComponent(userId)}`, {
    authenticated: true,
    method: 'DELETE',
    actor
  });

export const grantAdmin = (actor: string, userId: string) =>
  call<{ userId: string; admin: boolean }>(`/v1/admin/admins/${encodeURIComponent(userId)}`, {
    authenticated: true,
    method: 'PUT',
    actor
  });

export const revokeAdmin = (actor: string, userId: string) =>
  call<{ userId: string; admin: boolean }>(`/v1/admin/admins/${encodeURIComponent(userId)}`, {
    authenticated: true,
    method: 'DELETE',
    actor
  });

export const grantBadge = (actor: string, userId: string, badge: string) =>
  call<{ userId: string; badge: string; granted: boolean }>(
    `/v1/admin/users/${encodeURIComponent(userId)}/badges/${encodeURIComponent(badge)}`,
    { authenticated: true, method: 'PUT', actor }
  );

export const revokeBadge = (actor: string, userId: string, badge: string) =>
  call<{ userId: string; badge: string; revoked: boolean; chatBadgeCleared: boolean }>(
    `/v1/admin/users/${encodeURIComponent(userId)}/badges/${encodeURIComponent(badge)}`,
    { authenticated: true, method: 'DELETE', actor }
  );

export interface BadgeHolder {
  id: string;
  login: string | null;
  name: string | null;
  avatar: string | null;
  badges?: Badge[];
  ignored: boolean;
  grantedBy: string | null;
  grantedAt: string | null;
  grantedByLogin: string | null;
  owner: boolean;
  signedIn?: boolean;
}

export const getBadgeHolders = (actor: string, badge: string) =>
  call<{ badge: string; total: number; listable: boolean; items: BadgeHolder[] }>(
    `/v1/admin/badges/${encodeURIComponent(badge)}/holders`,
    { authenticated: true, actor }
  );

export interface BadgeCounts {
  counts: Record<string, number | null>;
  countedAt: Record<string, string>;
}

export const getBadgeCounts = (actor: string) =>
  call<BadgeCounts>('/v1/admin/badges/counts', { authenticated: true, actor });

export interface AuditParty {
  id: string;
  login: string;
  name: string;
  avatar: string;
}

export interface AuditEntry {
  id: string;
  type: string;
  event: string | null;
  data: Record<string, unknown> | null;
  message: string;
  createdAt: string | null;
  actor: AuditParty | null;
  subject: AuditParty | null;
}

export interface AuditPage {
  items: AuditEntry[];
  limit: number;
  hasMore: boolean;
  cursor: string | null;
  total: number | null;
  types: string[] | null;
}

export const getAuditLog = (
  actor: string,
  params: { limit?: number; cursor?: string; type?: string; user?: string } = {}
) =>
  call<AuditPage>(`/v1/admin/audit${query(asParams(params))}`, {
    authenticated: true,
    actor
  });

interface ChannelConnection {
  id: string;
  login: string | null;
  name: string | null;
  avatar: string | null;
  ignored: boolean;
  scopes: string[];
  connectedAt: string | null;
  syncedAt: string | null;
  moderatedSyncedAt: string | null;
  revokedAt: string | null;
}

export interface ChannelConnections {
  items: ChannelConnection[];
  total: number;
  limit: number;
  offset: number;
  counts: { live: number; withdrawn: number; shared: number };
}

export const CONNECTIONS_PAGE = 50;

export const getConnections = (actor: string, view: 'live' | 'withdrawn', page: number) =>
  call<ChannelConnections>(
    `/v1/admin/connections?view=${view}&limit=${CONNECTIONS_PAGE}&offset=${(page - 1) * CONNECTIONS_PAGE}`,
    { authenticated: true, actor }
  );

export interface ArtistSightings {
  pairs: number;
  artists: number;
  channels: number;
  since: string | null;
  days: { day: string; pairs: number }[];
  topChannels: { channel: AdminPerson; artists: number }[];
  recent: { firstSeen: string; artist: AdminPerson; channel: AdminPerson }[];
}

export const getArtistSightings = (actor: string) =>
  call<ArtistSightings>('/v1/admin/artists', { authenticated: true, actor });

interface JobStatus {
  lastAt: string | null;
  dueSince: string;
  overdue: boolean;
}

export interface SweepHealth {
  live: { perMinute: number | null };
  stale: { depth: number | null; perMinute: number | null };
  discover: { depth: number | null; perMinute: number | null };
  depthCounted: boolean;
  queue: { waiting: number; running: number; capacity: number; yieldAbove: number };
  yield: { engaged: boolean; since: string | null };
}

export interface JobRun {
  at: string;
  seconds: number;
  rows: number | null;
  averageSecondsLast7: number | null;
}

export interface JobPoint {
  at: string;
  seconds: number;
}

export interface JobHealth {
  snapshot: JobStatus & { users: number | null };
  roleCounts: JobStatus;
  sweepHead: string | null;
  sweeps: SweepHealth;
  runs: Record<string, JobRun>;
  series: Record<string, JobPoint[]> | null;
  backup: { at: string; bytes: number; expectedEverySeconds: number } | null;
}

// depth costs two scans of the whole roles table, so only the jobs page asks
export const getJobHealth = (actor: string, withDepth = false, historyDays?: number) => {
  const params = query({
    depth: withDepth ? '1' : undefined,
    history: historyDays ? String(historyDays) : undefined
  });

  return call<JobHealth>(`/v1/admin/jobs${params}`, { authenticated: true, actor });
};

export interface ClientKeyEntry {
  id: number;
  prefix: string;
  label: string;
  createdAt: string;
  lastUsedAt: string | null;
  selfMade: boolean;
  blocked: boolean;
  owner?: { login: string; name: string } | null;
  hits?: number;
  limited?: number;
}

export interface MintedKey {
  id: number;
  prefix: string;
  label: string;
  key: string;
}

export const getClientKeys = (actor: string) =>
  call<{ items: ClientKeyEntry[] }>('/v1/admin/client-keys', { authenticated: true, actor });

// the key exists only in this reply
export const createClientKey = (actor: string, label: string, owner = '') =>
  call<MintedKey>('/v1/admin/client-keys', {
    authenticated: true,
    method: 'POST',
    actor,
    body: { label, owner }
  });

// same row, new secret, the old one dies on return
export const rotateClientKey = (actor: string, id: number) =>
  call<MintedKey>(`/v1/admin/client-keys/${id}/rotate`, {
    authenticated: true,
    method: 'POST',
    actor
  });

export const revokeClientKey = (actor: string, id: number) =>
  call<{ id: number; revoked: boolean }>(`/v1/admin/client-keys/${id}`, {
    authenticated: true,
    method: 'DELETE',
    actor
  });

export const blockClientKey = (actor: string, id: number, blocked: boolean) =>
  call<{ id: number; blocked: boolean }>(`/v1/admin/client-keys/${id}/block`, {
    authenticated: true,
    method: blocked ? 'PUT' : 'DELETE',
    actor
  });

export interface DonorEntry {
  place: number;
  userId: string;
  login: string | null;
  displayName: string | null;
  totalCents: number;
  payments: number;
  latest: string | null;
  top: boolean;
}

export interface DonorBoard {
  items: DonorEntry[];
  unlinked: { totalCents: number; payments: number };
}

export const getDonorBoard = (actor: string) =>
  call<DonorBoard>('/v1/admin/donations/donors', { authenticated: true, actor });

export interface CodeBatch {
  id: number;
  name: string;
  kind: 'gift' | 'trial';
  patronDays: number | null;
  badges: string[];
  usesPerCode: number;
  codes: number;
  uses: number;
  hint: string | null;
  startsAt: string | null;
  expiresAt: string | null;
  disabledAt: string | null;
  createdAt: string | null;
  createdBy: string;
}

export interface NewCodeBatch {
  name: string;
  kind: 'gift' | 'trial';
  patronDays: number | null;
  badges: string[];
  count: number;
  custom: string | null;
  usesPerCode: number;
  startsAt: string | null;
  expiresAt: string | null;
}

export const getCodeBatches = (actor: string) =>
  call<{ items: CodeBatch[] }>('/v1/admin/codes', { authenticated: true, actor });

// the codes exist in clear only in this reply
export const createCodeBatch = (actor: string, batch: NewCodeBatch) =>
  call<{ id: number; codes: string[] }>('/v1/admin/codes', {
    authenticated: true,
    method: 'POST',
    actor,
    body: batch
  });

export const disableCodeBatch = (actor: string, id: number) =>
  call<{ id: number; disabled: boolean }>(`/v1/admin/codes/${id}`, {
    authenticated: true,
    method: 'DELETE',
    actor
  });

export interface Redemption {
  userId: string;
  login: string | null;
  displayName: string | null;
  redeemedAt: string | null;
  revokedAt: string | null;
  days: number;
  badges: string[];
}

export const getRedemptions = (actor: string, batchId: number) =>
  call<{ items: Redemption[] }>(`/v1/admin/codes/${batchId}/redemptions`, {
    authenticated: true,
    actor
  });

export const revokeRedemption = (actor: string, batchId: number, userId: string) =>
  call<{ revoked: boolean; days: number; badges: string[] }>(
    `/v1/admin/codes/${batchId}/redemptions/${encodeURIComponent(userId)}`,
    { authenticated: true, method: 'DELETE', actor }
  );

export interface PatronGrant {
  id: number;
  userId: string;
  login: string | null;
  displayName: string | null;
  days: number;
  source: 'staff' | 'code';
  codeId: number | null;
  reason: string | null;
  createdBy: string | null;
  createdAt: string | null;
  revokedAt: string | null;
  until: string | null;
}

export const getPatronGrants = (actor: string) =>
  call<{ items: PatronGrant[] }>('/v1/admin/patron-grants', { authenticated: true, actor });

export const createPatronGrant = (actor: string, userId: string, days: number, reason: string) =>
  call<{ id: number; until: string }>('/v1/admin/patron-grants', {
    authenticated: true,
    method: 'POST',
    actor,
    body: { userId, days, reason }
  });

export const revokePatronGrant = (actor: string, id: number) =>
  call<{ id: number; revoked: boolean }>(`/v1/admin/patron-grants/${id}`, {
    authenticated: true,
    method: 'DELETE',
    actor
  });

export type BadgeVisibility = 'public' | 'private' | 'draft';

export interface AdminBadge {
  id: number;
  slug: string;
  name: string;
  wearable: boolean;
  animated: boolean;
  order: number | null;
  priceCents: number | null;
  saleFrom: string | null;
  saleUntil: string | null;
  visibility: BadgeVisibility;
  variantOf: string | null;
  twin: string | null;
  holders: number;
  wearers: number;
  files: string[];
}

export interface BadgeChange {
  name?: string;
  priceCents?: number | null;
  saleFrom?: string | null;
  saleUntil?: string | null;
  visibility?: BadgeVisibility;
  order?: number;
}

export const getAdminBadges = (actor: string) =>
  call<{ items: AdminBadge[] }>('/v1/admin/badges', { authenticated: true, actor });

export const createAdminBadge = (
  actor: string,
  badge: { slug: string; name: string; priceCents: number | null; animated: boolean }
) =>
  call<AdminBadge>('/v1/admin/badges', {
    authenticated: true,
    method: 'POST',
    actor,
    body: badge
  });

export const updateAdminBadge = (actor: string, slug: string, change: BadgeChange) =>
  call<AdminBadge>(`/v1/admin/badges/${encodeURIComponent(slug)}`, {
    authenticated: true,
    method: 'PATCH',
    actor,
    body: change
  });

export const deleteAdminBadge = (actor: string, slug: string) =>
  call<{ deleted: boolean }>(`/v1/admin/badges/${encodeURIComponent(slug)}`, {
    authenticated: true,
    method: 'DELETE',
    actor
  });

export const uploadAdminBadgeFile = (
  actor: string,
  slug: string,
  file: string,
  type: string,
  bytes: Uint8Array
) =>
  call<{ uploaded: string; bytes: number }>(
    `/v1/admin/badges/${encodeURIComponent(slug)}/files/${encodeURIComponent(file)}`,
    { authenticated: true, method: 'PUT', actor, body: bytes, headers: { 'content-type': type } }
  );

export interface AdminPerson {
  id: string | null;
  login: string | null;
  displayName: string | null;
  avatar: string | null;
}

export interface AdminOverview {
  revenue: {
    currency: string;
    todayCents: number;
    weekCents: number;
    monthCents: number;
    previousMonthCents: number;
    totalCents: number;
    payments: number;
    payers: number;
    byMonth: {
      month: string;
      totalCents: number;
      supportCents: number;
      designCents: number;
      patronCents: number;
    }[];
  };
  patrons: { active: number; paying: number; expiring: number; lapsed: number };
  shop: { sold: number; sold30: number; unpaid: number; redeemed30: number; gifts30: number };
  people: { signedIn: number; new7: number; new30: number; active7: number };
  donations: { count30: number; cents30: number };
  counts: { reversed30: number; channels: number; keys: number };
  live?: {
    since: string;
    added: number;
    removed: number;
    byEvent: number;
    firehoseChannels: number;
  };
  ending?: (AdminPerson & { until: string; paying: boolean })[];
}

export const getAdminOverview = (actor: string) =>
  call<AdminOverview>('/v1/admin/overview', { authenticated: true, actor });

export interface PatronEntry extends AdminPerson {
  until: string;
  paidUntil: string | null;
  source: 'subscription' | 'gift' | 'grant' | 'other';
  paidCents: number;
  firstPaidAt: string | null;
  giftedMonths: number;
  grantedDays: number;
}

export type PatronStatus = 'active' | 'expired' | 'all';

export const getPatrons = (actor: string, status: PatronStatus) =>
  call<{ items: PatronEntry[] }>(`/v1/admin/patrons${query(asParams({ status }))}`, {
    authenticated: true,
    actor
  });

export type PaymentKind = 'donation' | 'cart' | 'renewal';
export type PaymentContent = 'support' | 'designs' | 'patron' | 'reversed';

export interface PaymentEntry {
  id: string;
  kind: PaymentKind;
  totalCents: number;
  supportCents: number;
  designCents: number;
  patronCents: number;
  currency: string;
  paidAt: string | null;
  reversedAt: string | null;
  user: AdminPerson | null;
}

export interface PaymentMonth {
  month: string;
  cents: number;
  payments: number;
}

export interface PaymentPage {
  items: PaymentEntry[];
  hasMore: boolean;
  before: string | null;
  months: PaymentMonth[] | null;
}

export const getPayments = (
  actor: string,
  params: { limit?: number; before?: string; what?: PaymentContent; login?: string } = {}
) =>
  call<PaymentPage>(`/v1/admin/payments${query(asParams(params))}`, {
    authenticated: true,
    actor
  });

export interface Member {
  user: {
    id: string;
    login: string;
    displayName: string;
    avatar: string | null;
    followers: number | null;
    optedOut: boolean;
    gone: boolean;
    bot: boolean;
    verified: boolean;
    banned: { reason: string } | null;
    createdAt: string | null;
    rolesReadAt: string | null;
  };
  badges: Badge[];
  chatBadge: { slug: string; name: string; animate: boolean } | null;
  patron: { until: string; active: boolean; paidUntil: string | null; paid: boolean } | null;
  grants: {
    id: number;
    days: number;
    source: string;
    reason: string | null;
    by: string | null;
    createdAt: string;
    revokedAt: string | null;
  }[];
  giftsReceived: { months: number; badge: string | null; from: string | null; createdAt: string }[];
  giftsSent: number;
  designs: {
    slug: string;
    name: string;
    acquiredAt: string;
    paid: boolean;
    via?: 'payment' | 'code' | 'assigned';
  }[];
  donations: { totalCents: number; payments: number };
  payments: {
    id: string;
    kind: PaymentKind;
    totalCents: number;
    paidAt: string;
    reversedAt: string | null;
  }[];
  logins: { firstAt: string; lastAt: string; count: number } | null;
  socials: { network: string; linkedAt: string }[];
  connection: { connectedAt: string; revokedAt: string | null; syncedAt: string | null } | null;
  redemptions: {
    batchId: number;
    name: string;
    kind: string;
    redeemedAt: string;
    revokedAt: string | null;
  }[];
  audit: AuditEntry[];
}

export const getMember = (actor: string, login: string) =>
  call<Member>(`/v1/admin/members/${encodeURIComponent(login)}`, { authenticated: true, actor });

export interface UsageSeries {
  now: number[];
  before: number[] | null;
}

export interface UsageClient {
  client: string;
  label: string | null;
  owner?: string | null;
  firstDay: string | null;
  lastDay: string | null;
  hits: UsageSeries;
  limited: number;
  errors: number;
}

export interface UsageEndpoint {
  endpoint: string;
  hits: UsageSeries;
  notFound: number;
  limited: number;
  errors: number;
  timed: number;
  micros: number;
}

export interface ApiUsage {
  days: number;
  countedSince: string | null;
  slots: string[];
  before: string[] | null;
  total: Record<'hits' | 'notFound' | 'limited' | 'errors' | 'timed' | 'micros', UsageSeries>;
  addresses: UsageSeries | null;
  endpoints: UsageEndpoint[];
  clients: UsageClient[];
}

export const getApiUsage = (
  actor: string,
  days: number,
  filter: { clients?: string[]; endpoint?: string }
) => {
  const params = new URLSearchParams({ days: String(days) });
  for (const client of filter.clients ?? []) params.append('client', client);
  if (filter.endpoint) params.set('endpoint', filter.endpoint);

  return call<ApiUsage>(`/v1/admin/usage?${params}`, { authenticated: true, actor });
};

export type MemberSort = 'recent' | 'new' | 'most';

export interface MemberEntry extends AdminPerson {
  firstAt: string | null;
  lastAt: string | null;
  logins: number;
  patron: boolean;
  paidCents: number;
}

export const getMembers = (actor: string, sort: MemberSort) =>
  call<{ items: MemberEntry[] }>(`/v1/admin/members${query(asParams({ sort }))}`, {
    authenticated: true,
    actor
  });

export interface MemberChatBadges {
  available: { slug: string }[];
  selected: string | null;
  animate?: boolean;
  patronUntil?: string | null;
  patronVia?: 'admin' | null;
}

export const getMemberChatBadges = (actor: string, id: string) =>
  call<MemberChatBadges>(`/v1/admin/members/by-id/${id}/chat-badges`, {
    authenticated: true,
    actor
  });

export const setMemberChatBadge = (
  actor: string,
  id: string,
  body: { badge: string } | { animate: boolean }
) =>
  call<unknown>(`/v1/admin/members/by-id/${id}/chat-badge`, {
    authenticated: true,
    method: 'PUT',
    actor,
    body
  });

export const setMemberDesign = (actor: string, id: string, slug: string, on: boolean) =>
  call<{ userId: string; design: string; owned: boolean; changed: boolean }>(
    `/v1/admin/members/by-id/${id}/designs/${encodeURIComponent(slug)}`,
    { authenticated: true, method: on ? 'PUT' : 'DELETE', actor }
  );

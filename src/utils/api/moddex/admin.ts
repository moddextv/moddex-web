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

export interface LedgerEntry {
  id: string;
  userId: string | null;
  login: string | null;
  displayName: string | null;
  donorName: string | null;
  amountCents: number;
  time: string | null;
  status: string;
}

export interface Ledger {
  items: LedgerEntry[];
  limit: number;
  hasMore: boolean;
  cursor: string | null;
}

export const getDonationLedger = (
  actor: string,
  params: { limit?: number; cursor?: string } = {}
) =>
  call<Ledger>(`/v1/admin/donations${query(asParams(params))}`, {
    authenticated: true,
    actor
  });

export interface AuditParty {
  id: string;
  login: string;
  name: string;
  avatar: string;
}

export interface AuditEntry {
  id: string;
  type: string;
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
  params: { limit?: number; cursor?: string; type?: string } = {}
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
}

export const getConnections = (actor: string) =>
  call<ChannelConnections>('/v1/admin/connections', { authenticated: true, actor });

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
  createdBy: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export const getClientKeys = (actor: string) =>
  call<{ items: ClientKeyEntry[] }>('/v1/admin/client-keys', { authenticated: true, actor });

/** The reply carries `key` and it is the only time it exists — it is not stored. */
export const createClientKey = (actor: string, label: string) =>
  call<{ id: number; prefix: string; label: string; key: string }>('/v1/admin/client-keys', {
    authenticated: true,
    method: 'POST',
    actor,
    body: { label }
  });

/** Same row, new secret. The old one stops working the moment this returns. */
export const rotateClientKey = (actor: string, id: number) =>
  call<{ id: number; prefix: string; label: string; key: string }>(
    `/v1/admin/client-keys/${id}/rotate`,
    {
      authenticated: true,
      method: 'POST',
      actor
    }
  );

export const revokeClientKey = (actor: string, id: number) =>
  call<{ id: number; revoked: boolean }>(`/v1/admin/client-keys/${id}`, {
    authenticated: true,
    method: 'DELETE',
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

/** The reply carries the codes in clear, and it is the only time they exist. */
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
  owners: number;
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

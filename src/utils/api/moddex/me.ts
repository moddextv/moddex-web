import type { AuditEntry, ClientKeyEntry, MintedKey } from '@/utils/api/moddex/admin';
import { call } from '@/utils/api/moddex/client';

export const getUserIgnored = (userId: string) =>
  call<{ userId: string; ignored: boolean }>('/v1/me/opt-out', {
    authenticated: true,
    actor: userId
  });

export const setUserIgnored = (userId: string, ignored: boolean) =>
  call<{ userId: string; ignored: boolean; updated: boolean }>('/v1/me/opt-out', {
    authenticated: true,
    method: 'PUT',
    actor: userId,
    body: { ignored }
  });

export const getUserPermissionLevel = (userId: string) =>
  call<{ userId: string; permission: number }>('/v1/me', {
    authenticated: true,
    actor: userId
  });

export const getUserChatBadges = <T>(userId: string) =>
  call<{
    userId: string;
    available: T;
    selected: string | null;
    animate?: boolean;
    patronUntil?: string | null;
    patronVia?: 'admin' | null;
  }>('/v1/me/chat-badges', {
    authenticated: true,
    actor: userId
  });

export const setUserChatBadge = (userId: string, badge: string) =>
  call<{ userId: string; badge: string | null }>('/v1/me/chat-badge', {
    authenticated: true,
    method: 'PUT',
    actor: userId,
    body: { badge }
  });

export const setUserChatBadgeAnimate = (userId: string, animate: boolean) =>
  call<{ userId: string }>('/v1/me/chat-badge', {
    authenticated: true,
    method: 'PUT',
    actor: userId,
    body: { animate }
  });

export const setUserSocial = (userId: string, network: string, externalId: string) =>
  call<{ userId: string; network: string; externalId: string }>(
    `/v1/me/socials/${encodeURIComponent(network)}`,
    { authenticated: true, method: 'PUT', actor: userId, body: { externalId } }
  );

export const clearUserSocial = (userId: string, network: string) =>
  call<{ userId: string; network: string; removed: boolean }>(
    `/v1/me/socials/${encodeURIComponent(network)}`,
    { authenticated: true, method: 'DELETE', actor: userId }
  );

export interface HiddenChannel {
  id: string;
  login: string | null;
  name: string | null;
  avatar: string | null;
  hiddenAt: string | null;
}

export const getHiddenChannels = (userId: string) =>
  call<{ userId: string; items: HiddenChannel[] }>('/v1/me/hidden-channels', {
    authenticated: true,
    actor: userId
  });

export const hideChannelFor = (userId: string, channelId: string) =>
  call<{ userId: string; channelId: string; hidden: boolean }>(
    `/v1/me/hidden-channels/${encodeURIComponent(channelId)}`,
    { authenticated: true, method: 'PUT', actor: userId }
  );

export const unhideChannelFor = (userId: string, channelId: string) =>
  call<{ userId: string; channelId: string; hidden: boolean; removed: boolean }>(
    `/v1/me/hidden-channels/${encodeURIComponent(channelId)}`,
    { authenticated: true, method: 'DELETE', actor: userId }
  );

export const getChannelConnection = (channelId: string) =>
  call<{
    channelId: string;
    connected: boolean;
    everConnected: boolean;
    scopes: string | null;
    connectedAt: string | null;
    revokedAt: string | null;
    syncedAt: string | null;
  }>('/v1/me/connection', { authenticated: true, actor: channelId });

export const setChannelConnection = (channelId: string, scopes: string[]) =>
  call<{ channelId: string; connected: boolean; scopes: string }>('/v1/me/connection', {
    authenticated: true,
    method: 'PUT',
    actor: channelId,
    body: { scopes }
  });

export const clearChannelConnection = (channelId: string) =>
  call<{ channelId: string; connected: boolean; changed: boolean }>('/v1/me/connection', {
    authenticated: true,
    method: 'DELETE',
    actor: channelId
  });

const moderatedRun = <T>(userId: string, body: Record<string, unknown>) =>
  call<T>('/v1/me/moderated-channels', {
    authenticated: true,
    method: 'POST',
    actor: userId,
    body
  });

export const startModeratedShare = (userId: string) =>
  moderatedRun<{ running: boolean }>(userId, { run: 'start' });

export const addModeratedPart = (userId: string, channels: { id: string; login: string }[]) =>
  moderatedRun<{ channels: number }>(userId, { run: 'part', channels });

export const finishModeratedShare = (userId: string, complete: boolean) =>
  moderatedRun<{ channels: number; revoked: number; complete: boolean }>(userId, {
    run: 'finish',
    complete
  });

export const getMyChatColor = (userId: string) =>
  call<{ color: string | null }>('/v1/me/chat-color', { authenticated: true, actor: userId });

export const getMyDonations = (userId: string) =>
  call<{ userId: string; totalCents: number; top: boolean }>('/v1/me/donations', {
    authenticated: true,
    actor: userId
  });

export const getModeratedShare = (userId: string) =>
  call<{
    userId: string;
    sharedAt: string | null;
    channels: number | null;
    complete: boolean | null;
    running?: boolean;
    progress?: number;
  }>('/v1/me/moderated-channels', { authenticated: true, actor: userId });

export const takeGiftNotices = (userId: string) =>
  call<{ items: { months: number; from: string | null; design?: string | null }[] }>(
    '/v1/me/gift-notices',
    {
      authenticated: true,
      method: 'DELETE',
      actor: userId
    }
  );

type Redeemed =
  | { ok: true; kind: 'gift'; days: number | null; badges: string[] }
  | { ok: true; kind: 'trial'; days: number; badges: string[]; codeId: number };

export const redeemCodeFor = (userId: string, code: string, ip: string | null) =>
  call<Redeemed>('/v1/me/codes', {
    authenticated: true,
    method: 'POST',
    actor: userId,
    body: { code },
    headers: ip ? { 'x-moddex-client-ip': ip } : {}
  });

export interface ActivityPage {
  items: Omit<AuditEntry, 'message' | 'subject'>[];
  limit: number;
  hasMore: boolean;
  cursor: string | null;
}

export const getActivity = (userId: string, cursor?: string) =>
  call<ActivityPage>(`/v1/me/activity${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`, {
    authenticated: true,
    actor: userId
  });

export interface MyKeys {
  items: ClientKeyEntry[];
  max: number;
  perMinute: number;
  canCreate: boolean;
}

export const getMyKeys = (userId: string) =>
  call<MyKeys>('/v1/me/client-keys', { authenticated: true, actor: userId });

export const createMyKey = (userId: string, label: string) =>
  call<MintedKey>('/v1/me/client-keys', {
    authenticated: true,
    method: 'POST',
    actor: userId,
    body: { label }
  });

export const rotateMyKey = (userId: string, id: number) =>
  call<MintedKey>(`/v1/me/client-keys/${id}/rotate`, {
    authenticated: true,
    method: 'POST',
    actor: userId
  });

export const revokeMyKey = (userId: string, id: number) =>
  call<{ id: number; revoked: boolean }>(`/v1/me/client-keys/${id}`, {
    authenticated: true,
    method: 'DELETE',
    actor: userId
  });

import 'server-only';

import { purposeOf } from '@/utils/api/connectFlow';
import { callbackUrl, exchangeCodeForToken } from '@/utils/api/oauth';
import { serverConfig } from '@/serverConfig';

import { mintState, readState } from './oauthState';

const AUTHORIZE = 'https://id.twitch.tv/oauth2/authorize';
const TOKEN = 'https://id.twitch.tv/oauth2/token';
const USERS = 'https://api.twitch.tv/helix/users';
const MODERATED_CHANNELS = 'https://api.twitch.tv/helix/moderation/channels';

const PURPOSE = purposeOf('channel');
const SHARE_PURPOSE = purposeOf('moderated');

export const REQUIRED_SCOPES = ['moderation:read', 'channel:read:vips'] as const;

export const MODERATED_SCOPE = 'user:read:moderated_channels';

const OPTIONAL_SCOPES = [MODERATED_SCOPE] as const;

export const redirectUri = (baseUrl: string): string => callbackUrl(baseUrl, 'channel');

export const mintConnectState = (twitchId: string): string => mintState(PURPOSE, twitchId);

export const readConnectState = (state: string | null, twitchId: string): boolean =>
  readState(state, PURPOSE, twitchId);

export const mintShareState = (twitchId: string): string => mintState(SHARE_PURPOSE, twitchId);

export const readShareState = (state: string | null, twitchId: string): boolean =>
  readState(state, SHARE_PURPOSE, twitchId);

// sharing the list asks for that scope alone, and returns through the channel callback
export const authorizeUrl = (
  state: string,
  scopes: readonly string[] = [...REQUIRED_SCOPES, ...OPTIONAL_SCOPES]
): string => {
  const params = new URLSearchParams({
    client_id: serverConfig.twitch.clientId,
    redirect_uri: redirectUri(serverConfig.baseUrl),
    response_type: 'code',
    scope: scopes.join(' '),
    state,
    force_verify: 'true'
  });

  return `${AUTHORIZE}?${params.toString()}`;
};

interface ConnectResult {
  userId: string;
  scopes: string[];
  accessToken: string;
  canReadModerated: boolean;
}

export const exchangeCode = async (code: string): Promise<ConnectResult | null> => {
  const grant = await exchangeCodeForToken(
    TOKEN,
    serverConfig.twitch,
    code,
    redirectUri(serverConfig.baseUrl)
  );

  if (!grant) return null;

  const meResponse = await fetch(USERS, {
    headers: {
      Authorization: `Bearer ${grant.accessToken}`,
      'Client-Id': serverConfig.twitch.clientId
    }
  });

  if (!meResponse.ok) return null;

  const me = (await meResponse.json()) as { data?: { id?: string }[] };
  const userId = me.data?.[0]?.id;

  if (typeof userId !== 'string' || !/^[0-9]{1,20}$/.test(userId)) return null;

  // the token is used for the walk and held in memory only, never stored
  return {
    userId,
    scopes: grant.scopes,
    accessToken: grant.accessToken,
    canReadModerated: grant.scopes.includes(MODERATED_SCOPE)
  };
};

const MODERATED_PAGE_SIZE = 100;
const ATTEMPTS = 8;

type Moderated = { id: string; login: string };

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// a hiccup or a rate limit is waited out; only a refusal ends the walk
const readPage = async (url: string, accessToken: string): Promise<Response | null> => {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(15_000),
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Client-Id': serverConfig.twitch.clientId
        }
      });

      if (response.ok) return response;
      if (response.status !== 429 && !(response.status >= 500)) return null;

      // Ratelimit-Reset is a unix time in seconds
      const reset = Number(response.headers?.get?.('ratelimit-reset')) * 1000 - Date.now();
      await pause(
        response.status === 429 && reset > 0 ? Math.min(reset, 60_000) : 1000 * 2 ** attempt
      );
    } catch {
      await pause(1000 * 2 ** attempt);
    }
  }

  return null;
};

// pages go to onPage as they arrive, so a list of millions is never held at once
export const fetchModeratedChannels = async (
  accessToken: string,
  userId: string,
  onPage?: (channels: Moderated[]) => Promise<void>
): Promise<{ channels: Moderated[]; complete: boolean; count: number }> => {
  const channels: Moderated[] = [];
  let count = 0;
  let cursor = '';
  let size = MODERATED_PAGE_SIZE;
  let reread = false;

  const keep = async (entries: Moderated[]) => {
    count += entries.length;
    if (onPage) await onPage(entries);
    else channels.push(...entries);
  };

  for (;;) {
    const params = new URLSearchParams({ user_id: userId, first: String(size) });
    if (cursor) params.set('after', cursor);

    const response = await readPage(`${MODERATED_CHANNELS}?${params.toString()}`, accessToken);
    if (!response) return { channels, complete: false, count };

    const body = (await response.json().catch(() => null)) as {
      data?: { broadcaster_id?: string; broadcaster_login?: string }[];
      pagination?: { cursor?: string };
    } | null;

    if (!body) return { channels, complete: false, count };

    const entries = (body.data ?? [])
      .filter((entry) => entry.broadcaster_id)
      .map((entry) => ({ id: String(entry.broadcaster_id), login: entry.broadcaster_login ?? '' }));

    const next = body.pagination?.cursor ?? '';

    if (next) {
      await keep(entries);
      cursor = next;
      continue;
    }

    if (entries.length < size) {
      await keep(entries);
      return { channels, complete: true, count };
    }

    // a full page without cursor may be short: read the same place again one narrower
    if (reread) {
      await keep(entries);
      return { channels, complete: false, count };
    }

    reread = true;
    size -= 1;
  }
};

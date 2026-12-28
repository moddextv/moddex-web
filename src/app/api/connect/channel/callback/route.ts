import { NextRequest } from 'next/server';
import { backToSettings } from '@/utils/api/connectRedirect';
import { auth } from '@/auth';
import { setChannelConnection } from '@/utils/api/moddex/me';
import { shareModeratedInBackground } from '@/utils/api/moderatedRun';
import {
  REQUIRED_SCOPES,
  exchangeCode,
  readConnectState,
  readShareState
} from '@/utils/api/twitchConnect';

export async function GET(request: NextRequest) {
  const session = await auth();
  const twitchId = session?.user?.id;
  const params = request.nextUrl.searchParams;

  // both flows return here, and the signed state says which one this is
  const sharing = !!twitchId && readShareState(params.get('state'), twitchId);
  const flow = sharing ? 'moderated' : 'channel';

  if (!twitchId) return backToSettings(flow, 'signin');

  if (params.get('error')) return backToSettings(flow, 'canceled');

  if (!sharing && !readConnectState(params.get('state'), twitchId)) {
    return backToSettings(flow, 'state');
  }

  const code = params.get('code');
  if (!code) return backToSettings(flow, 'nocode');

  try {
    const result = await exchangeCode(code);
    if (!result) return backToSettings(flow, 'exchange');

    if (result.userId !== twitchId) return backToSettings(flow, 'mismatch');

    if (sharing) {
      if (!result.canReadModerated) return backToSettings(flow, 'scopes');

      shareModeratedInBackground(result.accessToken, twitchId);

      return backToSettings(flow, 'sharing');
    }

    const missing = REQUIRED_SCOPES.filter((scope) => !result.scopes.includes(scope));
    if (missing.length) return backToSettings(flow, 'scopes');

    await setChannelConnection(twitchId, result.scopes);

    if (result.canReadModerated) shareModeratedInBackground(result.accessToken, twitchId);

    return backToSettings(flow, 'connected');
  } catch {
    return backToSettings(flow, 'failed');
  }
}

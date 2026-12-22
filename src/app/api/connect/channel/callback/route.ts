import { NextRequest } from 'next/server';
import { backToSettings } from '@/utils/api/connectRedirect';
import { auth } from '@/auth';
import { setChannelConnection, setModeratedChannels } from '@/utils/api/moddex/me';
import { logger } from '@/misc/Logger';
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
      if (!result.moderated) return backToSettings(flow, 'scopes');

      await setModeratedChannels(twitchId, result.moderated.channels, result.moderated.complete);

      return backToSettings(flow, result.moderated.complete ? 'shared' : 'partial');
    }

    const missing = REQUIRED_SCOPES.filter((scope) => !result.scopes.includes(scope));
    if (missing.length) return backToSettings(flow, 'scopes');

    await setChannelConnection(twitchId, result.scopes);

    if (result.moderated) {
      try {
        await setModeratedChannels(twitchId, result.moderated.channels, result.moderated.complete);
      } catch (error) {
        logger.warn(`connected ${twitchId} but could not store their moderated channels`, error);
        return backToSettings(flow, 'connected-nosync');
      }
    }

    return backToSettings(flow, 'connected');
  } catch {
    return backToSettings(flow, 'failed');
  }
}

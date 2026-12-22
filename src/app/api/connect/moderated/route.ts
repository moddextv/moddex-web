import { NextResponse } from 'next/server';
import { backToSettings } from '@/utils/api/connectRedirect';
import { auth } from '@/auth';
import { MODERATED_SCOPE, authorizeUrl, mintShareState } from '@/utils/api/twitchConnect';

export async function GET() {
  const session = await auth();
  const twitchId = session?.user?.id;

  if (!twitchId) {
    return backToSettings('moderated', 'signin');
  }

  return NextResponse.redirect(authorizeUrl(mintShareState(twitchId), [MODERATED_SCOPE]));
}

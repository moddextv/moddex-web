import { auth, signIn } from '@/auth';
import { Locale, localePath } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { claimState } from '@/utils/claim';
import { Once } from '@/components/UI/Once';
import { TwitchIcon } from '@/components/Icons';
import { UserType } from '@/misc/roles';
import { CSSProperties } from 'react';
import { getModeratedShare } from '@/utils/api/moddex/me';

interface ClaimPanelProps {
  locale: Locale;
  type: UserType;
  userId: string;
  login: string;
  connected: boolean;
}

const COPY = {
  user: {
    ask: 'claim.user.ask',
    signIn: 'claim.user.signIn',
    yours: 'claim.user.yours',
    connect: 'claim.user.connect',
    href: '/api/connect/moderated',
    button: 'claim.share'
  },
  channel: {
    ask: 'claim.channel.ask',
    signIn: 'claim.channel.signIn',
    yours: 'claim.channel.yours',
    connect: 'claim.channel.connect',
    href: '/api/connect/channel',
    button: 'claim.connect'
  }
} as const;

export const ClaimPanel = async ({ locale, type, userId, login, connected }: ClaimPanelProps) => {
  const session = await auth();
  const viewer = session?.user?.id;
  // on a person's own profile the panel asks for the list, and stops once it has one
  const done =
    type === 'user' && viewer === userId
      ? Boolean((await getModeratedShare(userId).catch(() => null))?.sharedAt)
      : connected;
  const state = claimState(viewer, userId, done);

  if (!state) return null;

  const t = getTranslator(locale);
  const copy = COPY[type];
  const back = localePath(locale, `/${type}/${login}`);

  const panel = (
    <section className="enter pt-6" style={{ '--i': 1 } as CSSProperties} aria-labelledby="claim">
      <div className="panel flex flex-col sm:flex-row sm:items-center gap-4 sm:justify-between">
        <div className="min-w-0">
          <p id="claim" className="text-base font-bold mb-1">
            {t(state === 'signIn' ? copy.ask : copy.yours)}
          </p>
          <p className="text-read text-primary-300 max-w-[56ch]">
            {t(state === 'signIn' ? copy.signIn : copy.connect)}
          </p>
        </div>

        {state === 'signIn' ? (
          <form
            action={async () => {
              'use server';
              await signIn('twitch', { redirectTo: back });
            }}
          >
            <button type="submit" className="btn btn-twitch shrink-0">
              <TwitchIcon size={16} color="text-white" />
              {t('login.continue')}
            </button>
          </form>
        ) : (
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a href={copy.href} className="btn btn-twitch-quiet shrink-0">
            <TwitchIcon size={16} />
            {t(copy.button)}
          </a>
        )}
      </div>
    </section>
  );

  // a stranger's profile asks once per visit; the owner's own keeps asking until connected
  return state === 'signIn' ? <Once id="claim">{panel}</Once> : panel;
};

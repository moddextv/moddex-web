import { asLocale } from '@/i18n/locales';
import { optional } from '@/i18n/translate';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { LocaleLink } from '@/components/UI/LocaleLink';
import { Metadata } from 'next';
import { auth } from '@/auth';
import { Container } from '@/components/UI/Container';
import { Login } from '@/components/Login';
import { OptOut, OptOutNote } from '@/components/Settings/OptOut';
import { ChatBadge } from '@/components/Settings/ChatBadge';
import { ConnectChannel } from '@/components/Settings/ConnectChannel';
import { ConnectDiscord } from '@/components/Settings/ConnectDiscord';
import { SettingsHead } from '@/components/Settings/SettingsHead';
import { SignOutButton } from '@/components/Settings/SignOutButton';
import { getBadges } from '@/utils/api/moddex/public';
import {
  getChannelConnection,
  getHiddenChannels,
  getModeratedShare,
  getUserChatBadges
} from '@/utils/api/moddex/me';
import { TwitchIcon } from '@/components/Icons';
import { ModeratedProgress } from '@/components/Settings/ModeratedProgress';
import { HiddenChannels } from '@/components/Settings/HiddenChannels';
import { Patron } from '@/components/Settings/Patron';
import { patronRenewal } from '@/utils/stripe';
import { getUserById, getUserIgnoreState } from '@/utils/user';
import { badgeNames, wearableList } from '@/misc/badgeNames';
import { config } from '@/config';
import { CSSProperties, FC, ReactNode } from 'react';

interface MetaProps {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: MetaProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);

  return {
    alternates: alternatesFor('/settings', locale),
    robots: { index: false, follow: false },
    title: t('pages.settings'),
    description: t('settings.metaDescription', { domain: config.brand.domain })
  };
};

const Setting: FC<{
  title: string;
  note?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}> = ({ title, note, action, children }) => (
  <div className="setting">
    <div className="min-w-0">
      <h3 className="text-base font-semibold">{title}</h3>
      {note && <p className="text-ui text-primary-400 mt-0.5">{note}</p>}
    </div>
    {action && <div className="setting-action">{action}</div>}
    {children && <div className="setting-body">{children}</div>}
  </div>
);

const Group: FC<{ id: string; title: string; index: number; children: ReactNode }> = ({
  id,
  title,
  index,
  children
}) => (
  <section className="enter pb-5" style={{ '--i': index } as CSSProperties} aria-labelledby={id}>
    <h2 id={id} className="text-meta text-primary-400 uppercase tracking-wider px-1 pb-2">
      {title}
    </h2>
    <div className="panel-flush settings-group">{children}</div>
  </section>
);

export default async function SettingsPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ discord?: string; channel?: string; moderated?: string }>;
}) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const {
    discord: discordStatus,
    channel: channelStatus,
    moderated: sharedStatus
  } = await searchParams;
  const sharedKey = sharedStatus === 'sharing' ? null : sharedStatus;
  const sharedMessage = optional(t, sharedKey && `settings.moderatedStatus.${sharedKey}`);
  const channelMessage = optional(t, channelStatus && `settings.channelStatus.${channelStatus}`);
  const discordMessage = optional(t, discordStatus && `settings.discordStatus.${discordStatus}`);
  const session = await auth();

  if (!session?.user?.id) {
    return <Login locale={locale} heading={t('settings.signInHeading')} redirectTo="/settings" />;
  }

  const userId = session.user.id;
  const login = session.user.login;

  const [mine, catalogue, renewal, isIgnored, self, connection, hidden, share] = await Promise.all([
    getUserChatBadges<{ slug: string }[]>(userId).catch(() => null),
    getBadges().catch(() => []),
    patronRenewal(userId).catch(() => null),
    getUserIgnoreState(userId),
    getUserById(userId, userId).catch(() => null),
    getChannelConnection(userId).catch(() => ({ connected: false, everConnected: false })),
    getHiddenChannels(userId).catch(() => ({ items: [] })),
    getModeratedShare(userId).catch(() => null)
  ]);

  const discordId = self?.discord ?? null;
  const patronUntil = mine?.patronUntil ?? null;
  const patronVia = mine?.patronVia ?? null;
  const names = badgeNames(catalogue, t);
  const wearable = wearableList(mine?.available ?? [], catalogue, names);
  const twins = catalogue.flatMap((entry) => (entry.staticOf ? [entry.staticOf] : []));
  const patron =
    patronVia === 'admin' || Boolean(patronUntil && Date.parse(patronUntil) > Date.now());

  const status = (message: string | null | undefined) =>
    message ? <p className="text-ui text-primary-300 max-w-prose">{message}</p> : null;

  return (
    <main id="main" className="flex-grow">
      <Container>
        <SettingsHead t={t} tab="general" />

        <div>
          {self?.roles && (
            <section className="enter pb-5" style={{ '--i': 0 } as CSSProperties}>
              <div className="panel flex flex-wrap items-end gap-x-10 gap-y-5">
                {(
                  [
                    ['mod', 'corner-tl', 'text-mod'],
                    ['vip', 'corner-br', 'text-vip'],
                    ['founder', 'corner-bl', 'text-founder'],
                    ['artist', 'corner-tr', 'text-artist']
                  ] as const
                ).map(([role, corner, tone]) => (
                  <div key={role}>
                    <p className="flex items-center gap-2 text-ui text-primary-400 mb-1.5">
                      <span className={`corner ${corner} ${tone}`} aria-hidden="true" />
                      {t(`settings.overview.${role}`)}
                    </p>
                    <p className={`text-h2 font-bold leading-none tabular ${tone}`}>
                      {t.number(self.roles?.[role]?.count ?? 0)}
                    </p>
                  </div>
                ))}
                {self.roles.total?.rank && (
                  <div>
                    <p className="text-ui text-primary-400 mb-1.5">{t('settings.overview.rank')}</p>
                    <p className="text-h2 font-bold leading-none tabular text-primary-100">
                      #{t.number(self.roles.total.rank)}
                    </p>
                  </div>
                )}
                <div className="ml-auto flex flex-wrap items-center gap-4">
                  {connection.connected && (
                    <span className="flex items-center gap-2 text-ui text-mod font-bold">
                      <span className="relative flex w-2 h-2" aria-hidden="true">
                        <span className="absolute inset-0 rounded-full bg-mod opacity-60 motion-safe:animate-ping" />
                        <span className="relative w-2 h-2 rounded-full bg-mod" />
                      </span>
                      {t('settings.overview.live')}
                    </span>
                  )}
                  <LocaleLink href={`/user/${login}`} className="btn btn-soft btn-sm">
                    {t('settings.overview.profile')}
                  </LocaleLink>
                </div>
              </div>
            </section>
          )}
          {wearable.length > 0 && (
            <section
              className="enter pb-5"
              style={{ '--i': 1 } as CSSProperties}
              aria-labelledby="settings-badge"
            >
              <h2
                id="settings-badge"
                className="text-meta text-primary-400 uppercase tracking-wider px-1 pb-2"
              >
                {t('settings.badge.title')}
              </h2>
              <div className="panel">
                <ChatBadge
                  badges={wearable}
                  selected={mine?.selected ?? null}
                  animate={mine?.animate ?? true}
                  patron={patron}
                  twins={twins}
                  login={login}
                />
              </div>
            </section>
          )}

          <Group id="settings-account" title={t('settings.account.title')} index={2}>
            <Setting
              title={login}
              note={
                <LocaleLink href={`/user/${login}`} className="hover:underline">
                  {config.brand.domain}/u/{login}
                </LocaleLink>
              }
              action={<SignOutButton />}
            />
            <div id="patron" className="scroll-mt-24">
              <Setting
                title={t('settings.patron.title')}
                action={
                  <Patron until={patronUntil} renewal={renewal} byRole={patronVia === 'admin'} />
                }
              />
            </div>
            <Setting
              title={t('settings.account.discord')}
              action={<ConnectDiscord initialDiscordId={discordId} />}
            >
              {status(discordMessage)}
            </Setting>
          </Group>

          <Group id="settings-twitch" title={t('settings.twitch')} index={3}>
            <Setting
              title={t('settings.moderated.title')}
              note={
                share?.sharedAt
                  ? [
                      t('settings.moderated.last', { when: t.ago(share.sharedAt) }),
                      share.channels !== null &&
                        t('settings.moderated.channels', {
                          count: share.channels,
                          n: t.number(share.channels)
                        })
                    ]
                      .filter(Boolean)
                      .join(' ')
                  : t('settings.moderated.note')
              }
              action={
                // eslint-disable-next-line @next/next/no-html-link-for-pages
                <a href="/api/connect/moderated" className="btn btn-twitch-quiet btn-sm">
                  <TwitchIcon size={14} />
                  {share?.sharedAt ? t('settings.moderated.again') : t('settings.moderated.share')}
                </a>
              }
            >
              {share?.running ? (
                <ModeratedProgress initial={share.progress ?? 0} />
              ) : (
                status(
                  sharedStatus === 'sharing'
                    ? optional(
                        t,
                        `settings.moderatedStatus.${share?.complete ? 'shared' : 'partial'}`
                      )
                    : sharedMessage
                )
              )}
            </Setting>
            <Setting
              title={t('settings.live.title')}
              note={t('settings.live.note')}
              action={
                <ConnectChannel
                  initialConnected={connection.connected}
                  everConnected={connection.everConnected}
                />
              }
            >
              {status(channelMessage)}
            </Setting>
          </Group>

          <Group id="settings-privacy" title={t('settings.privacy')} index={4}>
            <Setting
              title={t('optOutPanel.title')}
              note={<OptOutNote />}
              action={<OptOut initialIsIgnored={isIgnored} />}
            />
            <Setting title={t('settings.hidden.title')} note={t('settings.hidden.body')}>
              <HiddenChannels initial={hidden.items} />
            </Setting>
          </Group>
        </div>
      </Container>
    </main>
  );
}

import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { Translator } from '@/i18n/translate';
import { Metadata } from 'next';
import { FC, ReactNode } from 'react';
import clsx from 'clsx';

import { Card, Empty, PageHead, Pill } from '@/components/Dashboard/kit';
import { PatronTime } from '@/components/Dashboard/PatronTime';
import { BadgeSwitches } from '@/components/Dashboard/MemberBadges';
import { Avatar } from '@/components/UI/Avatar';
import { LocaleLink } from '@/components/UI/LocaleLink';
import { fetchMember, fetchMemberChatBadges } from '@/actions/dashboard';
import { MemberChatBadge } from '@/components/Dashboard/MemberChatBadge';
import { getBadges } from '@/utils/api/moddex/public';
import { badgeNames } from '@/misc/badgeNames';
import { listPatronGrants } from '@/actions/codes';
import { listBadgeCatalogue, listBadgeHolders } from '@/actions/badges';
import { readableAudit } from '@/utils/auditText';
import type { Member } from '@/utils/api/moddex/admin';

interface Props {
  params: Promise<{ locale: string; login: string }>;
}

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { login } = await params;
  return { robots: { index: false, follow: false }, title: `${login} · Dashboard` };
};

const Fact: FC<{ label: string; children: ReactNode }> = ({ label, children }) => (
  <div className="flex items-baseline justify-between gap-4 py-1.5">
    <span className="text-ui text-primary-400">{label}</span>
    <span className="text-ui text-right min-w-0">{children}</span>
  </div>
);

const patronLine = (member: Member, t: Translator) => {
  const patron = member.patron;
  if (member.badges.some((badge) => badge.slug === 'admin')) return t('dash.members.patronByRole');
  if (!patron) return t('dash.members.neverPatron');
  if (!patron.active) return t('dash.patrons.ended', { date: t.date(patron.until) });
  const paying = patron.paid && patron.paidUntil && Date.parse(patron.paidUntil) > Date.now();
  return `${t('dash.patrons.until', { date: t.date(patron.until) })} · ${
    paying ? t('dash.patrons.source.subscription') : t('dash.members.notPaying')
  }`;
};

export default async function MemberPage({ params }: Props) {
  const { locale: raw, login } = await params;
  const t = getTranslator(asLocale(raw));
  const [result, grants, catalogue, admins] = await Promise.all([
    fetchMember(login),
    listPatronGrants(),
    listBadgeCatalogue(),
    listBadgeHolders('admin')
  ]);

  if (!result.ok || !result.data) {
    return (
      <>
        <PageHead title={login} />
        <Card>
          <p className="text-ui text-primary-400 pb-4">
            {result.ok ? t('dash.noAccountCalled', { login }) : t('dash.members.unreadable')}
          </p>
          <LocaleLink href="/dashboard/members" className="btn btn-soft">
            {t('dash.members.back')}
          </LocaleLink>
        </Card>
      </>
    );
  }

  const member = result.data;
  const { user } = member;
  const ownerId = admins.ok ? admins.data.find((holder) => holder.owner)?.id : undefined;
  const [chat, publicCatalogue] = await Promise.all([
    fetchMemberChatBadges(user.id),
    getBadges().catch(() => [])
  ]);
  const names = badgeNames(publicCatalogue, t);
  const twins = publicCatalogue.flatMap((entry) => (entry.staticOf ? [entry.staticOf] : []));
  const wearable = chat.ok
    ? chat.data.available.map((badge) => ({
        slug: badge.slug,
        name: names[badge.slug] ?? badge.slug
      }))
    : [];
  const chatPatron = chat.ok
    ? chat.data.patronVia === 'admin' ||
      Boolean(chat.data.patronUntil && Date.parse(chat.data.patronUntil) > Date.now())
    : false;

  return (
    <>
      <header className="enter flex flex-wrap items-center justify-between gap-4 pb-6">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar src={user.avatar} name={user.login} size={64} />
          <div className="min-w-0">
            <h1 className="text-h1 truncate">{user.displayName}</h1>
            <p className="text-ui text-primary-400">
              @{user.login} · {user.id}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {member.patron?.active && <Pill tone="good">{t('dash.nav.patrons')}</Pill>}
              {user.verified && <Pill>{t('dash.members.verified')}</Pill>}
              {user.bot && <Pill>{t('dash.members.bot')}</Pill>}
              {user.optedOut && <Pill tone="warn">{t('dash.members.optedOut')}</Pill>}
              {user.gone && <Pill tone="bad">{t('dash.members.gone')}</Pill>}
              {user.banned && <Pill tone="bad">{t('dash.members.banned')}</Pill>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <LocaleLink href={`/user/${user.login}`} className="btn btn-soft">
            {t('dash.members.profile')}
          </LocaleLink>
          <LocaleLink href={`/dashboard/audit?user=${user.id}`} className="btn btn-ghost">
            {t('dash.members.fullHistory')}
          </LocaleLink>
        </div>
      </header>

      <div className="member-split">
        <div className="grid gap-6 min-w-0">
          <Card title={t('dash.members.chatBadge')}>
            {!chat.ok ? (
              <p className="text-ui text-primary-400">{t('dash.members.unreadable')}</p>
            ) : wearable.length === 0 ? (
              <Empty>{t('dash.members.nothingWearable')}</Empty>
            ) : (
              <MemberChatBadge
                userId={user.id}
                badges={wearable}
                selected={chat.data.selected}
                animate={chat.data.animate ?? true}
                patron={chatPatron}
                twins={twins}
              />
            )}
          </Card>

          <Card title={t('dash.nav.badges')}>
            {catalogue.ok ? (
              <BadgeSwitches
                catalogue={catalogue.data}
                ownerId={ownerId}
                userId={user.id}
                badges={member.badges}
              />
            ) : (
              <p className="text-ui text-primary-400">{t('dash.catalogueUnreadable')}</p>
            )}
          </Card>

          <Card title={t('dash.nav.patrons')} blurb={patronLine(member, t)}>
            <PatronTime
              grants={grants.ok ? grants.data.items : []}
              login={user.login}
              userId={user.id}
            />
          </Card>

          <Card title={t('dash.members.money')}>
            <Fact label={t('dash.members.donated')}>
              {t.money(member.donations.totalCents, 'USD')} ·{' '}
              {t('dash.members.paymentsCount', { count: member.donations.payments })}
            </Fact>
            <Fact label={t('dash.members.giftsSent')}>{t.number(member.giftsSent)}</Fact>
            {member.payments.length === 0 ? (
              <Empty>{t('dash.pay.none')}</Empty>
            ) : (
              <ul className="dash-list pt-3">
                {member.payments.map((payment) => (
                  <li key={payment.id} className="flex items-center justify-between gap-3">
                    <span className="text-ui">
                      {t(`dash.pay.kind.${payment.kind}`)}
                      <span className="text-micro text-primary-400">
                        {' '}
                        · {t.date(payment.paidAt)}
                      </span>
                    </span>
                    <span
                      className={clsx(
                        'tabular text-ui',
                        payment.reversedAt ? 'line-through text-primary-400' : 'font-bold'
                      )}
                    >
                      {t.money(payment.totalCents, 'USD')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={t('dash.members.designs')}>
            {member.designs.length === 0 ? (
              <Empty>{t('dash.members.noDesigns')}</Empty>
            ) : (
              <ul className="dash-list">
                {member.designs.map((design) => (
                  <li key={design.slug} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2.5 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/badges/${design.slug}/icon.svg`}
                        alt=""
                        aria-hidden="true"
                        width={22}
                        height={22}
                        className="h-[22px] w-[22px]"
                      />
                      <span className="text-ui font-bold truncate capitalize">{design.name}</span>
                    </span>
                    <span className="text-micro text-primary-400">
                      {design.paid ? t('dash.members.bought') : t('dash.members.fromCode')} ·{' '}
                      {t.date(design.acquiredAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={t('dash.members.giftsAndCodes')}>
            {member.giftsReceived.length === 0 && member.redemptions.length === 0 ? (
              <Empty>{t('dash.members.noGifts')}</Empty>
            ) : (
              <ul className="dash-list">
                {member.giftsReceived.map((gift, index) => (
                  <li key={`g${index}`} className="flex items-center justify-between gap-3">
                    <span className="text-ui">
                      {gift.badge
                        ? t('dash.members.giftDesign', { name: gift.badge })
                        : t('dash.members.giftMonths', { count: gift.months })}
                      <span className="text-micro text-primary-400">
                        {' · '}
                        {gift.from
                          ? t('dash.members.from', { login: gift.from })
                          : t('dash.members.anonymous')}
                      </span>
                    </span>
                    <span className="text-micro text-primary-400">{t.date(gift.createdAt)}</span>
                  </li>
                ))}
                {member.redemptions.map((code) => (
                  <li
                    key={`c${code.batchId}`}
                    className={clsx(
                      'flex items-center justify-between gap-3',
                      code.revokedAt && 'opacity-50'
                    )}
                  >
                    <span className="text-ui">
                      {t('dash.members.code', { name: code.name })}
                      {code.revokedAt && (
                        <span className="text-micro text-primary-400">
                          {' '}
                          · {t('dash.patron.revoked')}
                        </span>
                      )}
                    </span>
                    <span className="text-micro text-primary-400">{t.date(code.redeemedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title={t('dash.members.history')}
            action={
              <LocaleLink href={`/dashboard/audit?user=${user.id}`} className="btn btn-ghost">
                {t('dash.ov.all')}
              </LocaleLink>
            }
          >
            {member.audit.length === 0 ? (
              <Empty>{t('dash.auditEmpty')}</Empty>
            ) : (
              <ul className="dash-list">
                {member.audit.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5"
                  >
                    <span className="text-ui min-w-0">
                      {readableAudit({
                        ...entry,
                        subject: {
                          id: user.id,
                          login: user.login,
                          name: user.displayName,
                          avatar: user.avatar ?? ''
                        }
                      })}
                    </span>
                    <span className="text-micro text-primary-400 shrink-0">
                      {entry.type} · {t.dateTime(entry.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card title={t('dash.members.account')} className="member-aside">
          <Fact label={t('dash.members.firstSeen')}>
            {member.logins ? t.date(member.logins.firstAt) : t('dash.members.neverSignedIn')}
          </Fact>
          {member.logins && (
            <Fact label={t('dash.members.lastSeen')}>
              {t.ago(member.logins.lastAt)} ·{' '}
              {t('dash.members.loginsCount', { count: member.logins.count })}
            </Fact>
          )}
          <Fact label={t('dash.members.linked')}>
            {member.socials.length
              ? member.socials.map((social) => social.network).join(', ')
              : '·'}
          </Fact>
          <Fact label={t('dash.members.channel')}>
            {member.connection
              ? member.connection.revokedAt
                ? t('dash.members.channelWithdrawn', { date: t.date(member.connection.revokedAt) })
                : t('dash.members.channelConnected', {
                    date: t.date(member.connection.connectedAt)
                  })
              : '·'}
          </Fact>
          {user.followers !== null && (
            <Fact label={t('dash.members.followers')}>{t.number(user.followers)}</Fact>
          )}
          {user.createdAt && (
            <Fact label={t('dash.members.created')}>{t.date(user.createdAt)}</Fact>
          )}
        </Card>
      </div>
    </>
  );
}

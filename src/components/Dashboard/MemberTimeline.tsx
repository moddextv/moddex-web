import { FC, ReactNode } from 'react';
import clsx from 'clsx';

import { Empty } from '@/components/Dashboard/kit';
import type { Translator } from '@/i18n/translate';
import type { Member } from '@/utils/api/moddex/admin';
import { AuditSentence } from '@/components/AuditSentence';

type Tone = 'money' | 'design' | 'gift' | 'admin' | 'quiet';

type Item = {
  key: string;
  at: string;
  tone: Tone;
  text: ReactNode;
  cents?: number;
  struck?: boolean;
  faded?: boolean;
};

const TONE: Record<Tone, string> = {
  money: 'text-donator',
  design: 'text-vip',
  gift: 'text-mod',
  admin: 'text-founder',
  quiet: 'text-primary-500'
};

// these repeat a row the timeline already draws from its own table
const DOUBLED = new Set(['cartPaid', 'codeRedeemed', 'signedIn', 'giftReceived']);

const itemsOf = (member: Member, t: Translator): Item[] => {
  const me = member.user.id;

  return [
    ...member.payments.map((payment) => ({
      key: `p${payment.id}`,
      at: payment.paidAt,
      tone: 'money' as const,
      text: t(`dash.pay.kind.${payment.kind}`),
      cents: payment.totalCents,
      struck: Boolean(payment.reversedAt)
    })),
    ...member.designs.map((design) => ({
      key: `d${design.slug}`,
      at: design.acquiredAt,
      tone: 'design' as const,
      text: t('dash.members.gotDesign', {
        name: design.name,
        how: t(
          `dash.members.${{ payment: 'bought', code: 'fromCode', assigned: 'assigned' }[design.via ?? (design.paid ? 'payment' : 'code')]}`
        )
      })
    })),
    ...member.giftsReceived.map((gift, index) => ({
      key: `g${index}`,
      at: gift.createdAt,
      tone: 'gift' as const,
      text: `${
        gift.badge
          ? t('dash.members.giftDesign', { name: gift.badge })
          : t('dash.members.giftMonths', { count: gift.months })
      } · ${gift.from ? t('dash.members.from', { login: gift.from }) : t('dash.members.anonymous')}`
    })),
    ...member.redemptions.map((code) => ({
      key: `c${code.batchId}`,
      at: code.redeemedAt,
      tone: 'gift' as const,
      text: t('dash.members.code', { name: code.name }),
      faded: Boolean(code.revokedAt)
    })),
    ...member.audit
      .filter((entry) => !entry.event || !DOUBLED.has(entry.event))
      .map((entry) => ({
        key: `a${entry.id}`,
        at: entry.createdAt ?? '',
        tone: entry.actor && entry.actor.id !== me ? ('admin' as const) : ('quiet' as const),
        text: <AuditSentence row={entry} lead={Boolean(entry.actor && entry.actor.id !== me)} />
      })),
    ...(member.logins
      ? [
          {
            key: 'joined',
            at: member.logins.firstAt,
            tone: 'quiet' as const,
            text: t('dash.members.joined')
          }
        ]
      : [])
  ]
    .filter((item) => item.at)
    .sort((a, b) => b.at.localeCompare(a.at));
};

// everything that happened to one member, newest first, one block per month
export const MemberTimeline: FC<{ member: Member; t: Translator }> = ({ member, t }) => {
  const items = itemsOf(member, t);
  if (!items.length) return <Empty>{t('dash.auditEmpty')}</Empty>;

  const months: [string, Item[]][] = [];
  for (const item of items) {
    const month = t.monthYear(item.at);
    const last = months.at(-1);
    if (last && last[0] === month) last[1].push(item);
    else months.push([month, [item]]);
  }

  return (
    <div className="flex flex-col gap-5">
      {months.map(([month, group]) => (
        <section key={month} className="flex flex-col gap-1">
          <h3 className="text-micro text-primary-400 uppercase tracking-wide">{month}</h3>
          <ol className="timeline">
            {group.map((item) => (
              <li key={item.key} className={clsx('timeline-item', item.faded && 'opacity-50')}>
                <span className={clsx('timeline-dot', TONE[item.tone])} aria-hidden="true" />
                <span className="timeline-text text-ui min-w-0 break-words">{item.text}</span>
                {item.cents !== undefined && (
                  <span
                    className={clsx(
                      'tabular text-ui shrink-0',
                      item.struck ? 'line-through text-primary-400' : 'font-bold'
                    )}
                  >
                    {t.money(item.cents, 'USD')}
                  </span>
                )}
                <span className="text-micro text-primary-400 tabular shrink-0 timeline-date">
                  {t.date(item.at)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
};

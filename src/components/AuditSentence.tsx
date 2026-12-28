'use client';

import { FC } from 'react';

import { useI18n } from '@/i18n/context';
import { BadgeTile } from '@/components/ChatBadgePicker';
import { activityText, auditText, chatChange, nameOf } from '@/utils/auditText';
import type { AuditEntry } from '@/utils/api/moddex/admin';

type Row = Pick<AuditEntry, 'message' | 'event' | 'data'> &
  Partial<Pick<AuditEntry, 'actor' | 'subject'>>;

const NOT_A_BADGE = new Set(['none', 'animated', 'still']);

const Named: FC<{ slug: string | null; text: string }> = ({ slug, text }) => (
  <span className="font-semibold whitespace-nowrap">
    {slug && !NOT_A_BADGE.has(slug) && (
      <BadgeTile
        slug={slug}
        name={text}
        size={20}
        label={false}
        className="inline-block align-[-0.3em] mr-1 rounded-[3px]"
      />
    )}
    {text}
  </span>
);

// raw keeps the slugs when row carries display names in their place
export const AuditSentence: FC<{ row: Row; raw?: Row; activity?: boolean; lead?: boolean }> = ({
  row,
  raw,
  activity = false,
  lead = false
}) => {
  const { t, rich } = useI18n();

  if (row.event !== 'chatBadgeSet') {
    return <>{activity ? activityText(t, row) : auditText(t, row, lead)}</>;
  }

  const who = activity ? '' : nameOf(row.subject);
  const words = chatChange(t, row.data ?? {}, who);
  const slugs = chatChange(t, (raw ?? row).data ?? {}, who);
  const doer = lead ? nameOf(row.actor ?? row.subject) : '';
  return (
    <>
      {doer && `${doer}: `}
      {rich(
        words.key,
        {
          from: (text) => <Named slug={slugs.from} text={text} />,
          to: (text) => <Named slug={slugs.to} text={text} />
        },
        words.vars
      )}
      {!activity && words.extra && `, ${words.extra}`}
    </>
  );
};

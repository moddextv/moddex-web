'use client';

import { Translator } from '@/i18n/translate';
import { useT } from '@/i18n/context';
import { FC, useState } from 'react';

import { Image } from '@/components/UI/Image';
import { flagAccountAsBot, unflagAccountAsBot } from '@/actions/bots';
import { makeAdmin, removeAdmin } from '@/actions/admins';
import { grantUserBadge, revokeUserBadge } from '@/actions/badges';
import type { Badge, BadgeCatalogueEntry } from '@/misc/badges';
import { SOURCES, kindOf, wears } from './badgeRouting';

// admin and bot are not the generic endpoint's to write
const write = async (badge: string, userId: string, on: boolean) => {
  const kind = kindOf(badge);

  if (kind === 'admins') return on ? makeAdmin(userId) : removeAdmin(userId);
  if (kind === 'bots') return on ? flagAccountAsBot(userId) : unflagAccountAsBot(userId);

  return on ? grantUserBadge(userId, badge) : revokeUserBadge(userId, badge);
};

const Face: FC<{ badge: BadgeCatalogueEntry; on: boolean; note: string | null; t: Translator }> = ({
  badge,
  on,
  note,
  t
}) => (
  <>
    <Image
      src={badge.images.icon.svg}
      alt={t('badges.alt', { name: badge.name })}
      width={20}
      height={20}
      radius="sm"
    />

    <span className="min-w-0 flex-1">
      <span className={on ? 'text-ui font-bold block truncate' : 'text-ui block truncate'}>
        {badge.name}
      </span>
      {note ? <span className="text-micro text-primary-400 block truncate">{note}</span> : null}
    </span>
  </>
);

// a flag on the account: state, not a switch nobody can move
const Owned: FC<{
  badge: BadgeCatalogueEntry;
  on: boolean;
  note: string | null;
  t: Translator;
}> = ({ badge, on, note, t }) => (
  <div className="badge-row is-owned">
    <Face badge={badge} on={on} note={note} t={t} />
    <span className={on ? 'text-ui text-primary-200' : 'text-ui text-primary-400'}>
      {on ? t('roleCheck.held') : '·'}
    </span>
  </div>
);

const Switch: FC<{
  badge: BadgeCatalogueEntry;
  on: boolean;
  locked: boolean;
  note: string | null;
  busy: boolean;
  t: Translator;
  onChange: (on: boolean) => void;
}> = ({ badge, on, locked, note, busy, t, onChange }) => (
  <label className={`badge-row${locked ? ' is-owned' : ''}`}>
    <Face badge={badge} on={on} note={locked ? t('dash.badge.owner') : note} t={t} />

    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={badge.name}
      data-on={on}
      disabled={locked || busy}
      onClick={() => onChange(!on)}
      className="toggle cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span />
    </button>
  </label>
);

export const BadgeSwitches: FC<{
  catalogue: BadgeCatalogueEntry[];
  ownerId?: string;
  userId: string;
  badges: Badge[];
}> = ({ catalogue, ownerId, userId, badges: first }) => {
  const t = useT();
  const [badges, setBadges] = useState(first);
  const [busy, setBusy] = useState('');

  const toggle = async (badge: string, on: boolean) => {
    setBusy(badge);

    const result = await write(badge, userId, on);

    if (result.ok) {
      const granted = catalogue.find((one) => one.name === badge);
      setBadges(
        on && granted
          ? [
              ...badges,
              { id: 0, slug: granted.slug, name: granted.name, svg: granted.images.icon.svg }
            ]
          : badges.filter((one) => one.name !== badge)
      );
    }

    setBusy('');
  };

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {catalogue.map((badge) => {
        const kind = kindOf(badge.name);
        const on = wears(badges, badge.name);

        if (kind === 'flag')
          return (
            <Owned
              key={badge.slug}
              badge={badge}
              on={on}
              note={SOURCES[badge.name] ?? null}
              t={t}
            />
          );

        return (
          <Switch
            key={badge.slug}
            badge={badge}
            on={on}
            locked={kind === 'admins' && !!ownerId && userId === ownerId}
            note={SOURCES[badge.name] ?? null}
            busy={busy === badge.name}
            t={t}
            onChange={(next: boolean) => void toggle(badge.name, next)}
          />
        );
      })}
    </div>
  );
};

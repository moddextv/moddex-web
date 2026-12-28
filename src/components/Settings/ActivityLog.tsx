'use client';

import clsx from 'clsx';
import { FC, useState } from 'react';

import { moreActivity } from '@/actions/settings';
import { Sign, signOf } from '@/components/AuditRows';
import { badgeSrc } from '@/components/ChatBadgePicker';
import { ChevronDownIcon } from '@/components/Icons';
import { Reveal } from '@/components/UI/Accordion';
import { Avatar } from '@/components/UI/Avatar';
import { LocaleLink } from '@/components/UI/LocaleLink';
import { config } from '@/config';
import { useZone } from '@/hooks/useZone';
import { useT } from '@/i18n/context';
import { formatters, type Formatters } from '@/i18n/format';
import { localeTag } from '@/i18n/locales';
import type { AuditEntry } from '@/utils/api/moddex/admin';
import type { ActivityPage } from '@/utils/api/moddex/me';
import { foldAudit } from '@/utils/auditFold';
import { activityNote, activityText } from '@/utils/auditText';
import { AuditSentence } from '@/components/AuditSentence';

type Names = Record<string, string>;

const SLUG_KEYS = ['to', 'from', 'badge', 'design', 'slug', 'badges', 'designs'];

// badges by the name the shop gives them, not by slug
const withNames = (row: AuditEntry, names: Names): AuditEntry => {
  const nameOf = (value: unknown) => (typeof value === 'string' && names[value]) || value;
  const data = Object.entries(row.data ?? {}).map(([key, value]) => [
    key,
    !SLUG_KEYS.includes(key) ? value : Array.isArray(value) ? value.map(nameOf) : nameOf(value)
  ]);
  return { ...row, data: Object.fromEntries(data) };
};

const badgeOf = ({ data }: AuditEntry, names: Names) =>
  [data?.badge, data?.design, data?.slug, data?.to, data?.designs, data?.badges]
    .flat()
    .find((slug): slug is string => typeof slug === 'string' && slug in names);

const Tile: FC<{ row: AuditEntry; names: Names }> = ({ row, names }) => {
  const [broken, setBroken] = useState(false);
  const badge = badgeOf(row, names);

  if (!badge || broken) {
    return (
      <span className={clsx('act-sign', `is-${signOf(row)}`)}>
        <Sign row={row} />
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={badgeSrc(badge, false, 36)}
      alt=""
      aria-hidden="true"
      width={36}
      height={36}
      onError={() => setBroken(true)}
    />
  );
};

const Actor: FC<{ row: AuditEntry }> = ({ row: { actor, event } }) => {
  const t = useT();

  if (!actor?.login) {
    return (
      <span>{event === 'giftReceived' ? t('settings.activity.anonymous') : config.brand.name}</span>
    );
  }

  const name = actor.name || actor.login;
  return (
    <LocaleLink href={`/user/${actor.login}`} className="inline-flex items-center gap-1.5">
      <Avatar src={actor.avatar} name={name} size={16} />
      <span className="hover:underline">{name}</span>
    </LocaleLink>
  );
};

const Entry: FC<{ rows: AuditEntry[]; names: Names; me: string; when: Formatters }> = ({
  rows,
  names,
  me,
  when
}) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [first] = rows;
  if (!first) return null;

  const worded = withNames(first, names);
  const text = activityText(t, worded);
  const note = activityNote(t, worded);
  const someoneElse = first.actor?.id !== me;

  return (
    <>
      <div className="act-row">
        <Tile row={first} names={names} />

        <div className="min-w-0">
          {rows.length === 1 ? (
            <p className="font-semibold break-words">
              <AuditSentence row={worded} raw={first} activity />
            </p>
          ) : (
            <button
              type="button"
              className="audit-fold font-semibold"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <span className="min-w-0 break-words">{text}</span>
              <span className="text-ui tabular text-primary-400">×{rows.length}</span>
              <ChevronDownIcon size={14} color="text-primary-400" />
            </button>
          )}

          {(someoneElse || note) && (
            <div className="act-by">
              {someoneElse && <Actor row={first} />}
              {note && <span className="act-note">{note}</span>}
            </div>
          )}
        </div>

        <span className="text-ui text-primary-400 tabular whitespace-nowrap">
          {when.clock(first.createdAt)}
        </span>
      </div>

      <Reveal open={open}>
        <p className="act-times tabular">
          {rows.map((row) => when.clock(row.createdAt)).join(', ')}
        </p>
      </Reveal>
    </>
  );
};

export const ActivityLog: FC<{ initial: ActivityPage; names: Names; me: string }> = ({
  initial,
  names,
  me
}) => {
  const t = useT();
  const zone = useZone();
  const when = formatters(localeTag(t.locale), zone);
  const [page, setPage] = useState(initial);
  const [items, setItems] = useState(initial.items);
  const [busy, setBusy] = useState(false);

  const more = async () => {
    if (!page.cursor) return;

    setBusy(true);
    const next = await moreActivity(page.cursor);
    setBusy(false);

    if (!next.ok) return;

    setItems([...items, ...next.data.items]);
    setPage(next.data);
  };

  if (!items.length) {
    return <p className="text-ui text-primary-300 px-4 pb-4">{t('settings.activity.empty')}</p>;
  }

  const days = foldAudit(
    items.map((item) => ({ ...item, message: '', subject: null })),
    zone
  );

  return (
    <>
      <div className="rows">
        {days.map(({ day, at, folds }) => (
          <section key={folds[0]?.key ?? day}>
            <h2 className="audit-day">{when.dateLong(at)}</h2>
            {folds.map((fold) => (
              <Entry key={fold.key} rows={fold.rows} names={names} me={me} when={when} />
            ))}
          </section>
        ))}
      </div>

      {page.hasMore && (
        <div className="px-4 py-4">
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => void more()}
            disabled={busy}
          >
            {busy ? t('dash.loading') : t('dash.loadMore')}
          </button>
        </div>
      )}
    </>
  );
};

'use client';

import { FC, useState } from 'react';

import { Empty, Person, Pill } from '@/components/Dashboard/kit';
import { SearchIcon } from '@/components/Icons';
import { useT } from '@/i18n/context';
import type { MemberEntry } from '@/utils/api/moddex/admin';

// typing filters what is loaded, enter opens the exact login on the server
export const MembersList: FC<{ items: MemberEntry[]; byFirst: boolean; asked?: string }> = ({
  items,
  byFirst,
  asked
}) => {
  const t = useT();
  const [query, setQuery] = useState(asked ?? '');
  const needle = query.trim().replace(/^@/, '').toLowerCase();
  const shown = needle
    ? items.filter(
        (member) =>
          member.login?.includes(needle) || member.displayName?.toLowerCase().includes(needle)
      )
    : items;

  return (
    <>
      <form method="get" className="flex flex-wrap items-center gap-3 pb-4">
        <label className="search search-md w-full sm:w-80">
          <SearchIcon size={16} color="text-primary-400" />
          <input
            name="login"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('dash.twitchLogin')}
            aria-label={t('dash.twitchLogin')}
            autoComplete="off"
            autoFocus
          />
        </label>
        {needle && (
          <button type="submit" className="btn btn-soft">
            {t('dash.members.open')}
          </button>
        )}
      </form>

      {shown.length === 0 ? (
        <Empty>{needle ? t('dash.members.noMatch') : t('dash.members.none')}</Empty>
      ) : (
        <ul className="dash-list">
          {shown.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center justify-between gap-3">
              <Person person={member} />
              <span className="flex flex-wrap items-center gap-3 sm:gap-5 text-ui">
                {member.patron && <Pill tone="good">{t('dash.ov.patron')}</Pill>}
                {member.paidCents > 0 && (
                  <span className="tabular text-primary-300">
                    {t.money(member.paidCents, 'USD')}
                  </span>
                )}
                <span className="text-micro text-primary-400 hidden md:inline tabular">
                  {t('dash.members.logins', { count: member.logins })}
                </span>
                <span className="text-micro text-primary-400 tabular w-28 text-right">
                  {t.ago(byFirst ? member.firstAt : member.lastAt)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

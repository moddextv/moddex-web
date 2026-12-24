'use client';

import { useI18n } from '@/i18n/context';
import { FC, FormEvent, useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import clsx from 'clsx';

import { Person } from '@/components/Dashboard/kit';
import { ConfirmButton } from '@/components/Dashboard/Confirm';
import { SearchIcon } from '@/components/Icons';
import { flagAccountAsBot, listBots, unflagAccountAsBot } from '@/actions/bots';
import { makeAdmin, removeAdmin } from '@/actions/admins';
import {
  grantUserBadge,
  listBadgeCounts,
  listBadgeHolders,
  revokeUserBadge
} from '@/actions/badges';
import { fetchMember } from '@/actions/dashboard';
import type { BadgeCatalogueEntry } from '@/misc/badges';
import type { ActionResult } from '@/actions/result';
import { toBotRow, toHolderRow, visibleRows, type Row } from './accounts';
import { kindOf, listsHolders } from './badgeRouting';

const managed = (badge: BadgeCatalogueEntry) =>
  !badge.variantOf && !badge.staticOf && badge.priceCents === null;

export const BadgeManager: FC<{
  catalogue: BadgeCatalogueEntry[];
  counts: Record<string, number | null>;
  initial?: string;
}> = ({ catalogue, counts: initialCounts, initial }) => {
  const { t } = useI18n();
  const badges = useMemo(() => catalogue.filter(managed), [catalogue]);
  const [counts, setCounts] = useState(initialCounts);
  const [selected, setSelected] = useState(
    badges.find((one) => one.slug === initial)?.name ?? badges[0]?.name ?? ''
  );
  const [rows, setRows] = useState<Row[] | null>(null);
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [login, setLogin] = useState('');
  const [problem, setProblem] = useState('');
  const [pending, start] = useTransition();

  const badge = badges.find((one) => one.name === selected) ?? null;
  const kind = kindOf(selected);
  const readOnly = kind === 'flag';
  const listed = !readOnly || listsHolders(selected);

  const load = useCallback(async (name: string) => {
    const which = kindOf(name);
    if (which === 'flag' && !listsHolders(name)) return [];
    if (which === 'bots') {
      const result = await listBots();
      return result.ok ? result.data.map(toBotRow) : [];
    }
    const result = await listBadgeHolders(name);
    return result.ok ? result.data.map(toHolderRow) : [];
  }, []);

  useEffect(() => {
    let live = true;
    void load(selected).then((next) => {
      if (live) setRows(next);
    });
    return () => {
      live = false;
    };
  }, [selected, load]);

  const reload = async () => {
    setRows(await load(selected));
    const fresh = await listBadgeCounts();
    if (fresh.ok) setCounts(fresh.data.counts);
  };

  const write = (work: () => Promise<ActionResult<unknown> | null>) =>
    start(async () => {
      setProblem('');
      const result = await work();
      if (result && !result.ok) return setProblem(result.error);
      await reload();
    });

  const add = (event: FormEvent) => {
    event.preventDefault();
    const wanted = login.trim();
    if (!wanted) return;
    write(async () => {
      const member = await fetchMember(wanted);
      if (!member.ok) return member;
      if (!member.data) {
        setProblem(t('dash.noAccountCalled', { login: wanted }));
        return null;
      }
      const id = member.data.user.id;
      const result =
        kind === 'admins'
          ? await makeAdmin(id)
          : kind === 'bots'
            ? await flagAccountAsBot(id)
            : await grantUserBadge(id, selected);
      if (result.ok) setLogin('');
      return result;
    });
  };

  const take = (userId: string) =>
    write(() =>
      kind === 'admins'
        ? removeAdmin(userId)
        : kind === 'bots'
          ? unflagAccountAsBot(userId)
          : revokeUserBadge(userId, selected)
    );

  const pick = (name: string) => {
    const slug = badges.find((one) => one.name === name)?.slug;
    if (slug) {
      const url = new URL(window.location.href);
      url.searchParams.set('badge', slug);
      window.history.replaceState(null, '', url);
    }
    setSelected(name);
    setRows(null);
    setQuery('');
    setShowAll(false);
    setProblem('');
  };

  const exportCsv = () => {
    const cell = (value: string | null) => `"${(value ?? '').replace(/"/g, '""')}"`;
    const lines = [
      ['id', 'login', 'name', 'by', 'at'].join(','),
      ...all.map((row) =>
        [row.userId, row.login, row.name, row.byLogin, row.at].map(cell).join(',')
      )
    ];
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    link.download = `${badge?.slug ?? 'badge'}-holders.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const term = query.trim().toLowerCase();
  const all = rows ?? [];
  const matched = visibleRows(all, term, true);
  const shown = visibleRows(all, term, showAll);
  const count = counts[selected];

  const own = badges.filter((one) => kindOf(one.name) !== 'flag');
  const flags = badges.filter((one) => kindOf(one.name) === 'flag');

  const entry = (one: BadgeCatalogueEntry) => (
    <li key={one.slug}>
      <button
        type="button"
        aria-current={one.name === selected ? 'true' : undefined}
        className="bm-entry"
        onClick={() => pick(one.name)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={one.images.icon.svg} alt="" aria-hidden="true" width={22} height={22} />
        <span className="capitalize truncate">{one.name}</span>
        <span className="bm-count tabular">
          {counts[one.name] == null ? '·' : t.number(counts[one.name] as number)}
        </span>
      </button>
    </li>
  );

  return (
    <div className="bm">
      <nav className="bm-nav">
        <ul>{own.map(entry)}</ul>
        <ul>{flags.map(entry)}</ul>
      </nav>

      {badge && (
        <section className="min-w-0">
          <div className="bm-head">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={badge.images.icon.svg} alt="" aria-hidden="true" width={40} height={40} />
            <div className="min-w-0">
              <h2 className="text-h3 font-bold capitalize truncate">{badge.name}</h2>
              <p className="text-ui text-primary-400 tabular">
                {count == null ? '·' : t.number(count)}
              </p>
            </div>

            <div className="bm-tools">
              {listed && all.length > 0 && (
                <button type="button" className="btn btn-ghost" onClick={exportCsv}>
                  {t('dash.badge.csv')}
                </button>
              )}
              {listed && all.length > 10 && (
                <label className="search search-md w-48">
                  <SearchIcon size={16} color="text-primary-400" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t('dash.badge.filter', { name: selected })}
                    aria-label={t('dash.badge.filter', { name: selected })}
                    autoComplete="off"
                  />
                </label>
              )}
              {!readOnly && (
                <form onSubmit={add} className="flex gap-2">
                  <label className="search search-md w-48">
                    <input
                      value={login}
                      onChange={(event) => setLogin(event.target.value)}
                      placeholder={t('dash.twitchLogin')}
                      aria-label={t('dash.twitchLogin')}
                      autoComplete="off"
                    />
                  </label>
                  <button type="submit" className="btn" disabled={pending || !login.trim()}>
                    {t('dash.badge.add')}
                  </button>
                </form>
              )}
            </div>
          </div>

          {problem && <p className="text-ui text-vip pt-3">{problem}</p>}

          {listed &&
            (rows === null ? (
              <ul className="bm-rows" aria-busy="true" aria-label={t('dash.loading')}>
                {Array.from({ length: 6 }, (_, index) => (
                  <li key={index} className="bm-row">
                    <span className="flex items-center gap-2.5">
                      <span className="skeleton w-7 h-7 rounded-full" />
                      <span className="skeleton h-3.5 w-28" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : all.length === 0 ? (
              <p className="text-ui text-primary-400 py-8">{t('dash.patrons.none')}</p>
            ) : (
              <ul className={clsx('bm-rows', pending && 'opacity-60')}>
                {shown.map((row) => (
                  <li key={row.userId} className="bm-row">
                    <span className="min-w-0">
                      <Person
                        person={{
                          id: row.userId,
                          login: row.login,
                          displayName: row.name,
                          avatar: row.avatar
                        }}
                        fallback={row.userId}
                      />
                    </span>
                    <span className="text-ui text-primary-400 truncate">{row.byLogin ?? ''}</span>
                    <span className="text-ui text-primary-400 tabular">
                      {row.at ? t.date(row.at) : ''}
                    </span>
                    <span className="justify-self-end">
                      {readOnly ? null : row.owner ? (
                        <span className="text-micro text-mod">{t('dash.badge.owner')}</span>
                      ) : (
                        <ConfirmButton
                          className="!h-8 !px-2"
                          disabled={pending}
                          onConfirm={() => take(row.userId)}
                        >
                          {t('common.remove')}
                        </ConfirmButton>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            ))}

          {listed && matched.length > shown.length && (
            <button type="button" className="btn btn-ghost mt-3" onClick={() => setShowAll(true)}>
              {t('dash.badge.showAll', { count: matched.length })}
            </button>
          )}
        </section>
      )}
    </div>
  );
};

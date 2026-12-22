'use client';

import { FC, FormEvent, useState, useTransition } from 'react';
import clsx from 'clsx';

import { ConfirmDialog } from '@/components/UI/ConfirmDialog';
import { CopyButton } from '@/components/UI/CopyButton';
import {
  grantPatronTime,
  listCodeBatches,
  listPatronGrants,
  makeCodeBatch,
  stopCodeBatch,
  takeBackPatronGrant,
  listRedemptions,
  takeBackRedemption
} from '@/actions/codes';
import { useI18n } from '@/i18n/context';
import type { CodeBatch, PatronGrant, Redemption } from '@/utils/api/moddex/admin';

interface Design {
  slug: string;
  name: string;
}

interface CodesProps {
  batches: CodeBatch[];
  grants: PatronGrant[];
  designs: Design[];
  origin: string;
}

type Asked =
  | { kind: 'batch'; batch: CodeBatch }
  | { kind: 'grant'; grant: PatronGrant }
  | { kind: 'redemption'; batch: CodeBatch; one: Redemption };

const status = (batch: CodeBatch, now: number) => {
  if (batch.disabledAt) return 'disabled';
  if (batch.expiresAt && Date.parse(batch.expiresAt) <= now) return 'expired';
  if (batch.startsAt && Date.parse(batch.startsAt) > now) return 'scheduled';
  if (batch.uses >= batch.codes * batch.usesPerCode) return 'usedUp';
  return 'active';
};

const csv = (codes: string[]) => `code\n${codes.join('\n')}\n`;

export const Codes: FC<CodesProps> = ({ batches: first, grants: firstGrants, designs, origin }) => {
  const { t } = useI18n();
  const [batches, setBatches] = useState(first);
  const [grants, setGrants] = useState(firstGrants);
  const [pending, start] = useTransition();
  const [problem, setProblem] = useState('');
  const [minted, setMinted] = useState<{ name: string; codes: string[] } | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [openBatch, setOpenBatch] = useState<number | null>(null);
  const [redeemed, setRedeemed] = useState<Redemption[] | null>(null);

  const loadRedeemed = async (batchId: number) => {
    const result = await listRedemptions(batchId);
    if (!result.ok) return setProblem(t('dash.codes.loadFailed'));
    setRedeemed(result.data.items);
  };

  const toggleRedeemed = (batchId: number) => {
    if (openBatch === batchId) return setOpenBatch(null);
    setOpenBatch(batchId);
    setRedeemed(null);
    start(() => loadRedeemed(batchId));
  };

  const [name, setName] = useState('');
  const [kind, setKind] = useState<'gift' | 'trial'>('gift');
  const [days, setDays] = useState('30');
  const [picked, setPicked] = useState<string[]>([]);
  const [count, setCount] = useState('1');
  const [custom, setCustom] = useState('');
  const [uses, setUses] = useState('1');
  const [startsAt, setStartsAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  const [login, setLogin] = useState('');
  const [grantDays, setGrantDays] = useState('30');
  const [reason, setReason] = useState('');
  const [granted, setGranted] = useState('');
  const [grantProblem, setGrantProblem] = useState('');

  const now = Date.now();
  const nameOf = (slug: string) => designs.find((one) => one.slug === slug)?.name ?? slug;

  const reload = async () => {
    const [nextBatches, nextGrants] = await Promise.all([listCodeBatches(), listPatronGrants()]);
    if (nextBatches.ok) setBatches(nextBatches.data.items);
    if (nextGrants.ok) setGrants(nextGrants.data.items);
  };

  const create = (event: FormEvent) => {
    event.preventDefault();
    start(async () => {
      setProblem('');
      const result = await makeCodeBatch({
        name: name.trim(),
        kind,
        patronDays: days.trim() ? Number(days) : null,
        badges: picked,
        count: custom.trim() ? 1 : Number(count),
        custom: custom.trim() || null,
        usesPerCode: Number(uses),
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null
      });

      if (!result.ok) {
        return setProblem(
          result.code === 'code taken' ? t('dash.codes.taken') : t('dash.codes.createFailed')
        );
      }

      setMinted({ name: name.trim(), codes: result.data.codes });
      setName('');
      setCustom('');
      setPicked([]);
      await reload();
    });
  };

  const grant = (event: FormEvent) => {
    event.preventDefault();
    start(async () => {
      setGrantProblem('');
      setGranted('');
      const who = login.trim().replace(/^@/, '');
      const result = await grantPatronTime(who, Number(grantDays), reason.trim());

      if (!result.ok) return setGrantProblem(t('dash.patron.failed'));
      if ('unknown' in result.data)
        return setGrantProblem(t('dash.noAccountCalled', { login: who }));

      setGranted(t('dash.patron.granted', { login: who, date: t.date(result.data.until) }));
      setLogin('');
      setReason('');
      await reload();
    });
  };

  const confirm = () =>
    start(async () => {
      if (!asked) return;
      setProblem('');
      const result =
        asked.kind === 'batch'
          ? await stopCodeBatch(asked.batch.id)
          : asked.kind === 'redemption'
            ? await takeBackRedemption(asked.batch.id, asked.one.userId)
            : await takeBackPatronGrant(asked.grant.id);
      setAsked(null);

      if (!result.ok) {
        if (asked.kind === 'batch') return setProblem(t('dash.codes.disableFailed'));
        if (asked.kind === 'redemption') return setProblem(t('dash.codes.takeBackFailed'));
        return setGrantProblem(t('dash.patron.takeBackFailed'));
      }

      if (asked.kind === 'redemption') await loadRedeemed(asked.batch.id);
      await reload();
    });

  const download = (codes: string[], file: string) => {
    const url = URL.createObjectURL(new Blob([csv(codes)], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${file.replace(/[^a-z0-9-]+/gi, '-').toLowerCase() || 'codes'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const field = 'search search-md w-full';
  const shortLink = (code: string) => [origin, 'redeem', code].join('/');

  return (
    <div className="flex flex-col gap-6">
      <div className="panel">
        <h2 className="text-h2 mb-2">{t('dash.codes.heading')}</h2>
        <p className="text-read text-primary-300 max-w-prose mb-6">{t('dash.codes.blurb')}</p>

        <form onSubmit={create} className="grid gap-4 sm:grid-cols-2 mb-6">
          <label className="flex flex-col gap-1.5">
            <span className="text-meta text-primary-400">{t('dash.codes.name')}</span>
            <span className={field}>
              <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            </span>
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-meta text-primary-400">{t('dash.codes.kind')}</span>
            <div className="flex gap-2">
              {(['gift', 'trial'] as const).map((one) => (
                <button
                  key={one}
                  type="button"
                  onClick={() => setKind(one)}
                  className={clsx('option', kind === one && 'is-active')}
                >
                  {t(`dash.codes.${one}`)}
                </button>
              ))}
            </div>
            <span className="text-micro text-primary-400">
              {t(kind === 'gift' ? 'dash.codes.giftHint' : 'dash.codes.trialHint')}
            </span>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-meta text-primary-400">{t('dash.codes.daysLabel')}</span>
            <span className={field}>
              <input
                value={days}
                inputMode="numeric"
                onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))}
              />
            </span>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-meta text-primary-400">{t('dash.codes.uses')}</span>
            <span className={field}>
              <input
                value={uses}
                inputMode="numeric"
                onChange={(e) => setUses(e.target.value.replace(/\D/g, ''))}
              />
            </span>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-meta text-primary-400">{t('dash.codes.count')}</span>
            <span className={field}>
              <input
                value={custom.trim() ? '1' : count}
                disabled={Boolean(custom.trim())}
                inputMode="numeric"
                onChange={(e) => setCount(e.target.value.replace(/\D/g, ''))}
              />
            </span>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-meta text-primary-400">{t('dash.codes.custom')}</span>
            <span className={field}>
              <input
                value={custom}
                maxLength={32}
                onChange={(e) => setCustom(e.target.value.toUpperCase())}
              />
            </span>
            <span className="text-micro text-primary-400">{t('dash.codes.customHint')}</span>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-meta text-primary-400">{t('dash.codes.starts')}</span>
            <span className={field}>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </span>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-meta text-primary-400">{t('dash.codes.expires')}</span>
            <span className={field}>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </span>
          </label>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-meta text-primary-400">{t('dash.codes.badges')}</span>
            <div className="flex flex-wrap gap-2">
              {designs.map((design) => {
                const on = picked.includes(design.slug);

                return (
                  <button
                    key={design.slug}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setPicked((list) =>
                        on ? list.filter((slug) => slug !== design.slug) : [...list, design.slug]
                      )
                    }
                    className={clsx('option', on && 'is-active')}
                  >
                    {design.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <button
              className="btn"
              disabled={pending || !name.trim() || (!days.trim() && picked.length === 0)}
            >
              {t('dash.codes.create')}
            </button>
            {problem ? <p className="text-ui text-donator mt-3">{problem}</p> : null}
          </div>
        </form>

        {minted ? (
          <div className="rounded-lg border border-mod/40 bg-mod/5 p-4 mb-6">
            <div className="flex items-start justify-between gap-3 mb-3">
              <p className="text-ui text-primary-100">{t('dash.codes.shownOnce')}</p>
              <button
                className="btn btn-ghost shrink-0 -mt-2 -mr-2"
                onClick={() => setMinted(null)}
              >
                {t('dash.keys.hide')}
              </button>
            </div>
            <pre className="max-h-64 overflow-auto rounded-md border border-primary-700/70 bg-primary-900/60 px-3 py-2 mb-3">
              <code className="text-read tabular select-all">{minted.codes.join('\n')}</code>
            </pre>
            <div className="flex flex-wrap gap-2">
              <CopyButton value={minted.codes.join('\n')} label={t('dash.codes.copyAll')} />
              <button className="btn btn-soft" onClick={() => download(minted.codes, minted.name)}>
                {t('dash.codes.download')}
              </button>
              {minted.codes.length === 1 && (
                <CopyButton value={shortLink(minted.codes[0]!)} label={t('dash.codes.copyLink')} />
              )}
            </div>
          </div>
        ) : null}

        {batches.length === 0 ? (
          <p className="text-read text-primary-300">{t('dash.codes.none')}</p>
        ) : (
          <ul className="flex flex-col">
            {batches.map((batch) => {
              const state = status(batch, now);

              return (
                <li
                  key={batch.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-t border-primary-700/70 py-3"
                >
                  <span className="flex flex-col min-w-0">
                    <span className="text-base font-bold truncate">
                      {batch.name}{' '}
                      <span className="text-meta text-primary-400 font-normal">
                        {t(`dash.codes.status.${state}`)}
                      </span>
                    </span>
                    <span className="text-ui text-primary-400">
                      {[
                        t(`dash.codes.${batch.kind}`),
                        batch.patronDays
                          ? t('dash.codes.daysCount', { count: batch.patronDays })
                          : '',
                        batch.badges.map(nameOf).join(', '),
                        batch.hint
                          ? batch.hint.length > 4
                            ? batch.hint
                            : `…${batch.hint}`
                          : t('dash.codes.codesCount', { count: batch.codes }),
                        t('dash.codes.used', {
                          uses: t.number(batch.uses),
                          total: t.number(batch.codes * batch.usesPerCode)
                        }),
                        batch.expiresAt
                          ? t('dash.codes.until', { date: t.date(batch.expiresAt) })
                          : ''
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>

                  <span className="flex gap-2 shrink-0">
                    {batch.uses > 0 && (
                      <button
                        className="btn btn-ghost"
                        aria-expanded={openBatch === batch.id}
                        onClick={() => toggleRedeemed(batch.id)}
                      >
                        {openBatch === batch.id
                          ? t('dash.codes.hideRedeemed')
                          : t('dash.codes.whoRedeemed')}
                      </button>
                    )}
                    {!batch.disabledAt && (
                      <button
                        className="btn btn-ghost"
                        disabled={pending}
                        onClick={() => setAsked({ kind: 'batch', batch })}
                      >
                        {t('dash.codes.disable')}
                      </button>
                    )}
                  </span>

                  {openBatch === batch.id && (
                    <ul className="w-full flex flex-col pl-4 border-l border-primary-700/70">
                      {redeemed === null ? (
                        <li className="text-ui text-primary-400 py-2">{t('dash.loading')}</li>
                      ) : redeemed.length === 0 ? (
                        <li className="text-ui text-primary-400 py-2">
                          {t('dash.codes.noRedemptions')}
                        </li>
                      ) : (
                        redeemed.map((one) => (
                          <li
                            key={one.userId}
                            className={clsx(
                              'flex flex-wrap items-center justify-between gap-3 py-2',
                              one.revokedAt && 'opacity-60'
                            )}
                          >
                            <span className="flex flex-col min-w-0">
                              <span className="text-ui font-bold truncate">
                                {one.displayName ?? one.login ?? one.userId}
                              </span>
                              <span className="text-ui text-primary-400">
                                {[
                                  one.redeemedAt ? t.date(one.redeemedAt) : '',
                                  one.days ? t('dash.codes.daysCount', { count: one.days }) : '',
                                  one.badges.map(nameOf).join(', '),
                                  one.revokedAt ? t('dash.patron.revoked') : ''
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </span>
                            {!one.revokedAt && (
                              <button
                                className="btn btn-ghost shrink-0"
                                disabled={pending}
                                onClick={() => setAsked({ kind: 'redemption', batch, one })}
                              >
                                {t('dash.patron.takeBack')}
                              </button>
                            )}
                          </li>
                        ))
                      )}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="panel">
        <h2 className="text-h2 mb-2">{t('dash.patron.heading')}</h2>
        <p className="text-read text-primary-300 max-w-prose mb-6">{t('dash.patron.blurb')}</p>

        <form onSubmit={grant} className="flex flex-col sm:flex-row sm:items-end gap-3 mb-3">
          <label className="flex flex-col gap-1.5 sm:w-48">
            <span className="text-meta text-primary-400">{t('dash.twitchLogin')}</span>
            <span className={field}>
              <input value={login} maxLength={26} onChange={(e) => setLogin(e.target.value)} />
            </span>
          </label>
          <label className="flex flex-col gap-1.5 sm:w-24">
            <span className="text-meta text-primary-400">{t('dash.patron.days')}</span>
            <span className={field}>
              <input
                value={grantDays}
                inputMode="numeric"
                onChange={(e) => setGrantDays(e.target.value.replace(/\D/g, ''))}
              />
            </span>
          </label>
          <label className="flex flex-col gap-1.5 sm:flex-1">
            <span className="text-meta text-primary-400">{t('dash.patron.reason')}</span>
            <span className={field}>
              <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
            </span>
          </label>
          <button
            className="btn"
            disabled={pending || !login.trim() || !Number(grantDays) || !reason.trim()}
          >
            {t('dash.patron.grant')}
          </button>
        </form>
        <p className={clsx('text-ui mb-4 min-h-5', grantProblem ? 'text-donator' : 'text-mod')}>
          {grantProblem || granted}
        </p>

        {grants.length === 0 ? (
          <p className="text-read text-primary-300">{t('dash.patron.none')}</p>
        ) : (
          <ul className="flex flex-col">
            {grants.map((one) => (
              <li
                key={one.id}
                className={clsx(
                  'flex flex-wrap items-center justify-between gap-3 border-t border-primary-700/70 py-3',
                  one.revokedAt && 'opacity-50'
                )}
              >
                <span className="flex flex-col min-w-0">
                  <span className="text-base font-bold truncate">
                    {one.displayName ?? one.login ?? one.userId}{' '}
                    <span className="text-meta text-primary-400 font-normal">
                      {t('dash.codes.daysCount', { count: one.days })}
                    </span>
                  </span>
                  <span className="text-ui text-primary-400">
                    {[
                      one.source === 'code' ? t('dash.patron.viaCode') : one.reason,
                      one.createdAt ? t.date(one.createdAt) : '',
                      one.revokedAt ? t('dash.patron.revoked') : ''
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>

                {!one.revokedAt && one.source !== 'code' && (
                  <button
                    className="btn btn-ghost shrink-0"
                    disabled={pending}
                    onClick={() => setAsked({ kind: 'grant', grant: one })}
                  >
                    {t('dash.patron.takeBack')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={asked !== null}
        pending={pending}
        title={
          asked?.kind === 'grant'
            ? t('dash.patron.takeBackTitle')
            : asked?.kind === 'redemption'
              ? t('dash.codes.takeBackTitle')
              : t('dash.codes.disableTitle')
        }
        body={
          asked?.kind === 'grant'
            ? t('dash.patron.takeBackBody', {
                login: asked.grant.login ?? asked.grant.userId,
                count: asked.grant.days
              })
            : asked?.kind === 'redemption'
              ? t('dash.codes.takeBackBody', {
                  login: asked.one.displayName ?? asked.one.login ?? asked.one.userId
                })
              : t('dash.codes.disableBody', { name: asked?.batch.name ?? '' })
        }
        confirm={asked?.kind === 'batch' ? t('dash.codes.disable') : t('dash.patron.takeBack')}
        cancel={t('common.cancel')}
        onConfirm={confirm}
        onCancel={() => setAsked(null)}
      />
    </div>
  );
};

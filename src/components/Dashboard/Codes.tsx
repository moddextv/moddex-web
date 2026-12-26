'use client';

import { FC, FormEvent, useState, useTransition } from 'react';
import clsx from 'clsx';

import { Accordion, Reveal } from '@/components/UI/Accordion';
import { ConfirmDialog } from '@/components/UI/ConfirmDialog';
import { CopyButton } from '@/components/UI/CopyButton';
import {
  listCodeBatches,
  makeCodeBatch,
  stopCodeBatch,
  listRedemptions,
  takeBackRedemption
} from '@/actions/codes';
import { useI18n } from '@/i18n/context';
import { Pill } from '@/components/Dashboard/kit';
import type { CodeBatch, Redemption } from '@/utils/api/moddex/admin';

interface Design {
  slug: string;
  name: string;
}

interface CodesProps {
  batches: CodeBatch[];
  designs: Design[];
  origin: string;
}

type Asked =
  { kind: 'batch'; batch: CodeBatch } | { kind: 'redemption'; batch: CodeBatch; one: Redemption };

const status = (batch: CodeBatch, now: number) => {
  if (batch.disabledAt) return 'disabled';
  if (batch.expiresAt && Date.parse(batch.expiresAt) <= now) return 'expired';
  if (batch.startsAt && Date.parse(batch.startsAt) > now) return 'scheduled';
  if (batch.uses >= batch.codes * batch.usesPerCode) return 'usedUp';
  return 'active';
};

const csv = (codes: string[]) => `code\n${codes.join('\n')}\n`;

export const Codes: FC<CodesProps> = ({ batches: first, designs, origin }) => {
  const { t } = useI18n();
  const [batches, setBatches] = useState(first);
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
  const [creating, setCreating] = useState(false);

  const now = Date.now();
  const nameOf = (slug: string) => designs.find((one) => one.slug === slug)?.name ?? slug;

  const reload = async () => {
    const nextBatches = await listCodeBatches();
    if (nextBatches.ok) setBatches(nextBatches.data.items);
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
      setCreating(false);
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
          : await takeBackRedemption(asked.batch.id, asked.one.userId);
      setAsked(null);

      if (!result.ok) {
        if (asked.kind === 'batch') return setProblem(t('dash.codes.disableFailed'));
        return setProblem(t('dash.codes.takeBackFailed'));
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

  const section = 'flex flex-col gap-3 rounded-lg border border-primary-700/70 p-4';
  const label = 'text-meta text-primary-400';

  return (
    <div className="flex flex-col gap-6">
      <div className="panel">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-h3 font-bold">{t('dash.codes.heading')}</h2>
          </div>
          <button
            type="button"
            className={clsx('btn', creating && 'btn-soft')}
            aria-expanded={creating}
            onClick={() => setCreating(!creating)}
          >
            {creating ? t('dash.catalog.close') : t('dash.codes.newCode')}
          </button>
        </div>

        <Reveal open={creating}>
          <form onSubmit={create} className="flex flex-col gap-4 mb-6">
            <fieldset className={section}>
              <legend className="text-ui font-bold px-1">{t('dash.codes.whatTitle')}</legend>
              <div className="flex flex-col gap-1.5">
                <span className={label}>{t('dash.codes.daysLabel')}</span>
                <div className="flex flex-wrap items-center gap-2">
                  {['0', '7', '30', '90'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDays(preset === '0' ? '' : preset)}
                      className={clsx(
                        'option',
                        (preset === '0' ? !days : days === preset) && 'is-active'
                      )}
                    >
                      {preset === '0'
                        ? t('dash.codes.noDays')
                        : t('dash.codes.daysCount', { count: Number(preset) })}
                    </button>
                  ))}
                  <span className="search search-md w-24">
                    <input
                      value={days}
                      inputMode="numeric"
                      aria-label={t('dash.codes.daysLabel')}
                      onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))}
                    />
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className={label}>{t('dash.codes.badges')}</span>
                <div className="grid gap-2 grid-cols-2 sm:grid-cols-4 lg:grid-cols-6">
                  {designs.map((design) => {
                    const on = picked.includes(design.slug);

                    return (
                      <button
                        key={design.slug}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          setPicked((list) =>
                            on
                              ? list.filter((slug) => slug !== design.slug)
                              : [...list, design.slug]
                          )
                        }
                        className={clsx('dash-pick', on && 'is-active')}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/badges/${design.slug}/icon.svg`}
                          alt=""
                          aria-hidden="true"
                          width={22}
                          height={22}
                          className="h-[22px] w-[22px]"
                        />
                        <span className="truncate">{design.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </fieldset>

            <fieldset className={section}>
              <legend className="text-ui font-bold px-1">{t('dash.codes.howTitle')}</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className={label}>{t('dash.codes.name')}</span>
                  <span className={field}>
                    <input
                      value={name}
                      maxLength={80}
                      required
                      onChange={(e) => setName(e.target.value)}
                    />
                  </span>
                </label>
                <div className="flex flex-col gap-1.5">
                  <span className={label}>{t('dash.codes.kind')}</span>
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
                </div>
                <label className="flex flex-col gap-1.5">
                  <span className={label}>{t('dash.codes.count')}</span>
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
                  <span className={label}>{t('dash.codes.uses')}</span>
                  <span className={field}>
                    <input
                      value={uses}
                      inputMode="numeric"
                      onChange={(e) => setUses(e.target.value.replace(/\D/g, ''))}
                    />
                  </span>
                </label>
                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className={label}>{t('dash.codes.custom')}</span>
                  <span className={field}>
                    <input
                      value={custom}
                      maxLength={32}
                      onChange={(e) => setCustom(e.target.value.toUpperCase())}
                    />
                  </span>
                </label>
              </div>
            </fieldset>

            <Accordion
              className="rounded-lg border border-primary-700/70 p-4"
              headClass="font-bold"
              head={t('dash.codes.whenTitle')}
            >
              <div className="grid gap-4 sm:grid-cols-2 pt-2">
                <label className="flex flex-col gap-1.5">
                  <span className={label}>{t('dash.codes.starts')}</span>
                  <span className={field}>
                    <input
                      type="datetime-local"
                      value={startsAt}
                      onChange={(e) => setStartsAt(e.target.value)}
                    />
                  </span>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className={label}>{t('dash.codes.expires')}</span>
                  <span className={field}>
                    <input
                      type="datetime-local"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                    />
                  </span>
                </label>
              </div>
            </Accordion>

            <div className="flex flex-wrap items-center gap-3">
              <button
                className="btn"
                disabled={pending || !name.trim() || (!days.trim() && picked.length === 0)}
              >
                {t('dash.codes.create')}
              </button>
              {problem ? <p className="text-ui text-donator">{problem}</p> : null}
            </div>
          </form>
        </Reveal>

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
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="text-base font-bold truncate">{batch.name}</span>
                      <Pill
                        tone={
                          state === 'active' ? 'good' : state === 'scheduled' ? 'warn' : 'quiet'
                        }
                      >
                        {t(`dash.codes.status.${state}`)}
                      </Pill>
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

                  <Reveal open={openBatch === batch.id} className="w-full">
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
                  </Reveal>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={asked !== null}
        pending={pending}
        title={
          asked?.kind === 'redemption'
            ? t('dash.codes.takeBackTitle')
            : t('dash.codes.disableTitle')
        }
        body={
          asked?.kind === 'redemption'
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

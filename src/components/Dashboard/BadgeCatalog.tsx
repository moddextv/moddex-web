'use client';

import { FC, FormEvent, useState, useTransition } from 'react';
import clsx from 'clsx';

import { ConfirmDialog } from '@/components/UI/ConfirmDialog';
import {
  changeBadge,
  listAdminBadges,
  makeBadge,
  removeBadge,
  uploadBadgeFile
} from '@/actions/badgeAdmin';
import { useI18n } from '@/i18n/context';
import type { AdminBadge, BadgeChange, BadgeVisibility } from '@/utils/api/moddex/admin';

const VISIBILITIES: BadgeVisibility[] = ['public', 'private', 'draft'];
const FILTERS = ['shop', 'all', 'public', 'private', 'draft'] as const;
type Filter = (typeof FILTERS)[number];
const FILES = ['icon.svg', 'icon.png', '1x.webp', '2x.webp', '4x.webp'] as const;
const ACCEPT: Record<string, string> = {
  'icon.svg': 'image/svg+xml',
  'icon.png': 'image/png',
  '1x.webp': 'image/webp',
  '2x.webp': 'image/webp',
  '4x.webp': 'image/webp'
};

// datetime-local speaks the reader's clock, the api speaks ISO
const toLocal = (iso: string | null) => {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const fromLocal = (value: string) => (value ? new Date(value).toISOString() : null);
const dollars = (cents: number | null) => (cents === null ? '' : (cents / 100).toFixed(2));
const cents = (value: string) => (value.trim() ? Math.round(Number(value) * 100) : null);

const Preview: FC<{ slug: string; stamp: number }> = ({ slug, stamp }) => (
  <span className="flex items-center gap-2 shrink-0">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={`/badges/${slug}/icon.svg?v=${stamp}`}
      alt=""
      aria-hidden="true"
      width={32}
      height={32}
      className="h-8 w-8"
    />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={`/badges/${slug}/2x.webp?v=${stamp}`}
      alt=""
      aria-hidden="true"
      width={18}
      height={18}
      className="h-[18px] w-[18px]"
    />
  </span>
);

const Editor: FC<{
  badge: AdminBadge;
  onSaved: (badge: AdminBadge) => void;
  onProblem: (text: string) => void;
  onUploaded: () => void;
}> = ({ badge, onSaved, onProblem, onUploaded }) => {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [name, setName] = useState(badge.name);
  const [price, setPrice] = useState(dollars(badge.priceCents));
  const [from, setFrom] = useState(toLocal(badge.saleFrom));
  const [until, setUntil] = useState(toLocal(badge.saleUntil));
  const [order, setOrder] = useState(String(badge.order ?? ''));
  const field = 'search search-md w-full';

  const save = (event: FormEvent) => {
    event.preventDefault();
    const change: BadgeChange = {};
    if (name.trim() !== badge.name) change.name = name.trim();
    if (cents(price) !== badge.priceCents) change.priceCents = cents(price);
    if (fromLocal(from) !== badge.saleFrom) change.saleFrom = fromLocal(from);
    if (fromLocal(until) !== badge.saleUntil) change.saleUntil = fromLocal(until);
    if (order && Number(order) !== badge.order) change.order = Number(order);
    if (!Object.keys(change).length) return;
    start(async () => {
      const result = await changeBadge(badge.slug, change);
      if (!result.ok) return onProblem(result.error);
      onSaved(result.data);
    });
  };

  const upload = (slug: string, file: string, picked: File | undefined) => {
    if (!picked) return;
    const form = new FormData();
    form.set('slug', slug);
    form.set('name', file);
    form.set('file', picked);
    start(async () => {
      const result = await uploadBadgeFile(form);
      if (!result.ok) return onProblem(result.error);
      onUploaded();
    });
  };

  const slots = (slug: string, have: string[], title: string) => (
    <div className="flex flex-col gap-2">
      <span className="text-meta text-primary-400">{title}</span>
      <div className="grid gap-2 sm:grid-cols-5">
        {FILES.map((file) => (
          <label key={file} className="panel !p-2 flex flex-col gap-1 cursor-pointer">
            <span className="text-micro tabular">
              {file} {have.includes(file) ? '✓' : ''}
            </span>
            <input
              type="file"
              accept={ACCEPT[file]}
              disabled={pending}
              className="text-micro w-full"
              onChange={(event) => upload(slug, file, event.target.files?.[0])}
            />
          </label>
        ))}
      </div>
    </div>
  );

  return (
    <div className="mt-4 flex flex-col gap-4 border-t border-primary-800 pt-4">
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-5">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-meta text-primary-400">{t('dash.catalog.name')}</span>
          <span className={field}>
            <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </span>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-meta text-primary-400">{t('dash.catalog.price')}</span>
          <span className={field}>
            <input
              inputMode="decimal"
              value={price}
              placeholder={t('dash.catalog.notForSale')}
              onChange={(e) => setPrice(e.target.value)}
            />
          </span>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-meta text-primary-400">{t('dash.catalog.order')}</span>
          <span className={field}>
            <input inputMode="numeric" value={order} onChange={(e) => setOrder(e.target.value)} />
          </span>
        </label>
        <div className="flex items-end">
          <button type="submit" disabled={pending} className="btn w-full">
            {t('dash.catalog.save')}
          </button>
        </div>
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-meta text-primary-400">{t('dash.catalog.saleFrom')}</span>
          <span className={field}>
            <input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
          </span>
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-meta text-primary-400">{t('dash.catalog.saleUntil')}</span>
          <span className={field}>
            <input type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} />
          </span>
        </label>
      </form>

      {slots(badge.slug, badge.files, t('dash.catalog.files'))}
      {badge.twin && slots(badge.twin, [], t('dash.catalog.twinFiles'))}
      <p className="text-micro text-primary-400">{t('dash.catalog.filesHint')}</p>
    </div>
  );
};

export const BadgeCatalog: FC<{ badges: AdminBadge[] }> = ({ badges: first }) => {
  const { t } = useI18n();
  const [badges, setBadges] = useState(first);
  const [filter, setFilter] = useState<Filter>('shop');
  const [open, setOpen] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const [asked, setAsked] = useState<AdminBadge | null>(null);
  const [stamp, setStamp] = useState(0);
  const [pending, start] = useTransition();
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('3.99');
  const [animated, setAnimated] = useState(true);
  const field = 'search search-md w-full';

  const replace = (badge: AdminBadge) =>
    setBadges((all) => all.map((one) => (one.slug === badge.slug ? badge : one)));

  const reload = async () => {
    const result = await listAdminBadges();
    if (result.ok) setBadges(result.data.items);
    setStamp(Date.now());
  };

  const show = (visibility: BadgeVisibility, badge: AdminBadge) =>
    start(async () => {
      setProblem('');
      const result = await changeBadge(badge.slug, { visibility });
      if (!result.ok) return setProblem(result.error);
      replace(result.data);
    });

  const create = (event: FormEvent) => {
    event.preventDefault();
    start(async () => {
      setProblem('');
      const result = await makeBadge({
        slug: slug.trim(),
        name: name.trim(),
        priceCents: cents(price),
        animated
      });
      if (!result.ok) return setProblem(result.error);
      setBadges((all) => [...all, result.data]);
      setOpen(result.data.slug);
      setFilter('draft');
      setSlug('');
      setName('');
    });
  };

  const shown = badges.filter((badge) =>
    filter === 'all'
      ? true
      : filter === 'shop'
        ? badge.priceCents !== null
        : badge.visibility === filter
  );
  const count = (one: Filter) =>
    badges.filter((badge) =>
      one === 'all' ? true : one === 'shop' ? badge.priceCents !== null : badge.visibility === one
    ).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="panel">
        <h2 className="text-h2 mb-2">{t('dash.catalog.heading')}</h2>
        <p className="text-read text-primary-300 max-w-prose mb-6">{t('dash.catalog.blurb')}</p>

        <form onSubmit={create} className="grid gap-3 sm:grid-cols-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-meta text-primary-400">{t('dash.catalog.slug')}</span>
            <span className={field}>
              <input
                value={slug}
                maxLength={40}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                required
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
              />
            </span>
          </label>
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-meta text-primary-400">{t('dash.catalog.name')}</span>
            <span className={field}>
              <input
                value={name}
                maxLength={60}
                required
                onChange={(e) => setName(e.target.value)}
              />
            </span>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-meta text-primary-400">{t('dash.catalog.price')}</span>
            <span className={field}>
              <input
                inputMode="decimal"
                value={price}
                placeholder={t('dash.catalog.notForSale')}
                onChange={(e) => setPrice(e.target.value)}
              />
            </span>
          </label>
          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-center gap-2 text-meta">
              <input
                type="checkbox"
                checked={animated}
                onChange={(e) => setAnimated(e.target.checked)}
              />
              {t('dash.catalog.animated')}
            </label>
            <button type="submit" disabled={pending} className="btn">
              {t('dash.catalog.create')}
            </button>
          </div>
        </form>
        {problem ? <p className="text-ui text-donator mt-4">{problem}</p> : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((one) => (
          <button
            key={one}
            type="button"
            onClick={() => setFilter(one)}
            className={clsx('option', filter === one && 'is-active')}
          >
            {t(
              one === 'public' || one === 'private'
                ? `dash.catalog.visibility.${one}`
                : `dash.catalog.filter.${one}`
            )}{' '}
            <span className="tabular opacity-60">{count(one)}</span>
          </button>
        ))}
      </div>

      <ul className="flex flex-col gap-3">
        {shown.map((badge) => (
          <li key={badge.slug} className="panel !p-4">
            <div className="flex flex-wrap items-center gap-4">
              <Preview slug={badge.slug} stamp={stamp} />
              <div className="min-w-0 flex-1">
                <p className="text-ui font-semibold leading-tight">{badge.name}</p>
                <p className="text-micro text-primary-400 tabular">
                  {badge.slug}
                  {' · '}
                  {badge.priceCents === null
                    ? t('dash.catalog.notForSale')
                    : t.money(badge.priceCents, 'USD')}
                  {' · '}
                  {t('dash.catalog.owners', { count: badge.owners })}
                  {' · '}
                  {t('dash.catalog.wearers', { count: badge.wearers })}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {VISIBILITIES.map((one) => (
                  <button
                    key={one}
                    type="button"
                    disabled={pending || badge.visibility === one}
                    onClick={() => show(one, badge)}
                    className={clsx('option !h-8', badge.visibility === one && 'is-active')}
                  >
                    {t(`dash.catalog.visibility.${one}`)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setOpen(open === badge.slug ? null : badge.slug)}
              >
                {t(open === badge.slug ? 'dash.catalog.close' : 'dash.catalog.edit')}
              </button>
              {badge.visibility === 'draft' && !badge.owners && !badge.wearers && (
                <button type="button" className="btn btn-ghost" onClick={() => setAsked(badge)}>
                  {t('dash.catalog.delete')}
                </button>
              )}
            </div>
            {open === badge.slug && (
              <Editor
                badge={badge}
                onSaved={(saved) => {
                  setProblem('');
                  replace(saved);
                }}
                onProblem={setProblem}
                onUploaded={() => start(reload)}
              />
            )}
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={asked !== null}
        title={t('dash.catalog.deleteTitle', { name: asked?.name ?? '' })}
        body={t('dash.catalog.deleteBody')}
        confirm={t('dash.catalog.delete')}
        cancel={t('common.cancel')}
        pending={pending}
        onCancel={() => setAsked(null)}
        onConfirm={() => {
          const badge = asked;
          setAsked(null);
          if (!badge) return;
          start(async () => {
            const result = await removeBadge(badge.slug);
            if (!result.ok) return setProblem(result.error);
            setBadges((all) => all.filter((one) => one.slug !== badge.slug));
          });
        }}
      />
    </div>
  );
};

'use client';

import { DragEvent, FC, FormEvent, useMemo, useState, useTransition } from 'react';
import clsx from 'clsx';

import { ConfirmDialog } from '@/components/UI/ConfirmDialog';
import { Select } from '@/components/UI/Select';
import { SearchIcon } from '@/components/Icons';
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
const FILTERS = ['shop', 'drops', 'all', 'public', 'private', 'draft'] as const;
type Filter = (typeof FILTERS)[number];
const FILES = ['icon.svg', 'icon.png', '1x.webp', '2x.webp', '4x.webp'] as const;
const ACCEPT: Record<string, string> = {
  'icon.svg': 'image/svg+xml',
  'icon.png': 'image/png',
  '1x.webp': 'image/webp',
  '2x.webp': 'image/webp',
  '4x.webp': 'image/webp'
};
const LADDER = [
  ['1x.webp', 18],
  ['2x.webp', 36],
  ['4x.webp', 72]
] as const;

// datetime-local speaks the reader's clock, the api speaks ISO
const toLocal = (iso: string | null) => {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const fromLocal = (value: string) => (value ? new Date(value).toISOString() : null);
const dollars = (cents: number | null) => (cents === null ? '' : (cents / 100).toFixed(2));
const cents = (value: string) => (value.trim() ? Math.round(Number(value) * 100) : null);
const fileUrl = (slug: string, file: string, stamp: number) => `/badges/${slug}/${file}?v=${stamp}`;

const Dot: FC<{ visibility: BadgeVisibility }> = ({ visibility }) => (
  <span className={clsx('dash-dot', `is-${visibility}`)} aria-hidden="true" />
);

const Drop: FC<{
  slug: string;
  file: string;
  present: boolean;
  stamp: number;
  disabled: boolean;
  onFile: (file: File) => void;
}> = ({ slug, file, present, stamp, disabled, onFile }) => {
  const [over, setOver] = useState(false);
  const [missing, setMissing] = useState(false);
  const dropped = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    const picked = event.dataTransfer.files[0];
    if (picked) onFile(picked);
  };

  return (
    <label
      className={clsx('badge-drop', over && 'is-over', !missing && 'has-file')}
      title={present ? file : undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={dropped}
    >
      {!missing ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={fileUrl(slug, file, stamp)}
          alt=""
          aria-hidden="true"
          width={36}
          height={36}
          className="h-9 w-9 object-contain"
          onError={() => setMissing(true)}
        />
      ) : (
        <span className="text-h3 leading-none">+</span>
      )}
      <span className="tabular">
        {file}
        {present && <span className="text-mod"> ●</span>}
      </span>
      <input
        type="file"
        accept={ACCEPT[file]}
        disabled={disabled}
        aria-label={file}
        onChange={(event) => {
          const picked = event.target.files?.[0];
          if (picked) onFile(picked);
          event.target.value = '';
        }}
      />
    </label>
  );
};

const Inspector: FC<{
  badge: AdminBadge;
  stamp: number;
  pending: boolean;
  onClose: () => void;
  onVisibility: (visibility: BadgeVisibility) => void;
  onSave: (change: BadgeChange) => void;
  onUpload: (slug: string, file: string, picked: File) => void;
  onDelete: () => void;
}> = ({ badge, stamp, pending, onClose, onVisibility, onSave, onUpload, onDelete }) => {
  const { t } = useI18n();
  const [name, setName] = useState(badge.name);
  const [price, setPrice] = useState(dollars(badge.priceCents));
  const [from, setFrom] = useState(toLocal(badge.saleFrom));
  const [until, setUntil] = useState(toLocal(badge.saleUntil));
  const [order, setOrder] = useState(String(badge.order ?? ''));
  const field = 'search search-md w-full';
  const has = (file: string) => badge.files.includes(file);

  const save = (event: FormEvent) => {
    event.preventDefault();
    const change: BadgeChange = {};
    if (name.trim() !== badge.name) change.name = name.trim();
    if (cents(price) !== badge.priceCents) change.priceCents = cents(price);
    if (fromLocal(from) !== badge.saleFrom) change.saleFrom = fromLocal(from);
    if (fromLocal(until) !== badge.saleUntil) change.saleUntil = fromLocal(until);
    if (order && Number(order) !== badge.order) change.order = Number(order);
    if (Object.keys(change).length) onSave(change);
  };

  return (
    <aside className="panel badge-panel enter flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-h3 font-bold truncate capitalize">{badge.name}</h2>
          <p className="text-micro text-primary-400 tabular">{badge.slug}</p>
        </div>
        <button type="button" className="btn btn-ghost !h-8" onClick={onClose}>
          {t('dash.catalog.close')}
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <div className="badge-ladder" aria-label={t('dash.catalog.sizes')}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={fileUrl(badge.slug, 'icon.svg', stamp)}
            alt=""
            aria-hidden="true"
            width={72}
            height={72}
            className="h-[72px] w-[72px] mr-2"
          />
          {LADDER.map(([file, px]) => (
            <span key={file}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fileUrl(badge.slug, file, stamp)}
                alt=""
                aria-hidden="true"
                width={px}
                height={px}
                style={{ width: px, height: px }}
              />
              <span className="tabular">{px}</span>
            </span>
          ))}
        </div>
        {(['is-dark', 'is-light'] as const).map((tone) => (
          <div key={tone} className={clsx('badge-chat', tone)} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fileUrl(badge.slug, '2x.webp', stamp)}
              alt=""
              aria-hidden="true"
              width={18}
              height={18}
              className="h-[18px] w-[18px]"
            />
            <b className="text-mod">moddex</b>
            <span>{t('dash.catalog.chatSample')}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={badge.visibility}
          label={t('dash.catalog.visibilityLabel')}
          disabled={pending}
          onChange={onVisibility}
          options={VISIBILITIES.map((one) => ({
            value: one,
            label: t(`dash.catalog.visibility.${one}`),
            lead: <Dot visibility={one} />
          }))}
        />
        <span className="text-micro text-primary-400">
          {t('dash.catalog.holders', { count: badge.holders })}
          {' · '}
          {t('dash.catalog.wearers', { count: badge.wearers })}
        </span>
      </div>

      <form onSubmit={save} className="grid gap-3 grid-cols-2">
        <label className="flex flex-col gap-1.5 col-span-2">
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
        <details className="col-span-2" open={Boolean(from || until)}>
          <summary className="text-meta text-primary-400 cursor-pointer">
            {t('dash.catalog.saleWindow')}
          </summary>
          <div className="grid gap-3 grid-cols-2 pt-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-meta text-primary-400">{t('dash.catalog.saleFrom')}</span>
              <span className={field}>
                <input
                  type="datetime-local"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </span>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-meta text-primary-400">{t('dash.catalog.saleUntil')}</span>
              <span className={field}>
                <input
                  type="datetime-local"
                  value={until}
                  onChange={(e) => setUntil(e.target.value)}
                />
              </span>
            </label>
          </div>
        </details>
        <button type="submit" disabled={pending} className="btn col-span-2">
          {t('dash.catalog.save')}
        </button>
      </form>

      <div className="flex flex-col gap-2">
        <span className="text-meta text-primary-400">{t('dash.catalog.files')}</span>
        <div className="grid gap-2 grid-cols-5">
          {FILES.map((file) => (
            <Drop
              key={`${file}-${stamp}`}
              slug={badge.slug}
              file={file}
              present={has(file)}
              stamp={stamp}
              disabled={pending}
              onFile={(picked) => onUpload(badge.slug, file, picked)}
            />
          ))}
        </div>
        {badge.twin && (
          <>
            <span className="text-meta text-primary-400 pt-2">{t('dash.catalog.twinFiles')}</span>
            <div className="grid gap-2 grid-cols-5">
              {FILES.map((file) => (
                <Drop
                  key={`${file}-${stamp}`}
                  slug={badge.twin!}
                  file={file}
                  present={false}
                  stamp={stamp}
                  disabled={pending}
                  onFile={(picked) => onUpload(badge.twin!, file, picked)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {badge.visibility === 'draft' && !badge.holders && !badge.wearers && (
        <button type="button" className="btn btn-ghost text-vip self-start" onClick={onDelete}>
          {t('dash.catalog.delete')}
        </button>
      )}
    </aside>
  );
};

const Creator: FC<{
  pending: boolean;
  onClose: () => void;
  onCreate: (input: {
    slug: string;
    name: string;
    priceCents: number | null;
    animated: boolean;
  }) => void;
}> = ({ pending, onClose, onCreate }) => {
  const { t } = useI18n();
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('3.99');
  const [animated, setAnimated] = useState(true);
  const field = 'search search-md w-full';

  return (
    <aside className="panel badge-panel enter flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-h3 font-bold">{t('dash.catalog.newDesign')}</h2>
        <button type="button" className="btn btn-ghost !h-8" onClick={onClose}>
          {t('dash.catalog.close')}
        </button>
      </div>
      <form
        className="grid gap-3 grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          onCreate({ slug: slug.trim(), name: name.trim(), priceCents: cents(price), animated });
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-meta text-primary-400">{t('dash.catalog.slug')}</span>
          <span className={field}>
            <input
              value={slug}
              maxLength={40}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              required
              autoFocus
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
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
        <label className="flex flex-col gap-1.5 col-span-2">
          <span className="text-meta text-primary-400">{t('dash.catalog.name')}</span>
          <span className={field}>
            <input value={name} maxLength={60} required onChange={(e) => setName(e.target.value)} />
          </span>
        </label>
        <label className="flex items-center gap-2 text-meta col-span-2">
          <input
            type="checkbox"
            checked={animated}
            onChange={(e) => setAnimated(e.target.checked)}
          />
          {t('dash.catalog.animated')}
        </label>
        <button type="submit" disabled={pending} className="btn col-span-2">
          {t('dash.catalog.create')}
        </button>
      </form>
    </aside>
  );
};

const upcoming = (badge: AdminBadge) =>
  badge.saleFrom !== null && new Date(badge.saleFrom).getTime() > Date.now();

const matches = (badge: AdminBadge, one: Filter) =>
  one === 'all'
    ? true
    : one === 'shop'
      ? badge.priceCents !== null
      : one === 'drops'
        ? upcoming(badge)
        : badge.visibility === one;

// one row per drop date, soonest first
const byDrop = (badges: AdminBadge[]) => {
  const days = new Map<string, AdminBadge[]>();
  for (const badge of [...badges].sort((a, b) => a.saleFrom!.localeCompare(b.saleFrom!))) {
    const day = badge.saleFrom!;
    days.set(day, [...(days.get(day) ?? []), badge]);
  }
  return [...days.entries()];
};

const remember = (slug: string | null) => {
  const url = new URL(window.location.href);
  if (slug) url.searchParams.set('design', slug);
  else url.searchParams.delete('design');
  window.history.replaceState(null, '', url);
};

export const BadgeCatalog: FC<{
  badges: AdminBadge[];
  initialFilter?: Filter;
  initial?: string;
}> = ({ badges: first, initialFilter = 'shop', initial }) => {
  const { t } = useI18n();
  const [badges, setBadges] = useState(first);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [query, setQuery] = useState('');
  const [picked, setPickedState] = useState<string | null>(
    initial && first.some((badge) => badge.slug === initial) ? initial : null
  );
  const setPicked = (slug: string | null) => {
    setPickedState(slug);
    remember(slug);
  };
  const [creating, setCreating] = useState(false);
  const [problem, setProblem] = useState('');
  const [asked, setAsked] = useState<AdminBadge | null>(null);
  const [stamp, setStamp] = useState(0);
  const [pending, start] = useTransition();

  const replace = (badge: AdminBadge) =>
    setBadges((all) => all.map((one) => (one.slug === badge.slug ? badge : one)));

  const reload = async () => {
    const result = await listAdminBadges();
    if (result.ok) setBadges(result.data.items);
    setStamp(Date.now());
  };

  const run = (work: () => Promise<void>) =>
    start(async () => {
      setProblem('');
      await work();
    });

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return badges.filter(
      (badge) =>
        matches(badge, filter) &&
        (!needle || badge.name.toLowerCase().includes(needle) || badge.slug.includes(needle))
    );
  }, [badges, filter, query]);

  const tile = (badge: AdminBadge) => (
    <li key={badge.slug}>
      <button
        type="button"
        aria-current={badge.slug === picked ? 'true' : undefined}
        className={clsx('badge-tile', badge.visibility !== 'public' && 'is-dim')}
        onClick={() => {
          setCreating(false);
          setPicked(badge.slug === picked ? null : badge.slug);
        }}
      >
        <Dot visibility={badge.visibility} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={fileUrl(badge.slug, 'icon.svg', stamp)}
          alt=""
          aria-hidden="true"
          width={44}
          height={44}
          className="h-11 w-11"
        />
        <span className="text-ui font-bold leading-tight capitalize line-clamp-2">
          {badge.name}
        </span>
        <span className="text-micro text-primary-400 tabular">
          {badge.priceCents === null
            ? t('dash.catalog.holders', { count: badge.holders })
            : `${t.money(badge.priceCents, 'USD')} · ${badge.holders}`}
        </span>
      </button>
    </li>
  );

  const current = badges.find((badge) => badge.slug === picked) ?? null;
  const panel = creating || current !== null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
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
            <span className="tabular opacity-60">
              {badges.filter((badge) => matches(badge, one)).length}
            </span>
          </button>
        ))}
        <label className="search search-md w-full sm:w-56 sm:ml-auto">
          <SearchIcon size={16} color="text-primary-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('dash.catalog.find')}
            aria-label={t('dash.catalog.find')}
          />
        </label>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setPicked(null);
            setCreating(true);
          }}
        >
          {t('dash.catalog.newDesign')}
        </button>
      </div>

      {problem ? <p className="text-ui text-donator">{problem}</p> : null}

      <div className={clsx('badge-split', panel && 'has-panel')}>
        <div className={clsx(panel && 'order-2 xl:order-1')}>
          {shown.length === 0 ? (
            <p className="panel text-ui text-primary-400 text-center py-10">
              {t('dash.catalog.nothing')}
            </p>
          ) : filter === 'drops' ? (
            <div className="flex flex-col gap-6">
              {byDrop(shown).map(([day, group]) => (
                <section key={day} className="flex flex-col gap-3">
                  <h3 className="flex items-baseline gap-2 text-ui font-bold">
                    {t.date(day)}
                    <span className="text-micro text-primary-400 tabular">{t.since(day)}</span>
                  </h3>
                  <ul className="badge-sheet">{group.map(tile)}</ul>
                </section>
              ))}
            </div>
          ) : (
            <ul className="badge-sheet">{shown.map(tile)}</ul>
          )}
        </div>

        {panel && (
          <div className="order-1 xl:order-2">
            {creating ? (
              <Creator
                pending={pending}
                onClose={() => setCreating(false)}
                onCreate={(input) =>
                  run(async () => {
                    const result = await makeBadge(input);
                    if (!result.ok) return setProblem(result.error);
                    setBadges((all) => [...all, result.data]);
                    setCreating(false);
                    setFilter('draft');
                    setPicked(result.data.slug);
                  })
                }
              />
            ) : current ? (
              <Inspector
                key={current.slug}
                badge={current}
                stamp={stamp}
                pending={pending}
                onClose={() => setPicked(null)}
                onVisibility={(visibility) =>
                  run(async () => {
                    const result = await changeBadge(current.slug, { visibility });
                    if (!result.ok) return setProblem(result.error);
                    replace(result.data);
                  })
                }
                onSave={(change) =>
                  run(async () => {
                    const result = await changeBadge(current.slug, change);
                    if (!result.ok) return setProblem(result.error);
                    replace(result.data);
                  })
                }
                onUpload={(slug, file, chosen) =>
                  run(async () => {
                    const form = new FormData();
                    form.set('slug', slug);
                    form.set('name', file);
                    form.set('file', chosen);
                    const result = await uploadBadgeFile(form);
                    if (!result.ok) return setProblem(result.error);
                    await reload();
                  })
                }
                onDelete={() => setAsked(current)}
              />
            ) : null}
          </div>
        )}
      </div>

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
          run(async () => {
            const result = await removeBadge(badge.slug);
            if (!result.ok) return setProblem(result.error);
            setBadges((all) => all.filter((one) => one.slug !== badge.slug));
            setPicked(null);
          });
        }}
      />
    </div>
  );
};

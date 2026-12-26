'use client';

import {
  DragEvent,
  FC,
  FormEvent,
  ReactNode,
  useEffect,
  useMemo,
  useState,
  useTransition
} from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';

import { Accordion } from '@/components/UI/Accordion';
import { ConfirmDialog } from '@/components/UI/ConfirmDialog';
import { Select } from '@/components/UI/Select';
import { SearchIcon } from '@/components/Icons';
import { Pill, type Tone } from '@/components/Dashboard/kit';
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
const STATUSES = ['live', 'scheduled', 'draft', 'private', 'ended'] as const;
type Status = (typeof STATUSES)[number];
type Filter = 'all' | Status;
type SortKey = 'status' | 'name' | 'price' | 'release' | 'holders' | 'wearers';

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
const TONE: Record<Status, Tone> = {
  live: 'good',
  scheduled: 'warn',
  draft: 'quiet',
  private: 'quiet',
  ended: 'bad'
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
const fileUrl = (slug: string, file: string, stamp: number) => `/badges/${slug}/${file}?v=${stamp}`;
const time = (iso: string | null) => (iso ? new Date(iso).getTime() : 0);

export const statusOf = (badge: AdminBadge, now = Date.now()): Status => {
  if (badge.visibility === 'draft') return 'draft';
  if (badge.visibility === 'private') return 'private';
  if (badge.saleUntil && time(badge.saleUntil) <= now) return 'ended';
  if (badge.saleFrom && time(badge.saleFrom) > now) return 'scheduled';
  return 'live';
};

// scheduled soonest first, then the shop newest first, then the rest
const byStatus = (a: AdminBadge, b: AdminBadge) => {
  const rank = STATUSES.indexOf(statusOf(a)) - STATUSES.indexOf(statusOf(b));
  if (rank) return rank;
  if (statusOf(a) === 'scheduled') return time(a.saleFrom) - time(b.saleFrom);
  return time(b.saleFrom) - time(a.saleFrom) || b.id - a.id;
};

const SORTS: Record<SortKey, (a: AdminBadge, b: AdminBadge) => number> = {
  status: byStatus,
  name: (a, b) => a.name.localeCompare(b.name),
  price: (a, b) => (a.priceCents ?? 0) - (b.priceCents ?? 0),
  release: (a, b) => time(a.saleFrom) - time(b.saleFrom),
  holders: (a, b) => a.holders - b.holders,
  wearers: (a, b) => a.wearers - b.wearers
};

const slugify = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

const remember = (slug: string | null) => {
  const url = new URL(window.location.href);
  if (slug) url.searchParams.set('design', slug);
  else url.searchParams.delete('design');
  window.history.replaceState(null, '', url);
};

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

const Thumb: FC<{ badge: AdminBadge; stamp: number; size?: number }> = ({
  badge,
  stamp,
  size = 32
}) => (
  <span className="design-thumb" style={{ width: size, height: size }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={fileUrl(badge.slug, 'icon.svg', stamp)} alt="" aria-hidden="true" />
    {badge.twin && (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={fileUrl(badge.twin, '4x.webp', stamp)}
        alt=""
        aria-hidden="true"
        className="is-moving"
        loading="lazy"
      />
    )}
  </span>
);

const StatusPill: FC<{ badge: AdminBadge }> = ({ badge }) => {
  const { t } = useI18n();
  const status = statusOf(badge);
  return <Pill tone={TONE[status]}>{t(`dash.catalog.statuses.${status}`)}</Pill>;
};

const Field: FC<{ label: string; children: ReactNode; wide?: boolean }> = ({
  label,
  children,
  wide
}) => (
  <label className={clsx('flex flex-col gap-1.5', wide && 'col-span-2')}>
    <span className="text-meta text-primary-400">{label}</span>
    <span className="search search-md w-full">{children}</span>
  </label>
);

const Editor: FC<{
  badge: AdminBadge;
  stamp: number;
  pending: boolean;
  onVisibility: (visibility: BadgeVisibility) => void;
  onSave: (change: BadgeChange) => void;
  onUpload: (slug: string, file: string, picked: File) => void;
  onDelete: () => void;
}> = ({ badge, stamp, pending, onVisibility, onSave, onUpload, onDelete }) => {
  const { t } = useI18n();
  const [name, setName] = useState(badge.name);
  const [price, setPrice] = useState(dollars(badge.priceCents));
  const [from, setFrom] = useState(toLocal(badge.saleFrom));
  const [until, setUntil] = useState(toLocal(badge.saleUntil));
  const [order, setOrder] = useState(String(badge.order ?? ''));

  const change = (): BadgeChange => {
    const next: BadgeChange = {};
    if (name.trim() !== badge.name) next.name = name.trim();
    if (cents(price) !== badge.priceCents) next.priceCents = cents(price);
    if (fromLocal(from) !== badge.saleFrom) next.saleFrom = fromLocal(from);
    if (fromLocal(until) !== badge.saleUntil) next.saleUntil = fromLocal(until);
    if (order && Number(order) !== badge.order) next.order = Number(order);
    return next;
  };
  const dirty = Object.keys(change()).length > 0;

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (dirty) onSave(change());
  };

  return (
    <form onSubmit={save} className="drawer-body">
      <div className="flex flex-col gap-2">
        <div className="badge-ladder" aria-label={t('dash.catalog.sizes')}>
          <Thumb badge={badge} stamp={stamp} size={72} />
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
              src={fileUrl(badge.twin ?? badge.slug, '2x.webp', stamp)}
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
            label: t(`dash.catalog.visibility.${one}`)
          }))}
        />
        <StatusPill badge={badge} />
        <span className="text-micro text-primary-400 sm:ml-auto">
          {t('dash.catalog.holders', { count: badge.holders })}
          {' · '}
          {t('dash.catalog.wearers', { count: badge.wearers })}
        </span>
      </div>

      <div className="grid gap-3 grid-cols-2">
        <Field label={t('dash.catalog.name')} wide>
          <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t('dash.catalog.price')}>
          <input
            inputMode="decimal"
            value={price}
            placeholder={t('dash.catalog.notForSale')}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
        <Field label={t('dash.catalog.saleFrom')}>
          <input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
      </div>

      <Accordion className="drawer-more" head={t('dash.catalog.more')}>
        <div className="grid gap-3 grid-cols-2 pt-3">
          <Field label={t('dash.catalog.saleUntil')}>
            <input type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} />
          </Field>
          <Field label={t('dash.catalog.order')}>
            <input inputMode="numeric" value={order} onChange={(e) => setOrder(e.target.value)} />
          </Field>
        </div>
      </Accordion>

      <Accordion className="drawer-more" head={t('dash.catalog.files')}>
        <div className="flex flex-col gap-2 pt-3">
          <div className="grid gap-2 grid-cols-5">
            {FILES.map((file) => (
              <Drop
                key={`${file}-${stamp}`}
                slug={badge.slug}
                file={file}
                present={badge.files.includes(file)}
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
      </Accordion>

      <div className="drawer-foot">
        {badge.visibility === 'draft' && !badge.holders && !badge.wearers && (
          <button type="button" className="btn btn-ghost text-vip" onClick={onDelete}>
            {t('dash.catalog.delete')}
          </button>
        )}
        <button type="submit" disabled={pending || !dirty} className="btn ml-auto">
          {t('dash.catalog.save')}
        </button>
      </div>
    </form>
  );
};

const Creator: FC<{
  pending: boolean;
  onCreate: (input: {
    slug: string;
    name: string;
    priceCents: number | null;
    animated: boolean;
  }) => void;
}> = ({ pending, onCreate }) => {
  const { t } = useI18n();
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('3.99');
  const [animated, setAnimated] = useState(true);

  return (
    <form
      className="drawer-body"
      onSubmit={(event) => {
        event.preventDefault();
        onCreate({ slug: slug.trim(), name: name.trim(), priceCents: cents(price), animated });
      }}
    >
      <div className="grid gap-3 grid-cols-2">
        <Field label={t('dash.catalog.name')} wide>
          <input
            value={name}
            maxLength={60}
            required
            autoFocus
            onChange={(e) => {
              const next = e.target.value;
              if (slug === slugify(name)) setSlug(slugify(next));
              setName(next);
            }}
          />
        </Field>
        <Field label={t('dash.catalog.slug')}>
          <input
            value={slug}
            maxLength={40}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            required
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
          />
        </Field>
        <Field label={t('dash.catalog.price')}>
          <input
            inputMode="decimal"
            value={price}
            placeholder={t('dash.catalog.notForSale')}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
        <label className="flex items-center gap-2 text-meta col-span-2">
          <input
            type="checkbox"
            checked={animated}
            onChange={(e) => setAnimated(e.target.checked)}
          />
          {t('dash.catalog.animated')}
        </label>
      </div>
      <div className="drawer-foot">
        <button type="submit" disabled={pending} className="btn ml-auto">
          {t('dash.catalog.create')}
        </button>
      </div>
    </form>
  );
};

const Head: FC<{
  id: SortKey;
  sort: SortKey;
  down: boolean;
  onSort: (id: SortKey) => void;
  end?: boolean;
  children: ReactNode;
}> = ({ id, sort, down, onSort, end, children }) => (
  <button
    type="button"
    className={clsx('design-sort', sort === id && 'is-active', end && 'justify-end')}
    onClick={() => onSort(id)}
  >
    {children}
    {sort === id && <span aria-hidden="true">{down ? '↓' : '↑'}</span>}
  </button>
);

export const BadgeCatalog: FC<{ badges: AdminBadge[]; initial?: string }> = ({
  badges: first,
  initial
}) => {
  const { t } = useI18n();
  const [badges, setBadges] = useState(first);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('status');
  const [down, setDown] = useState(false);
  const [picked, setPickedState] = useState<string | null>(
    initial && first.some((badge) => badge.slug === initial) ? initial : null
  );
  const [creating, setCreating] = useState(false);
  const [problem, setProblem] = useState('');
  const [asked, setAsked] = useState<AdminBadge | null>(null);
  const [stamp, setStamp] = useState(0);
  const [pending, start] = useTransition();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const setPicked = (slug: string | null) => {
    setPickedState(slug);
    remember(slug);
  };
  const close = () => {
    setPicked(null);
    setCreating(false);
    setProblem('');
  };

  const designs = useMemo(
    () => badges.filter((badge) => badge.priceCents !== null && !badge.variantOf),
    [badges]
  );
  const counts = useMemo(() => {
    const all = new Map<Filter, number>([['all', designs.length]]);
    for (const badge of designs) {
      const status = statusOf(badge);
      all.set(status, (all.get(status) ?? 0) + 1);
    }
    return all;
  }, [designs]);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = designs.filter(
      (badge) =>
        (filter === 'all' || statusOf(badge) === filter) &&
        (!needle || badge.name.toLowerCase().includes(needle) || badge.slug.includes(needle))
    );
    const order = SORTS[sort];
    return rows.sort((a, b) => (down ? order(b, a) : order(a, b)));
  }, [designs, filter, query, sort, down]);

  const current = badges.find((badge) => badge.slug === picked) ?? null;
  const open = mounted && (creating || current !== null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setPickedState(null);
      remember(null);
      setCreating(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const onSort = (id: SortKey) => {
    if (id === sort) return setDown(!down);
    setSort(id);
    setDown(id === 'holders' || id === 'wearers' || id === 'release');
  };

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

  const filters: Filter[] = ['all', ...STATUSES.filter((one) => counts.get(one))];
  const head = { sort, down, onSort };

  return (
    <div className="panel-flush">
      <div className="flex flex-wrap items-center gap-2 px-4 pb-4">
        {filters.map((one) => (
          <button
            key={one}
            type="button"
            onClick={() => setFilter(one)}
            className={clsx('option', filter === one && 'is-active')}
          >
            {t(one === 'all' ? 'dash.catalog.filter.all' : `dash.catalog.statuses.${one}`)}{' '}
            <span className="tabular opacity-60">{counts.get(one) ?? 0}</span>
          </button>
        ))}
        <label className="search search-md w-full sm:w-48 sm:ml-auto">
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

      {problem && !open ? <p className="text-ui text-donator px-4 pb-3">{problem}</p> : null}

      <div className="rows">
        <div className="row-head cols-designs">
          <Head id="name" {...head}>
            {t('dash.catalog.name')}
          </Head>
          <Head id="status" {...head}>
            {t('dash.catalog.statusLabel')}
          </Head>
          <Head id="price" end {...head}>
            {t('dash.catalog.priceShort')}
          </Head>
          <Head id="release" {...head}>
            {t('dash.catalog.release')}
          </Head>
          <Head id="holders" end {...head}>
            {t('dash.catalog.sold')}
          </Head>
          <Head id="wearers" end {...head}>
            {t('dash.catalog.worn')}
          </Head>
        </div>
        {shown.map((badge) => (
          <button
            key={badge.slug}
            type="button"
            className={clsx('row cols-designs design-row', badge.slug === picked && 'is-you')}
            onClick={() => {
              setCreating(false);
              setPicked(badge.slug);
            }}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Thumb badge={badge} stamp={stamp} />
              <span className="row-name text-ui font-bold truncate capitalize">{badge.name}</span>
            </span>
            <span>
              <StatusPill badge={badge} />
            </span>
            <span className="text-ui tabular text-right">
              {t.money(badge.priceCents ?? 0, 'USD')}
            </span>
            <span className="text-ui text-primary-300 tabular whitespace-nowrap">
              {badge.saleFrom ? t.date(badge.saleFrom) : '·'}
            </span>
            <span className="text-ui tabular text-right">{t.number(badge.holders)}</span>
            <span className="text-ui tabular text-right text-primary-300">
              {t.number(badge.wearers)}
            </span>
          </button>
        ))}
        {shown.length === 0 && (
          <div className="row">
            <span className="text-ui text-primary-300">{t('dash.catalog.nothing')}</span>
          </div>
        )}
      </div>

      {open &&
        createPortal(
          <>
            <div className="drawer-scrim" onClick={close} aria-hidden="true" />
            <aside className="drawer" aria-label={current?.name ?? t('dash.catalog.newDesign')}>
              <header className="drawer-head">
                {current && <Thumb badge={current} stamp={stamp} />}
                <div className="min-w-0 flex-1">
                  <h2 className="text-h3 font-bold truncate capitalize">
                    {current ? current.name : t('dash.catalog.newDesign')}
                  </h2>
                  {current && <p className="text-micro text-primary-400 tabular">{current.slug}</p>}
                </div>
                <button
                  type="button"
                  className="btn btn-ghost !h-8 !px-2"
                  onClick={close}
                  aria-label={t('dash.catalog.close')}
                >
                  ✕
                </button>
              </header>
              {problem ? <p className="text-ui text-donator px-5 pt-3">{problem}</p> : null}
              {creating ? (
                <Creator
                  pending={pending}
                  onCreate={(input) =>
                    run(async () => {
                      const result = await makeBadge(input);
                      if (!result.ok) return setProblem(result.error);
                      setBadges((all) => [...all, result.data]);
                      setCreating(false);
                      setPicked(result.data.slug);
                    })
                  }
                />
              ) : current ? (
                <Editor
                  key={current.slug}
                  badge={current}
                  stamp={stamp}
                  pending={pending}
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
            </aside>
          </>,
          document.body
        )}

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

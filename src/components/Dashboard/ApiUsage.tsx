'use client';

import clsx from 'clsx';
import { FC, ReactNode, useState } from 'react';

import { Empty, Pill } from '@/components/Dashboard/kit';
import { UsageChart } from '@/components/Dashboard/UsageChart';
import { usageHref, type Span } from '@/components/Dashboard/usageLinks';
import { LocaleLink } from '@/components/UI/LocaleLink';
import { useI18n } from '@/i18n/context';
import type { Translator } from '@/i18n/translate';
import {
  endpointName,
  type EndpointRow,
  type MetricKey,
  type UsageKind,
  type UsageRow,
  type UsageView
} from '@/utils/apiUsage';

interface ApiUsageProps {
  usage: UsageView;
  view: Span;
  client?: string;
  endpoint?: string;
  spans: ReactNode;
}

const METRICS: MetricKey[] = ['hits', 'reach', 'refused', 'time'];
const KINDS: { key: UsageKind | 'all'; label: string }[] = [
  { key: 'all', label: 'dash.api.all' },
  { key: 'app', label: 'dash.api.apps' },
  { key: 'bot', label: 'dash.api.bots' },
  { key: 'script', label: 'dash.api.scripts' }
];
const FIRST = 8;
const REFUSED_FROM = 0.01;
const ERRORS_FROM = 0.002;
const SPARK_W = 110;
const SPARK_H = 26;

const nameOf = (row: UsageRow, t: Translator): string => {
  if (row.keyId !== null) return row.name ?? t('dash.api.goneKey', { id: row.keyId });
  if (row.key === 'browser' || row.key === 'unknown' || row.key === 'other')
    return t(`dash.api.${row.key}`);

  return row.name ?? row.key;
};

const labelOf = (path: string, t: Translator) => {
  const name = endpointName(path);
  return name ? t(`dash.api.e.${name}`) : path;
};

const Spark: FC<{ values: number[] }> = ({ values }) => {
  const max = Math.max(...values, 1);
  const x = (index: number) => 1 + (index * (SPARK_W - 2)) / Math.max(1, values.length - 1);
  const line = values
    .map(
      (value, index) =>
        `${index ? 'L' : 'M'}${x(index).toFixed(1)} ${(SPARK_H - 1 - (value / max) * (SPARK_H - 3)).toFixed(1)}`
    )
    .join('');

  return values.length > 1 ? (
    <svg width={SPARK_W} height={SPARK_H} aria-hidden="true" className="usage-spark">
      <path d={`${line}L${SPARK_W - 1} ${SPARK_H}L1 ${SPARK_H}Z`} className="is-area" />
      <path d={line} />
    </svg>
  ) : null;
};

const Marks: FC<{ row: UsageRow }> = ({ row }) => {
  const { t } = useI18n();

  if (row.silentDays)
    return <Pill tone="warn">{t('dash.api.silent', { count: row.silentDays })}</Pill>;
  return row.isNew ? <Pill tone="good">{t('dash.api.isNew')}</Pill> : null;
};

const SortHead: FC<{
  active: boolean;
  onSort: () => void;
  wide?: boolean;
  children: ReactNode;
}> = ({ active, onSort, wide, children }) => (
  <span className={clsx(wide && 'is-wide')}>
    <button
      type="button"
      className={clsx('col-sort', active && 'is-active')}
      aria-pressed={active}
      onClick={onSort}
    >
      {children}
    </button>
  </span>
);

interface ListProps<T> {
  rows: T[];
  view: Span;
  compared: boolean;
}

type ClientSort = 'hits' | 'change' | 'refused';
type EndpointSort = 'hits' | 'change' | 'notFound' | 'limited' | 'errors' | 'ms';

const bySort =
  <T,>(key: keyof T) =>
  (left: T, right: T) =>
    Number(right[key] ?? -Infinity) - Number(left[key] ?? -Infinity) || 0;

const Clients: FC<ListProps<UsageRow>> = ({ rows, view, compared }) => {
  const { t } = useI18n();
  const [kind, setKind] = useState<UsageKind | 'all'>('all');
  const [asked, setAsked] = useState('');
  const [all, setAll] = useState(false);
  const [sort, setSort] = useState<ClientSort>('hits');

  const wanted = asked.trim().toLowerCase();
  const found = rows
    .filter((row) => kind === 'all' || row.kind === kind)
    .filter((row) => `${nameOf(row, t)} ${row.sub ?? ''}`.toLowerCase().includes(wanted))
    .sort(bySort<UsageRow>(sort));
  const shown = all || wanted ? found : found.slice(0, FIRST);

  return (
    <section className="enter usage-list">
      <div className="usage-head">
        <h2 className="text-h3 font-bold">{t('dash.api.clients')}</h2>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((one) => (
            <button
              key={one.key}
              type="button"
              className={clsx('option usage-option', kind === one.key && 'is-active')}
              aria-pressed={kind === one.key}
              onClick={() => setKind(one.key)}
            >
              {t(one.label)}
              <span className="text-micro text-primary-400 tabular">
                {one.key === 'all'
                  ? rows.length
                  : rows.filter((row) => row.kind === one.key).length}
              </span>
            </button>
          ))}
        </div>
        <input
          className="usage-find"
          value={asked}
          onChange={(event) => setAsked(event.target.value)}
          placeholder={t('dash.api.find')}
          aria-label={t('dash.api.find')}
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      {shown.length === 0 ? (
        <Empty>{t(rows.length ? 'dash.api.noMatch' : 'dash.api.none')}</Empty>
      ) : (
        <>
          <div className="usage-cols cols-usage-clients is-head">
            <span>{t('dash.api.name')}</span>
            <span className="is-wide">{t('dash.api.trend')}</span>
            <SortHead active={sort === 'hits'} onSort={() => setSort('hits')}>
              {t('dash.api.hits')}
            </SortHead>
            {compared ? (
              <SortHead wide active={sort === 'change'} onSort={() => setSort('change')}>
                {t(`dash.api.prior${view}`)}
              </SortHead>
            ) : (
              <span className="is-wide" />
            )}
            <SortHead wide active={sort === 'refused'} onSort={() => setSort('refused')}>
              {t('dash.api.refused')}
            </SortHead>
          </div>
          {shown.map((row) => (
            <LocaleLink
              key={row.key}
              href={usageHref({ view, client: row.key })}
              prefetch={false}
              className="usage-cols cols-usage-clients"
            >
              <span className="usage-name">
                <span className="usage-title">
                  {nameOf(row, t)}
                  <Marks row={row} />
                </span>
                {(row.keyId !== null || row.sub) && (
                  <small>{row.sub ?? t('dash.api.withKey')}</small>
                )}
              </span>
              <span className="is-wide">
                <Spark values={row.series} />
              </span>
              <span className="is-main">{t.number(row.hits)}</span>
              <span className="is-wide">{row.change === null ? '' : t.change(row.change)}</span>
              <span
                className={clsx(
                  'is-wide',
                  row.refused >= REFUSED_FROM ? 'is-warn' : row.refused === 0 && 'is-zero'
                )}
              >
                {t.percent(row.refused)}
              </span>
            </LocaleLink>
          ))}
          {found.length > FIRST && !wanted && (
            <button type="button" className="usage-more" onClick={() => setAll(!all)}>
              {all ? t('dash.api.showLess') : t('dash.api.showAll', { count: found.length })}
            </button>
          )}
        </>
      )}
    </section>
  );
};

const Endpoints: FC<ListProps<EndpointRow>> = ({ rows, view, compared }) => {
  const { t } = useI18n();
  const [sort, setSort] = useState<EndpointSort>('hits');
  const count = (value: number, tone: string | false) => (
    <span className={clsx(value === 0 ? 'is-zero' : tone)}>{t.number(value)}</span>
  );
  const head = (key: EndpointSort, label: string, wide = false) => (
    <SortHead wide={wide} active={sort === key} onSort={() => setSort(key)}>
      {label}
    </SortHead>
  );

  return (
    <section className="enter usage-list">
      <div className="usage-head">
        <h2 className="text-h3 font-bold">{t('dash.api.endpoints')}</h2>
      </div>
      {rows.length === 0 ? (
        <Empty>{t('dash.api.none')}</Empty>
      ) : (
        <>
          <div className="usage-cols cols-usage-endpoints is-head">
            <span>{t('dash.api.name')}</span>
            {head('hits', t('dash.api.hits'))}
            {compared ? (
              head('change', t(`dash.api.prior${view}`), true)
            ) : (
              <span className="is-wide" />
            )}
            {head('notFound', '404', true)}
            {head('limited', '429')}
            {head('errors', '5xx')}
            {head('ms', t('dash.api.timeShort'), true)}
          </div>
          {[...rows].sort(bySort<EndpointRow>(sort)).map((row) => (
            <LocaleLink
              key={row.path}
              href={usageHref({ view, endpoint: row.path })}
              prefetch={false}
              className="usage-cols cols-usage-endpoints"
            >
              <span className="usage-name">
                <span className="usage-title">{labelOf(row.path, t)}</span>
                {row.path !== 'unknown' && <small className="font-mono">{row.path}</small>}
              </span>
              <span className="is-main">{t.number(row.hits)}</span>
              <span className="is-wide">{row.change === null ? '' : t.change(row.change)}</span>
              <span className="is-wide">{count(row.notFound, false)}</span>
              {count(row.limited, row.limited / row.hits >= REFUSED_FROM && 'is-warn')}
              {count(row.errors, row.errors / row.hits >= ERRORS_FROM && 'is-bad')}
              <span className="is-wide">
                {row.ms === null ? '' : `${t.number(Math.round(row.ms))} ms`}
              </span>
            </LocaleLink>
          ))}
        </>
      )}
    </section>
  );
};

export const ApiUsage: FC<ApiUsageProps> = ({ usage, view, client, endpoint, spans }) => {
  const { t, rich } = useI18n();
  const [metric, setMetric] = useState<MetricKey>('hits');
  const { metrics } = usage;
  const picked = client ? usage.clients.find((row) => row.key === client) : undefined;

  const format: Record<MetricKey, (value: number) => string> = {
    hits: t.number,
    reach: t.number,
    refused: t.percent,
    time: (value) => `${t.number(value < 10 ? Number(value.toFixed(1)) : Math.round(value))} ms`
  };
  const label: Record<MetricKey, string> = {
    hits: t('dash.api.hits'),
    reach: client ? t('dash.api.addresses') : t('dash.api.active'),
    refused: t('dash.api.refused'),
    time: t('dash.api.time')
  };

  const versus = (change: number | null, rising: 'good' | 'bad') => {
    if (change === null) return null;
    const calm = Math.abs(change) < 0.05;
    const good = change > 0 === (rising === 'good');

    return rich(
      `dash.api.vs${view}`,
      { c: (text) => <span className={calm ? '' : good ? 'text-mod' : 'text-vip'}>{text}</span> },
      { change: t.change(change) }
    );
  };
  const note: Record<MetricKey, ReactNode> = {
    hits: versus(metrics.hits.change, 'good'),
    reach: client
      ? t('dash.api.peak')
      : usage.clientsBefore !== null && t('dash.api.before', { count: usage.clientsBefore }),
    refused: t('dash.api.split', {
      limited: t.number(usage.limited),
      errors: t.number(usage.errors)
    }),
    time: versus(metrics.time.change, 'bad')
  };

  const title = client ? (picked ? nameOf(picked, t) : client) : endpoint && labelOf(endpoint, t);
  const sub = client
    ? picked && (picked.sub ?? (picked.keyId !== null && t('dash.api.withKey')))
    : endpoint !== 'unknown' && endpoint;

  return (
    <>
      <header className="enter flex flex-wrap items-center justify-between gap-4 pb-6">
        <div className="min-w-0">
          <h1 className="text-h1 flex flex-wrap items-center gap-x-3">
            {title ? (
              <>
                <LocaleLink href={usageHref({ view })} className="usage-crumb">
                  {t('dash.nav.api')}
                </LocaleLink>
                <span className="text-primary-600 font-normal" aria-hidden="true">
                  /
                </span>
                {title}
                {picked && <Marks row={picked} />}
              </>
            ) : (
              t('dash.nav.api')
            )}
          </h1>
          {sub && (
            <p className={clsx('text-ui text-primary-400 pt-1', endpoint && 'font-mono')}>{sub}</p>
          )}
        </div>
        {spans}
      </header>

      <section className="enter usage-card">
        <div className="usage-tabs">
          {METRICS.map((key) => (
            <button
              key={key}
              type="button"
              className="usage-tab"
              aria-pressed={metric === key}
              onClick={() => setMetric(key)}
            >
              <span className="usage-tab-label">{label[key]}</span>
              <span className="usage-tab-value">{format[key](metrics[key].value)}</span>
              <span className="usage-tab-note">{note[key]}</span>
            </button>
          ))}
        </div>
        <UsageChart
          metric={metrics[metric]}
          label={label[metric]}
          slots={usage.slots}
          before={usage.before}
          beforeLabel={t(`dash.api.prior${view}`)}
          nowLabel={view === '1' ? t('dash.api.day') : t('dash.api.days', { count: view })}
          hourly={view === '1'}
          bad={metric === 'refused'}
          whole={metric === 'hits' || metric === 'reach'}
          format={format[metric]}
        />
      </section>

      {!client && <Clients rows={usage.clients} view={view} compared={usage.before !== null} />}
      {!endpoint && (
        <Endpoints rows={usage.endpoints} view={view} compared={usage.before !== null} />
      )}
    </>
  );
};

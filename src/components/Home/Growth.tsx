import clsx from 'clsx';
import { Locale } from '@/i18n/locales';
import { Translator } from '@/i18n/translate';
import { getTranslator } from '@/i18n/dictionary';
import { FC, ReactNode } from 'react';
import type { HistoryPoint } from '@/utils/api/moddex/public';
import { buildPath, H, W } from '@/utils/sparkline';
import { CountUp } from '@/components/UI/CountUp';

interface Series {
  label: string;
  corner: string;
  tone: string;
  color: string;
  total: number;
  values: (number | null)[];
}

const Spark: FC<{ series: Series; t: Translator }> = ({ series, t }) => {
  const known = series.values.filter((value): value is number => value !== null);
  const latest = known.at(-1) ?? null;
  const first = known.at(0) ?? null;

  const change = known.length >= 2 && latest !== null && first !== null ? latest - first : null;
  const path = buildPath(series.values);

  return (
    <div className="flex flex-col gap-2.5 min-w-0">
      <p className="flex items-center gap-2.5 text-ui text-primary-400">
        <span className={`corner ${series.corner} ${series.tone}`} aria-hidden="true" />
        {series.label}
      </p>

      <p
        className={`text-[clamp(1.625rem,2.4vw,2.125rem)] font-bold leading-none tabular ${series.tone}`}
      >
        <CountUp value={series.total} />
      </p>

      {path && (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          aria-hidden="true"
          className="w-full h-10 overflow-visible"
          preserveAspectRatio="none"
        >
          <path
            d={path}
            fill="none"
            stroke={series.color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}

      {change !== null && (
        <p className="text-micro text-primary-400 tabular">
          <span className={`font-bold ${series.tone}`}>
            {`${change >= 0 ? '+' : '−'}${t.number(Math.abs(change))}`}
          </span>{' '}
          {t('home.growth.overLastDays', { count: known.length })}
        </p>
      )}
    </div>
  );
};

export const Growth: FC<{
  points: HistoryPoint[];
  totals: { mods: number; vips: number; founders?: number | null; artists?: number | null };
  locale: Locale;
  label: string;
  children: ReactNode;
}> = ({ points, totals, locale, label, children }) => {
  const t = getTranslator(locale);

  const series: Series[] = [
    {
      label: t('home.stats.mods'),
      corner: 'corner-tl',
      tone: 'text-mod',
      color: 'var(--mod)',
      total: totals.mods,
      values: points.map((point) => point.mods)
    },
    {
      label: t('home.stats.vips'),
      corner: 'corner-br',
      tone: 'text-vip',
      color: 'var(--vip)',
      total: totals.vips,
      values: points.map((point) => point.vips)
    },
    ...(totals.founders
      ? [
          {
            label: t('home.stats.founders'),
            corner: 'corner-bl',
            tone: 'text-founder',
            color: 'var(--founder)',
            total: totals.founders,
            values: points.map((point) => point.founders)
          }
        ]
      : []),
    ...(totals.artists
      ? [
          {
            label: t('home.stats.artists'),
            corner: 'corner-tr',
            tone: 'text-artist',
            color: 'var(--artist)',
            total: totals.artists,
            values: points.map((point) => point.artists ?? null)
          }
        ]
      : [])
  ];

  return (
    <div className="panel" role="group" aria-label={label}>
      <div
        className={clsx(
          'grid gap-8',
          series.length > 3 ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-3'
        )}
      >
        {series.map((one) => (
          <Spark key={one.label} series={one} t={t} />
        ))}
      </div>
      <p className="text-read text-primary-400 mt-6">{children}</p>
    </div>
  );
};

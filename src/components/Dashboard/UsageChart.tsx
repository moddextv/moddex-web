'use client';

import { FC, PointerEvent, useEffect, useRef, useState } from 'react';

import { useZone } from '@/hooks/useZone';
import { useT } from '@/i18n/context';
import { formatters } from '@/i18n/format';
import { localeTag } from '@/i18n/locales';
import type { Metric } from '@/utils/apiUsage';

interface UsageChartProps {
  metric: Metric;
  label: string;
  slots: string[];
  before: string[] | null;
  beforeLabel: string;
  nowLabel: string;
  hourly: boolean;
  bad: boolean;
  whole: boolean;
  format: (value: number) => string;
}

const HEIGHT = 236;
const LEFT = 58;
const RIGHT = 10;
const TOP = 8;
const FOOT = 26;
const STEPS = [1, 2, 2.5, 5, 10];

export const niceStep = (max: number, whole: boolean): number => {
  const power = 10 ** Math.floor(Math.log10(max / 3));
  const step = (STEPS.find((one) => one * power * 3 >= max * 0.999) ?? 10) * power;

  return whole ? Math.max(1, Math.ceil(step)) : step;
};

export const UsageChart: FC<UsageChartProps> = ({
  metric,
  label,
  slots,
  before,
  beforeLabel,
  nowLabel,
  hourly,
  bad,
  whole,
  format
}) => {
  const t = useT();
  const zone = useZone();
  const when = formatters(localeTag(t.locale), hourly ? zone : 'UTC');
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  const [at, setAt] = useState<number | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(240, entry.contentRect.width));
    });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const last = slots.length - 1;
  const known = [...metric.now, ...(metric.before ?? [])].filter((value) => value !== null);
  const max = Math.max(...known, 0) || (whole ? 1 : 0.01);
  const step = niceStep(max, whole);
  const lines = Math.max(1, Math.ceil(max / step - 1e-9));
  const top = step * lines;
  const x = (index: number) => LEFT + (last ? index / last : 0.5) * (width - LEFT - RIGHT);
  const y = (value: number) => TOP + (HEIGHT - TOP - FOOT) * (1 - value / top);
  const color = bad ? 'var(--vip)' : 'var(--mod)';

  const path = (values: (number | null)[], from = 0, to = values.length - 1) => {
    let open = false;
    let d = '';
    for (let index = from; index <= to; index += 1) {
      const value = values[index] ?? null;
      if (value !== null) d += `${open ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`;
      open = value !== null;
    }
    return d;
  };

  const gapless = metric.now.every((value) => value !== null);
  const every = Math.ceil(slots.length / (width < 600 ? 4 : 9));
  const tick = (slot: string) => (hourly ? when.clock(slot) : when.dayMonth(slot));

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const left = event.clientX - event.currentTarget.getBoundingClientRect().left - LEFT;
    const index = last ? Math.round((left / (width - LEFT - RIGHT)) * last) : 0;
    setAt(Math.min(last, Math.max(0, index)));
  };

  const read = (values: (number | null)[] | null, index: number) => {
    const value = values?.[index] ?? null;
    return value === null ? '-' : format(value);
  };
  const value = at === null ? null : (metric.now[at] ?? null);
  const slot = at === null ? undefined : slots[at];

  return (
    <div className="usage-chart">
      {metric.before && (
        <div className="usage-legend">
          <span>
            <i style={{ background: color }} />
            {nowLabel}
          </span>
          <span>
            <i className="is-before" />
            {beforeLabel}
          </span>
        </div>
      )}
      <div
        ref={box}
        className="usage-plot"
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setAt(null)}
      >
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={label} style={{ color }}>
          {Array.from({ length: lines + 1 }, (_, index) => (
            <g key={index}>
              <line x1={LEFT} x2={width - RIGHT} y1={y(index * step)} y2={y(index * step)} />
              <text x={LEFT - 10} y={y(index * step) + 4} textAnchor="end">
                {format(index * step)}
              </text>
            </g>
          ))}
          {slots.map((one, index) =>
            (last - index) % every === 0 ? (
              <text
                key={one}
                x={x(index)}
                y={HEIGHT - 5}
                textAnchor={!last ? 'middle' : index === last ? 'end' : index ? 'middle' : 'start'}
              >
                {tick(one)}
              </text>
            ) : null
          )}
          {metric.before && <path className="is-before" d={path(metric.before)} />}
          {gapless && last > 0 && (
            <path
              className="is-area"
              d={`${path(metric.now)}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`}
            />
          )}
          <path d={path(metric.now, 0, Math.max(0, last - 1))} stroke={color} />
          {/* the running hour or day is not over yet */}
          {last > 0 && (
            <path d={path(metric.now, last - 1, last)} stroke={color} strokeDasharray="4 4" />
          )}
          {last === 0 && metric.now[0] != null && (
            <circle cx={x(0)} cy={y(metric.now[0])} r={4.5} fill={color} />
          )}
          {at !== null && (
            <line className="is-cross" x1={x(at)} x2={x(at)} y1={TOP} y2={HEIGHT - FOOT} />
          )}
          {at !== null && value !== null && (
            <circle cx={x(at)} cy={y(value)} r={4.5} fill={color} />
          )}
        </svg>
        {at !== null && slot && (
          <div
            className="usage-tip"
            style={
              x(at) > width / 2 ? { right: `${width - x(at) + 14}px` } : { left: `${x(at) + 14}px` }
            }
          >
            <strong>{hourly ? when.clock(slot) : when.weekday(slot)}</strong>
            <span>
              {label}
              <b>{read(metric.now, at)}</b>
            </span>
            {metric.before && before?.[at] && (
              <span>
                {hourly ? beforeLabel : when.dayMonth(before[at])}
                <b className="is-before">{read(metric.before, at)}</b>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

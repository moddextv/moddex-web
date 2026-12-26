// pinned, or a server-rendered date disagrees with the browser that hydrates it
const ZONE = 'UTC';

const asDate = (value?: string | null): Date | null => {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const RELATIVE_STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['second', 60],
  ['minute', 60],
  ['hour', 24],
  ['day', 30],
  ['month', 12]
];

export interface Formatters {
  number(value: number | string): string;
  percent(ratio: number): string;
  change(ratio: number): string;
  money(cents: number, currency: string): string;
  date(value?: string | null): string;
  dateLong(value?: string | null): string;
  dayMonth(value?: string | null): string;
  weekday(value?: string | null): string;
  dateTime(value?: string | null): string;
  monthYear(value?: string | null): string;
  monthShort(value?: string | null): string;
  monthName(value?: string | null): string;
  time(value?: string | null): string;
  clock(value?: string | null): string;
  dayTime(value?: string | null): string;
  since(value?: string | null): string;
  ago(value?: string | null): string;
}

const relative =
  (tag: string, style: 'long' | 'narrow') =>
  (value?: string | null): string => {
    const date = asDate(value);

    if (!date) return '';

    const format = new Intl.RelativeTimeFormat(tag, { numeric: 'auto', style });
    let amount = (Date.now() - date.getTime()) / 1000;

    for (const [unit, size] of RELATIVE_STEPS) {
      if (Math.abs(amount) < size) return format.format(-Math.round(amount), unit);
      amount /= size;
    }

    return format.format(-Math.round(amount), 'year');
  };

const dateIn =
  (tag: string, zone: string, options: Intl.DateTimeFormatOptions) =>
  (value?: string | null): string => {
    const date = asDate(value);

    return date ? date.toLocaleString(tag, { ...options, timeZone: zone }) : '';
  };

export const formatters = (tag: string, zone = ZONE): Formatters => ({
  number: (value) => Number(value).toLocaleString(tag),

  percent: (ratio) => ratio.toLocaleString(tag, { style: 'percent', maximumFractionDigits: 1 }),

  change: (ratio) =>
    ratio.toLocaleString(tag, {
      style: 'percent',
      maximumFractionDigits: 0,
      signDisplay: 'exceptZero'
    }),

  money: (cents, currency) =>
    new Intl.NumberFormat(tag, { style: 'currency', currency }).format(cents / 100),

  date: dateIn(tag, zone, { day: '2-digit', month: 'short', year: 'numeric' }),

  dayMonth: dateIn(tag, zone, { day: 'numeric', month: 'short' }),

  weekday: dateIn(tag, zone, { weekday: 'short', day: 'numeric', month: 'long' }),

  dateLong: dateIn(tag, zone, { day: 'numeric', month: 'long', year: 'numeric' }),

  dateTime: dateIn(tag, zone, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }),

  monthYear: dateIn(tag, zone, { month: 'long', year: 'numeric' }),

  monthShort: dateIn(tag, zone, { month: 'short', year: 'numeric' }),

  monthName: dateIn(tag, zone, { month: 'short' }),

  // the jobs are scheduled in UTC, so these two name the zone rather than hide it
  time: dateIn(tag, zone, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZoneName: 'short'
  }),

  clock: dateIn(tag, zone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),

  dayTime: dateIn(tag, zone, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZoneName: 'short'
  }),

  since: relative(tag, 'long'),

  // the same fact in the width a dashboard tile has: "3d ago", "vor 3 Tagen"
  ago: relative(tag, 'narrow')
});

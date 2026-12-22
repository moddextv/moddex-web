'use client';

import { useI18n } from '@/i18n/context';
import clsx from 'clsx';
import { CheckIcon } from '@/components/Icons';
import { CSSProperties, FC, FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';

type Kind = 'neon' | 'shop' | 'flat';

interface Badge {
  slug: string;
  name: string;
  kind: Kind;
}

interface Item {
  slug: string;
  name: string;
  cents: number;
  limited?: { until: Date; label: string };
}

type Line =
  | { key: string; type: 'support'; cents: number }
  | { key: string; type: 'plan'; plan: 'month' | 'year' }
  | { key: string; type: 'gift'; to: string; months: number; anonymous: boolean }
  | { key: string; type: 'badge'; slug: string };

// the chat marks that ship, at the density closest to the drawn size
const src = (badge: Badge, animated: boolean, size: number) =>
  `/badges/${badge.slug}${animated ? '-animated' : ''}/${size <= 18 ? 1 : size <= 36 ? 2 : 4}x.webp`;

const neon = (slug: string, name: string): Badge => ({ slug, name, kind: 'neon' });
const NEON: Record<string, Badge> = {
  supporter: neon('supporter', 'Green'),
  'supporter-sky': neon('supporter-sky', 'Sky'),
  'supporter-violet': neon('supporter-violet', 'Violet'),
  'supporter-rose': neon('supporter-rose', 'Rose'),
  'supporter-ember': neon('supporter-ember', 'Ember'),
  'supporter-fuchsia': neon('supporter-fuchsia', 'Fuchsia'),
  'top-supporter': neon('top-supporter', 'Top supporter'),
  'top-supporter-onyx': neon('top-supporter-onyx', 'Onyx crown'),
  'top-supporter-platinum': neon('top-supporter-platinum', 'Platinum crown'),
  patron: neon('patron', 'Patron')
};
const PATRON = NEON.patron!;
const VERIFIED: Badge = { slug: 'verified', name: 'Verified', kind: 'flat' };

const LADDER = [
  { cents: 100, slug: 'supporter' },
  { cents: 500, slug: 'supporter-sky' },
  { cents: 1000, slug: 'supporter-violet' },
  { cents: 1500, slug: 'supporter-rose' },
  { cents: 2000, slug: 'supporter-ember' },
  { cents: 2500, slug: 'supporter-fuchsia' }
];
const TUBE = ['#22C55E', '#38BDF8', '#A855F7', '#F43F5E', '#F97316', '#D946EF', '#FACC15'];
const CROWN = ['top-supporter', 'top-supporter-onyx', 'top-supporter-platinum'];

const SHOP_CENTS = 399;
const ITEMS: Item[] = [
  {
    slug: 'midnight',
    name: 'Midnight',
    cents: 499,
    limited: { until: new Date('2027-01-06T23:59:59Z'), label: 'Holidays' }
  },
  { slug: 'nebula', name: 'Nebula', cents: SHOP_CENTS },
  { slug: 'spectrum', name: 'Spectrum', cents: SHOP_CENTS },
  { slug: 'glacier', name: 'Glacier', cents: SHOP_CENTS },
  { slug: 'sunset', name: 'Sunset', cents: SHOP_CENTS },
  { slug: 'obsidian', name: 'Obsidian', cents: SHOP_CENTS },
  { slug: 'art-deco', name: 'Art deco', cents: SHOP_CENTS },
  { slug: 'pearl', name: 'Pearl', cents: SHOP_CENTS },
  { slug: 'daybreak', name: 'Daybreak', cents: SHOP_CENTS },
  { slug: 'amethyst', name: 'Amethyst', cents: SHOP_CENTS },
  { slug: 'halftone', name: 'Halftone', cents: SHOP_CENTS },
  { slug: 'candy', name: 'Candy', cents: SHOP_CENTS },
  { slug: 'hyperspace', name: 'Hyperspace', cents: SHOP_CENTS },
  { slug: 'chrome', name: 'Liquid chrome', cents: SHOP_CENTS },
  { slug: 'event-horizon', name: 'Event horizon', cents: SHOP_CENTS }
];
const UPCOMING = { slug: 'holo-rose', name: "Valentine's", when: '1 to 14 Feb' };

const PLANS = [
  { key: 'month', label: 'Monthly', cents: 299, months: 1, note: '' },
  { key: 'year', label: 'Yearly', cents: 2999, months: 12, note: '2 months free' }
] as const;
const GIFTS = [
  { months: 1, cents: 299 },
  { months: 3, cents: 799 },
  { months: 12, cents: 2999 }
];
const AMOUNTS = [500, 1000, 1500, 2500];

// 7tv global emotes, so the sample chat reads like a real one
const EMOTES: Record<string, string> = {
  EZ: '01GCVYNF0G000D8RDSXFWM2E0J',
  Clap: '01GHE0JD4G000AV9TSJ0TJ6D67',
  peepoHappy: '01GCW60HF80003A7ECGBKF859Y',
  WAYTOODANK: '01F6SNN2NG00084KDG590K6YRK',
  FeelsStrongMan: '01FM1BBX9R0004X8QJ9S80KVB7',
  AYAYA: '01FA841T9R000F2KCFA5ASYWAG',
  glorp: '01JBHV8XW010J41MMEJ0HEVXGE',
  AlienDance: '01GGA4YJ1R000BT5S1SGB5R6SH'
};

const START_DONATED = 500;
const DAY = 86_400_000;
const addMonths = (from: number, months: number) => {
  const date = new Date(from);
  date.setMonth(date.getMonth() + months);
  return date.getTime();
};
const roundUp = (cents: number) => Math.max(100, Math.ceil(cents / 100) * 100);

const shopBadge = (item: Item): Badge => ({ slug: item.slug, name: item.name, kind: 'shop' });

const Tile: FC<{
  badge: Badge;
  size: number;
  animated?: boolean;
  locked?: boolean;
  className?: string;
  label?: boolean;
}> = ({ badge, size, animated = false, locked = false, className, label = true }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img
    src={src(badge, animated, size)}
    alt={label ? badge.name : ''}
    title={badge.name}
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={clsx(
      'shrink-0 transition-[filter,opacity]',
      locked && 'blur-[3px] opacity-70',
      className
    )}
  />
);

const Section: FC<{
  id: string;
  step: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
  aside?: ReactNode;
}> = ({ id, step, eyebrow, title, children, aside }) => (
  <section id={id} className="panel scroll-mt-24">
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--line)] text-ui font-bold text-primary-300 tabular">
          {step}
        </span>
        <div>
          <p className="text-meta text-primary-400">{eyebrow}</p>
          <h2 className="text-h2 leading-tight">{title}</h2>
        </div>
      </div>
      {aside}
    </div>
    {children}
  </section>
);

const Switch: FC<{ on: boolean; onChange: (on: boolean) => void; children: ReactNode }> = ({
  on,
  onChange,
  children
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    onClick={() => onChange(!on)}
    className="flex items-center gap-2.5 text-ui font-semibold text-primary-200"
  >
    <span
      className={clsx(
        'relative h-5 w-9 rounded-full transition-colors',
        on ? 'bg-mod' : 'bg-[var(--line-strong)]'
      )}
    >
      <span
        className={clsx(
          'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left]',
          on ? 'left-[18px]' : 'left-0.5'
        )}
      />
    </span>
    {children}
  </button>
);

interface ChatLine {
  name: string;
  color: string;
  badge: Badge | null;
  animated: boolean;
  text: string;
}

const Message: FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(' ').map((word, index) =>
      EMOTES[word] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={index}
          src={`https://cdn.7tv.app/emote/${EMOTES[word]}/1x.webp`}
          alt={word}
          title={word}
          className="inline-block h-7 w-auto align-middle mx-0.5 -my-1.5"
        />
      ) : (
        <span key={index}>{word} </span>
      )
    )}
  </>
);

const Chat: FC<{ lines: ChatLine[] }> = ({ lines }) => (
  <div className="rounded-md bg-[#0e0e10] px-3 py-2 text-[13px] leading-[2] text-[#efeff1]">
    {lines.map((line, index) => (
      <p key={index} className="min-w-0 break-words">
        {line.badge && (
          <Tile
            badge={line.badge}
            size={18}
            animated={line.animated}
            label={false}
            className="inline-block align-[-4px] mr-1 rounded-[3px]"
          />
        )}
        <b style={{ color: line.color }}>{line.name}</b>
        <span>: </span>
        <Message text={line.text} />
      </p>
    ))}
  </div>
);

// seven pills, one colour each, revealed left to right as one bar
const PILLS = 7;
const GAP = 8;
const reach = (units: number) => {
  let whole = Math.floor(units);
  let part = units - whole;
  if (part === 0 && whole > 0) {
    whole -= 1;
    part = 1;
  }
  const pill = `((100% - ${GAP * (PILLS - 1)}px) / ${PILLS})`;
  return `inset(0 calc(100% - (${whole} * (${pill} + ${GAP}px) + ${part} * ${pill})) 0 0)`;
};

const Pills: FC<{ fill?: boolean; style?: CSSProperties; className?: string }> = ({
  fill,
  style,
  className
}) => (
  <div
    className={clsx('absolute inset-0 grid grid-cols-7', className)}
    style={{ gap: GAP, ...style }}
  >
    {Array.from({ length: PILLS }, (_, index) => (
      <div
        key={index}
        className={clsx('relative overflow-hidden rounded-full', !fill && 'bg-[var(--line)]')}
      >
        {fill && <div className="absolute inset-0" style={{ background: TUBE[index] }} />}
      </div>
    ))}
  </div>
);

export const SupportPrototype: FC<{
  topCents: number;
  login: string | null;
  color: string | null;
}> = ({ topCents, login, color }) => {
  const { t } = useI18n();
  const usd = (cents: number) => t.money(cents, 'USD').replace(/[.,]00(?=\D*$)/, '');
  const dollars = (cents: number) => usd(Math.ceil(cents / 100) * 100);
  const day = (time: number) => t.date(new Date(time).toISOString());
  const me = (login ?? 'you').toLowerCase();

  const [now, setNow] = useState<number | null>(null);
  const [donated, setDonated] = useState(START_DONATED);
  const [owned, setOwned] = useState<string[]>([]);
  const [everPatron, setEverPatron] = useState(false);
  const [cart, setCart] = useState<Line[]>([]);
  const [trying, setTrying] = useState<string | null>(null);
  const [plan, setPlan] = useState<'month' | 'year'>('year');
  const [until, setUntil] = useState<Record<string, number>>({});
  const [giftTo, setGiftTo] = useState('');
  const [giftMonths, setGiftMonths] = useState(3);
  const [anonymous, setAnonymous] = useState(false);
  const [equipped, setEquipped] = useState('supporter-sky');
  const [wantAnimated, setWantAnimated] = useState(true);
  const [giving, setGiving] = useState(1000);
  const [customOpen, setCustomOpen] = useState(false);
  const [customText, setCustomText] = useState('10');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => setNow(Date.now()), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const priceOf = (slug: string) => ITEMS.find((item) => item.slug === slug)?.cents ?? 0;
  const shopCents = owned.reduce((sum, slug) => sum + priceOf(slug), 0);
  const total = donated + shopCents;
  const topAt = topCents + 1;
  const isTop = total >= topAt;
  // a patron holds green whatever they gave, the ladder above it still needs money
  const counted = everPatron ? Math.max(total, 100) : total;
  const myUntil = until[me] ?? 0;
  const patron = now !== null && myUntil > now;
  const animated = patron && wantAnimated;

  const unlocked = useMemo(() => {
    const slugs: string[] = [];
    for (const step of LADDER) if (counted >= step.cents) slugs.push(step.slug);
    if (isTop) slugs.push(...CROWN);
    if (patron) slugs.push('patron');
    return slugs;
  }, [counted, isTop, patron]);

  const mine: Badge[] = [
    ...(login ? [VERIFIED] : []),
    ...unlocked.map((slug) => NEON[slug]!),
    ...ITEMS.filter((item) => owned.includes(item.slug)).map(shopBadge)
  ];
  const tryItem = trying ? ITEMS.find((item) => item.slug === trying) : undefined;
  const worn = mine.find((badge) => badge.slug === equipped) ?? null;
  const shown = tryItem ? shopBadge(tryItem) : worn;
  const shownAnimated = wantAnimated && (patron || Boolean(tryItem));

  const STEPS = [
    ...LADDER.map((step) => ({ ...step, label: step.cents === 100 ? 'Any' : dollars(step.cents) })),
    { cents: topAt, slug: 'top-supporter', label: dollars(topAt) }
  ];
  const after = total + giving;
  const next = STEPS.find((step) => counted < step.cents);

  // where on the seven pills an amount lands, in pills
  const units = (cents: number) => {
    let from = 0;
    for (const [index, step] of STEPS.entries()) {
      if (cents < step.cents) return index + Math.max(0, cents - from) / (step.cents - from);
      from = step.cents;
    }
    return PILLS;
  };

  const lineCents = (line: Line) => {
    if (line.type === 'support') return line.cents;
    if (line.type === 'badge') return priceOf(line.slug);
    if (line.type === 'plan') return PLANS.find((one) => one.key === line.plan)!.cents;
    return GIFTS.find((one) => one.months === line.months)!.cents;
  };
  const cartCents = cart.reduce((sum, line) => sum + lineCents(line), 0);
  const cartSupport = cart.find((line) => line.type === 'support');
  const supportInCart = cartSupport?.type === 'support' && cartSupport.cents === giving;
  const cartPlan = cart.find((line) => line.type === 'plan');
  const countsTowardTotal = cart.reduce(
    (sum, line) => sum + (line.type === 'support' || line.type === 'badge' ? lineCents(line) : 0),
    0
  );

  const freshNames = (before: number, afterTotal: number) =>
    STEPS.filter((step) => before < step.cents && afterTotal >= step.cents)
      .map((step) => NEON[step.slug]!.name)
      .join(' and ');

  const extend = (to: string, months: number) => {
    const end = addMonths(Math.max(until[to] ?? 0, now ?? Date.now()), months);
    setUntil((map) => ({ ...map, [to]: end }));
    return end;
  };

  const put = (line: Line) =>
    setCart((list) => {
      const at = list.findIndex((one) => one.key === line.key);
      if (at === -1) return [...list, line];
      return list.map((one, index) => (index === at ? line : one));
    });
  const drop = (key: string) => setCart((list) => list.filter((one) => one.key !== key));

  const pick = (cents: number) => {
    setGiving(cents);
    setCustomText(String(cents / 100));
    setCustomOpen(!AMOUNTS.includes(cents));
  };

  const checkout = () => {
    if (!cart.length) return;
    const bits: string[] = [];
    for (const line of cart) {
      if (line.type === 'support') bits.push(`${usd(line.cents)} support`);
      if (line.type === 'badge') bits.push(ITEMS.find((item) => item.slug === line.slug)!.name);
      if (line.type === 'plan') {
        const end = extend(me, PLANS.find((one) => one.key === line.plan)!.months);
        bits.push(`Patron until ${day(end)}`);
      }
      if (line.type === 'gift') {
        extend(line.to, line.months);
        bits.push(`${line.months} months for ${line.to}`);
      }
    }
    const support = cart.reduce((sum, line) => sum + (line.type === 'support' ? line.cents : 0), 0);
    const badges = cart.flatMap((line) => (line.type === 'badge' ? [line.slug] : []));
    setDonated((value) => value + support);
    setOwned((list) => [...list, ...badges]);
    if (cartPlan) setEverPatron(true);
    if (badges.length) setEquipped(badges[badges.length - 1]!);
    setTrying(null);
    setCart([]);
    const fresh = freshNames(counted, total + countsTowardTotal);
    setToast(`Thank you! ${bits.join(', ')}.${fresh ? ` Unlocked ${fresh}.` : ''}`);
  };

  const gift = (event: FormEvent) => {
    event.preventDefault();
    const to = giftTo.trim().replace(/^@/, '').toLowerCase();
    if (!/^[a-z0-9_]{3,25}$/.test(to)) {
      setToast('That is not a Twitch login.');
      return;
    }
    put({ key: `gift-${to}`, type: 'gift', to, months: giftMonths, anonymous });
    setGiftTo('');
  };

  const expire = () => {
    setUntil((map) => ({ ...map, [me]: 0 }));
    setToast('Patron ran out. Your badges stay and stand still again.');
  };

  const reset = () => {
    setDonated(START_DONATED);
    setOwned([]);
    setEverPatron(false);
    setCart([]);
    setTrying(null);
    setUntil({});
    setEquipped('supporter-sky');
    setToast('Reset to $5 of support.');
  };

  const zero = () => {
    reset();
    setDonated(0);
    setEquipped('verified');
    setToast('Reset to somebody who never gave anything.');
  };

  const lines: ChatLine[] = [
    {
      name: login ?? 'you',
      color: color ?? '#4ADE80',
      badge: shown,
      animated: shownAnimated,
      text: 'thanks for the stream FeelsStrongMan'
    },
    {
      name: 'nightowl',
      color: '#9ACD32',
      badge: shopBadge(ITEMS[1]!),
      animated: true,
      text: 'that clutch EZ Clap'
    },
    {
      name: 'cozyviewer',
      color: '#FF69B4',
      badge: NEON['supporter-violet']!,
      animated: false,
      text: 'gg peepoHappy'
    },
    {
      name: 'frostbyte',
      color: '#1E90FF',
      badge: PATRON,
      animated: true,
      text: 'chat is cooking WAYTOODANK'
    },
    {
      name: 'mira',
      color: '#B57EDC',
      badge: NEON['supporter-rose']!,
      animated: true,
      text: 'AlienDance AlienDance'
    },
    {
      name: 'lurker99',
      color: '#DAA520',
      badge: null,
      animated: false,
      text: 'first time here AYAYA'
    },
    {
      name: 'glorpfan',
      color: '#2E8B57',
      badge: shopBadge(ITEMS[4]!),
      animated: false,
      text: 'glorp'
    }
  ];

  const daysLeft = (end: Date) =>
    now === null ? null : Math.max(0, Math.ceil((end.getTime() - now) / DAY));

  const describe = (line: Line): { badge: Badge; title: string; note: string } => {
    if (line.type === 'support')
      return {
        badge: NEON[(next ?? STEPS[STEPS.length - 1]!).slug]!,
        title: 'Support',
        note: 'One-time'
      };
    if (line.type === 'badge') {
      const item = ITEMS.find((one) => one.slug === line.slug)!;
      return { badge: shopBadge(item), title: item.name, note: 'Shop badge, yours for good' };
    }
    if (line.type === 'plan')
      return {
        badge: PATRON,
        title: `Patron, ${line.plan === 'year' ? 'yearly' : 'monthly'}`,
        note: `Renews every ${line.plan === 'year' ? 'year' : 'month'}, cancel any time`
      };
    return {
      badge: PATRON,
      title: `Gift for ${line.to}`,
      note: `${line.months} ${line.months === 1 ? 'month' : 'months'}, once${line.anonymous ? ', anonymous' : ''}`
    };
  };

  return (
    <div className="pt-10 pb-28 lg:pb-16">
      <p className="mx-auto mb-8 max-w-3xl rounded-md border border-founder/40 bg-founder/10 px-4 py-2.5 text-center text-ui text-primary-200">
        <b className="text-founder">Prototype.</b> Nothing here charges anything.{' '}
        <button
          type="button"
          onClick={reset}
          className="underline underline-offset-2 hover:text-primary-100"
        >
          Reset to $5
        </button>{' '}
        ·{' '}
        <button
          type="button"
          onClick={zero}
          className="underline underline-offset-2 hover:text-primary-100"
        >
          Reset to $0
        </button>
      </p>

      <header className="pb-10 text-center">
        <h1 className="text-h1 mb-3">Support moddex</h1>
        <p className="text-lead text-primary-300 max-w-prose mx-auto mb-4">
          moddex is free and stays free. Help keep it running and your name in chat gets something
          to show for it.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <div className="flex flex-col gap-6 min-w-0">
          <section className="panel">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
              <div>
                <p className="text-meta text-primary-400">
                  {login ? `Signed in as ${login}` : 'Not signed in'}
                </p>
                <h2 className="text-h2 leading-tight">Your badge in chat</h2>
              </div>
              {patron && (
                <p className="text-ui text-primary-400">
                  Patron until {day(myUntil)},{' '}
                  <button type="button" onClick={expire} className="underline underline-offset-2">
                    let it run out
                  </button>
                </p>
              )}
            </div>
            {!login ? (
              <p className="text-ui text-primary-300">
                Sign in with Twitch and <b>Verified</b> is yours, free. Everything you get here is
                picked from this row.
              </p>
            ) : (
              <>
                <p className="text-ui text-primary-400 mb-3">
                  Chat shows one badge next to your name. Pick it here, or none at all.
                </p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Badge in chat">
                  {[null, ...mine].map((badge) => {
                    const wearing = (worn?.slug ?? null) === (badge?.slug ?? null);
                    return (
                      <button
                        key={badge?.slug ?? 'none'}
                        type="button"
                        role="radio"
                        aria-checked={wearing}
                        onClick={() => {
                          setTrying(null);
                          setEquipped(badge?.slug ?? 'none');
                        }}
                        className={clsx(
                          'flex items-center gap-2.5 rounded-lg border py-1.5 pl-1.5 pr-3 transition-colors',
                          wearing
                            ? 'border-mod bg-mod/10'
                            : 'border-[var(--line)] hover:border-[var(--line-strong)]'
                        )}
                      >
                        {badge ? (
                          <Tile badge={badge} size={32} animated={animated} />
                        ) : (
                          <span className="h-8 w-8 rounded-md border border-dashed border-[var(--line-strong)]" />
                        )}
                        <span className="text-left">
                          <span className="block text-ui font-semibold leading-tight">
                            {badge?.name ?? 'None'}
                          </span>
                          <span
                            className={clsx(
                              'flex items-center gap-1 text-micro',
                              wearing ? 'text-mod font-bold' : 'text-primary-400'
                            )}
                          >
                            {wearing && <CheckIcon size={11} />}
                            {wearing
                              ? 'In chat'
                              : !badge
                                ? 'Take off'
                                : badge.slug === 'verified'
                                  ? 'Free'
                                  : 'Wear'}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {patron && (
                  <label className="mt-4 flex w-fit cursor-pointer items-center gap-2.5 text-ui text-primary-200">
                    <input
                      type="checkbox"
                      checked={wantAnimated}
                      onChange={(event) => setWantAnimated(event.target.checked)}
                      className="h-4 w-4 accent-[var(--mod)]"
                    />
                    Animated in chat
                    <span className="text-micro text-primary-400">patron</span>
                  </label>
                )}
              </>
            )}
          </section>

          <Section id="support" step="1" eyebrow="One-time, any amount, it adds up" title="Support">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <p className="text-ui text-primary-400">
                Your total{' '}
                <b className="text-h3 font-extrabold text-primary-100 tabular ml-1">
                  {dollars(total)}
                </b>
              </p>
              {next ? (
                <p className="flex items-center gap-2 text-ui text-primary-400">
                  <Tile badge={NEON[next.slug]!} size={20} />
                  <span>
                    <b className="text-primary-100">{NEON[next.slug]!.name}</b> at{' '}
                    {dollars(next.cents)}, {dollars(next.cents - total)} to go
                  </span>
                </p>
              ) : (
                <p className="text-ui text-primary-400">Every colour unlocked</p>
              )}
            </div>

            <div className="relative h-2.5 mb-5">
              <Pills />
              <Pills
                fill
                className="opacity-35 transition-[clip-path] duration-700 ease-out"
                style={{ clipPath: reach(units(after)) }}
              />
              <Pills
                fill
                className="transition-[clip-path] duration-700 ease-out"
                style={{ clipPath: reach(units(counted)) }}
              />
            </div>

            <div className="grid gap-2 grid-cols-4 sm:grid-cols-7 mb-6">
              {STEPS.map((step) => {
                const have = counted >= step.cents;
                const soon = !have && after >= step.cents;
                const needed = roundUp(step.cents - total);
                return (
                  <button
                    key={step.slug}
                    type="button"
                    disabled={have}
                    onClick={() => pick(needed)}
                    title={have ? 'Unlocked' : `${usd(needed)} gets you ${NEON[step.slug]!.name}`}
                    className={clsx(
                      'rounded-lg border py-3 flex flex-col items-center gap-2 transition-colors',
                      have
                        ? 'border-mod/50 cursor-default'
                        : soon
                          ? 'border-mod bg-mod/10'
                          : 'border-[var(--line)] hover:border-[var(--line-strong)] hover:bg-[var(--raised)]'
                    )}
                  >
                    <Tile badge={NEON[step.slug]!} size={40} locked={!have && !soon} />
                    <span className="text-meta font-semibold tabular">{step.label}</span>
                    <span className="text-micro text-primary-400 -mt-1.5 flex items-center gap-1">
                      {have && <CheckIcon size={12} />}
                      {step.slug === 'top-supporter' ? 'Top' : NEON[step.slug]!.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {AMOUNTS.map((cents) => (
                <button
                  key={cents}
                  type="button"
                  onClick={() => pick(cents)}
                  className={clsx('option', !customOpen && giving === cents && 'is-active')}
                >
                  <span className="tabular font-bold">{usd(cents)}</span>
                </button>
              ))}
              {customOpen ? (
                <span className="search is-compact w-28 !border-mod">
                  <span aria-hidden="true" className="text-primary-400">
                    $
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step="1"
                    value={customText}
                    onChange={(event) => {
                      setCustomText(event.target.value);
                      setGiving(Math.max(0, Math.round(Number(event.target.value) || 0)) * 100);
                    }}
                    aria-label="Amount in dollars"
                    className="tabular"
                    autoFocus
                  />
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setCustomText(String(giving / 100));
                    setCustomOpen(true);
                  }}
                  className="option"
                >
                  <span className="font-bold">Custom</span>
                </button>
              )}
              <button
                type="button"
                disabled={giving < 100}
                onClick={() => {
                  put({ key: 'support', type: 'support', cents: giving });
                  setToast(`${usd(giving)} support is in your cart.`);
                }}
                className={clsx(
                  'btn ml-auto disabled:opacity-50',
                  supportInCart && 'btn-soft !text-mod'
                )}
              >
                {supportInCart ? (
                  <>
                    <CheckIcon size={16} /> In cart
                  </>
                ) : cartSupport ? (
                  `Change to ${usd(giving)}`
                ) : (
                  `Add ${usd(giving)}`
                )}
              </button>
            </div>
            <p className="text-ui text-primary-400 mt-3 h-5">
              {freshNames(counted, after) ? `This unlocks ${freshNames(counted, after)}` : ''}
            </p>
          </Section>

          <Section id="patron" step="2" eyebrow="Monthly or yearly" title="Patron">
            <div className="grid gap-3 sm:grid-cols-3 mb-5">
              {[
                {
                  badge: PATRON,
                  title: 'A badge of its own',
                  text: 'Teal neon, yours to wear for as long as you stay.'
                },
                {
                  badge: NEON.supporter!,
                  title: 'Green comes with it',
                  text: 'The first colour unlocks the day you start, and it stays yours.'
                },
                {
                  badge: VERIFIED,
                  title: 'Everything you wear moves',
                  text: 'Verified, your colours and your shop badges. Stop any time and they just stand still again.'
                }
              ].map((perk) => (
                <div
                  key={perk.title}
                  className="rounded-lg border border-[var(--line)] p-4 flex gap-3"
                >
                  <Tile badge={perk.badge} size={40} animated={wantAnimated} />
                  <div>
                    <p className="text-ui font-semibold">{perk.title}</p>
                    <p className="text-meta text-primary-400">{perk.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-[var(--line)] p-4 flex flex-col">
                <p className="text-meta text-primary-400 mb-3">For yourself</p>
                <div className="grid grid-cols-2 gap-2 mb-4">
                  {PLANS.map((one) => (
                    <button
                      key={one.key}
                      type="button"
                      onClick={() => setPlan(one.key)}
                      className={clsx(
                        'option !h-auto flex-col !items-start !gap-0 py-2.5',
                        plan === one.key && 'is-active'
                      )}
                    >
                      <span className="text-ui">{one.label}</span>
                      <span className="text-h3 font-extrabold tabular text-primary-100">
                        {usd(one.cents)}
                      </span>
                      <span className="text-micro text-mod font-bold h-4">{one.note}</span>
                    </button>
                  ))}
                </div>
                <div className="mt-auto">
                  <button
                    type="button"
                    onClick={() => put({ key: 'plan', type: 'plan', plan })}
                    className={clsx(
                      'btn w-full',
                      cartPlan?.type === 'plan' && cartPlan.plan === plan && 'btn-soft !text-mod'
                    )}
                  >
                    {cartPlan?.type === 'plan' && cartPlan.plan === plan ? (
                      <>
                        <CheckIcon size={16} /> In cart
                      </>
                    ) : patron ? (
                      `Add a ${plan === 'year' ? 'year' : 'month'}`
                    ) : (
                      `Add ${plan === 'year' ? 'yearly' : 'monthly'}`
                    )}
                  </button>
                  <p className="text-ui text-primary-400 mt-2.5 h-5">
                    Time stacks, it always adds to the end.
                  </p>
                </div>
              </div>

              <form
                onSubmit={gift}
                className="rounded-lg border border-[var(--line)] p-4 flex flex-col"
              >
                <p className="text-meta text-primary-400 mb-3">Gift to someone on Twitch</p>
                <label className="block mb-2">
                  <span className="sr-only">Twitch login</span>
                  <span className="search is-compact">
                    <span aria-hidden="true" className="text-primary-400">
                      @
                    </span>
                    <input
                      value={giftTo}
                      onChange={(event) => setGiftTo(event.target.value)}
                      placeholder="twitch login"
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </span>
                </label>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {GIFTS.map((one) => (
                    <button
                      key={one.months}
                      type="button"
                      onClick={() => setGiftMonths(one.months)}
                      className={clsx(
                        'option !h-auto flex-col !gap-0 py-1.5',
                        giftMonths === one.months && 'is-active'
                      )}
                    >
                      <span className="text-ui font-bold">{one.months} mo</span>
                      <span className="text-meta text-primary-400 tabular">{usd(one.cents)}</span>
                    </button>
                  ))}
                </div>
                <div className="mt-auto">
                  <button type="submit" className="btn w-full">
                    Add gift
                  </button>
                  <div className="mt-2.5 flex items-center justify-between gap-3 h-5">
                    <Switch on={anonymous} onChange={setAnonymous}>
                      Anonymous
                    </Switch>
                    <span className="text-meta text-primary-400">Paid once, never renews</span>
                  </div>
                </div>
              </form>
            </div>
          </Section>

          <Section
            id="shop"
            step="3"
            eyebrow="Wear it forever, with or without Patron"
            title="Shop"
          >
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 auto-rows-fr">
              {ITEMS.map((item) => {
                const badge = shopBadge(item);
                const have = owned.includes(item.slug);
                const inCart = cart.some((line) => line.key === `badge-${item.slug}`);
                const wearing = worn?.slug === item.slug;
                const isTrying = trying === item.slug;
                const left = item.limited ? daysLeft(item.limited.until) : null;
                return (
                  <div
                    key={item.slug}
                    className={clsx(
                      'rounded-lg border p-3 flex flex-col items-center text-center transition-colors',
                      item.limited ? 'border-vip/50 bg-vip/5' : 'border-[var(--line)]',
                      (isTrying || inCart) && '!border-mod'
                    )}
                  >
                    <p
                      className={clsx(
                        'text-micro font-bold uppercase tracking-wide h-4 mb-2',
                        isTrying ? 'text-mod' : 'text-vip'
                      )}
                    >
                      {isTrying
                        ? 'Previewing'
                        : item.limited
                          ? `${item.limited.label}${left === null ? '' : `, ${left} days left`}`
                          : ''}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        have ? setEquipped(item.slug) : setTrying(isTrying ? null : item.slug)
                      }
                      className="mb-2 rounded-lg"
                      aria-label={have ? `Wear ${item.name}` : `Preview ${item.name} in chat`}
                      title={have ? 'Wear it' : 'Preview it in chat'}
                    >
                      <Tile badge={badge} size={64} animated={have ? animated : wantAnimated} />
                    </button>
                    <p className="text-ui font-bold">{item.name}</p>
                    <p className="text-meta text-primary-400 tabular mb-3">
                      {have ? 'Owned' : usd(item.cents)}
                    </p>
                    {have ? (
                      <button
                        type="button"
                        disabled={wearing}
                        onClick={() => {
                          setTrying(null);
                          setEquipped(item.slug);
                        }}
                        className={clsx(
                          'btn btn-soft !h-9 w-full mt-auto',
                          wearing && 'opacity-60 cursor-default'
                        )}
                      >
                        {wearing ? 'In chat' : 'Wear'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          inCart
                            ? drop(`badge-${item.slug}`)
                            : put({ key: `badge-${item.slug}`, type: 'badge', slug: item.slug })
                        }
                        className={clsx('btn !h-9 w-full mt-auto', inCart && 'btn-soft !text-mod')}
                      >
                        {inCart ? (
                          <>
                            <CheckIcon size={16} />
                            In cart
                          </>
                        ) : (
                          'Add to cart'
                        )}
                      </button>
                    )}
                  </div>
                );
              })}

              <div className="rounded-lg border border-dashed border-[var(--line)] p-3 flex flex-col items-center text-center">
                <p className="text-micro font-bold uppercase tracking-wide h-4 mb-2 text-primary-400">
                  Coming
                </p>
                <Tile
                  badge={{ slug: UPCOMING.slug, name: UPCOMING.name, kind: 'shop' }}
                  size={64}
                  locked
                  className="mb-2"
                />
                <p className="text-ui font-bold">{UPCOMING.name}</p>
                <p className="text-meta text-primary-400 mb-3">{UPCOMING.when}</p>
                <button
                  type="button"
                  disabled
                  className="btn btn-soft !h-9 w-full mt-auto opacity-50 cursor-default"
                >
                  Soon
                </button>
              </div>
            </div>
          </Section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <div className="panel">
            <div className="flex items-center justify-between mb-4">
              <p className="text-meta text-primary-400">Your chat</p>
              <Switch on={wantAnimated} onChange={setWantAnimated}>
                Animated
              </Switch>
            </div>
            <div className="flex items-center gap-4 mb-4">
              {shown ? (
                <Tile
                  key={`${shown.slug}-${shownAnimated}`}
                  badge={shown}
                  size={56}
                  animated={shownAnimated}
                />
              ) : (
                <span className="h-14 w-14 rounded-lg border border-dashed border-[var(--line)]" />
              )}
              <div className="min-w-0">
                <p className="text-h3 font-bold truncate">{shown?.name ?? 'No badge'}</p>
                <p className="text-ui text-primary-400">
                  {tryItem ? (
                    <>
                      Preview only,{' '}
                      <button
                        type="button"
                        onClick={() => setTrying(null)}
                        className="underline underline-offset-2"
                      >
                        stop
                      </button>
                    </>
                  ) : !shown ? (
                    'Chat shows no badge'
                  ) : patron ? (
                    wantAnimated ? (
                      'Moving, you are a patron'
                    ) : (
                      'Animation off'
                    )
                  ) : (
                    'Moves with Patron'
                  )}
                </p>
              </div>
            </div>
            <Chat lines={lines} />
          </div>

          <div id="cart" className="panel scroll-mt-24">
            <div className="flex items-baseline justify-between mb-3">
              <p className="text-meta text-primary-400">Cart</p>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-meta text-primary-400 underline"
                >
                  Empty
                </button>
              )}
            </div>
            {cart.length === 0 ? (
              <p className="text-ui text-primary-400">
                Support, Patron, gifts and badges all land here, and you pay once.
              </p>
            ) : (
              <>
                <ul className="flex flex-col gap-3 mb-4">
                  {cart.map((line) => {
                    const { badge, title, note } = describe(line);
                    return (
                      <li key={line.key} className="flex items-center gap-3">
                        <Tile badge={badge} size={28} />
                        <span className="flex-1 min-w-0">
                          <span className="block text-ui font-semibold truncate">{title}</span>
                          <span className="block text-micro text-primary-400 truncate">{note}</span>
                        </span>
                        <span className="text-ui text-primary-300 tabular">
                          {usd(lineCents(line))}
                        </span>
                        <button
                          type="button"
                          onClick={() => drop(line.key)}
                          aria-label={`Remove ${title}`}
                          className="text-primary-400 hover:text-primary-100 px-1"
                        >
                          ×
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="flex items-baseline justify-between border-t border-[var(--line)] pt-3 mb-1">
                  <span className="text-ui font-semibold">Total</span>
                  <span className="text-h3 font-extrabold tabular">{usd(cartCents)}</span>
                </div>
                <p className="text-meta text-primary-400 mb-4 min-h-5">
                  {countsTowardTotal > 0 &&
                    `Your total becomes ${dollars(total + countsTowardTotal)}${
                      freshNames(counted, total + countsTowardTotal)
                        ? `, unlocking ${freshNames(counted, total + countsTowardTotal)}`
                        : ''
                    }.`}
                </p>
                <button type="button" onClick={checkout} className="btn w-full">
                  Pay {usd(cartCents)}
                </button>
                <p className="text-micro text-primary-400 mt-2 text-center">
                  Card, TWINT, PayPal and more, through Stripe
                </p>
              </>
            )}
          </div>
        </aside>
      </div>

      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-[var(--raised)] px-4 py-3 lg:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <span className="text-ui text-primary-300 flex-1">
              {cart.length} in cart, <b className="text-primary-100 tabular">{usd(cartCents)}</b>
            </span>
            <a href="#cart" className="btn">
              Check out
            </a>
          </div>
        </div>
      )}

      <div
        role="status"
        aria-live="polite"
        className={clsx(
          'fixed bottom-20 lg:bottom-6 left-1/2 z-50 -translate-x-1/2 max-w-[min(32rem,calc(100vw-32px))] rounded-lg border border-[var(--line)] bg-[var(--raised)] px-4 py-3 text-ui shadow-lg transition-all duration-300',
          toast ? 'opacity-100 translate-y-0' : 'pointer-events-none opacity-0 translate-y-2'
        )}
      >
        {toast}
      </div>
    </div>
  );
};

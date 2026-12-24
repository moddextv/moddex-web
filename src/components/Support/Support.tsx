'use client';

import clsx from 'clsx';
import { signIn } from 'next-auth/react';
import { usePathname, useRouter } from 'next/navigation';
import { CSSProperties, FC, FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import { CheckIcon, GiftIcon, TwitchIcon } from '@/components/Icons';
import { useI18n } from '@/i18n/context';
import { useAction } from '@/hooks/useAction';
import { findGiftRecipient, redeemCode, setPatronRenewal, startCart } from '@/actions/shop';
import { setChatBadgeAnimate, setSelectedUserChatBadge } from '@/actions/settings';
import { GIFTS, MAX_GIFTS, PLANS, type GiftMonths, type PlanKey } from '@/misc/shop';
import { signInOptions } from '@/utils/signIn';
import { asLocale, localePath } from '@/i18n/locales';
import { BadgeTile, ChatBadgePicker, Wearable } from '@/components/ChatBadgePicker';
import { LocaleLink } from '@/components/UI/LocaleLink';
import { Select } from '@/components/UI/Select';

export type { Wearable };

export interface ShopItem {
  slug: string;
  name: string;
  cents: number;
  until: string | null;
  fresh: boolean;
  retired: boolean;
}

export interface Upcoming {
  slug: string;
  name: string;
  from: string;
  until: string | null;
}

export interface Step {
  slug: string;
  cents: number;
}

export interface Me {
  login: string;
  color: string | null;
  totalCents: number;
  top: boolean;
  wearable: Wearable[];
  selected: string | null;
  animate: boolean;
  patronUntil: string | null;
  patronVia: 'admin' | null;
  renews: boolean;
  cancelling: boolean;
  gifts: { months: number; from: string | null; design?: string | null }[];
}

type Line =
  | { key: string; type: 'support'; cents: number }
  | { key: string; type: 'plan'; plan: PlanKey }
  | { key: string; type: 'gift'; to: string; months: GiftMonths; anonymous: boolean }
  | { key: string; type: 'badge'; slug: string }
  | { key: string; type: 'designGift'; slug: string; to: string; anonymous: boolean };

const CART_KEY = 'moddex-cart';
const AMOUNTS = [500, 1000, 1500, 2500];
const TUBE = ['#22C55E', '#38BDF8', '#A855F7', '#F43F5E', '#F97316', '#D946EF', '#FACC15'];
const PILLS = 7;
const GAP = 8;
const DAY = 86_400_000;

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

type Filter = 'all' | 'new' | 'limited' | 'owned';
type Sort = 'featured' | 'priceUp' | 'priceDown';
const FILTERS: Filter[] = ['all', 'new', 'limited', 'owned'];
const SORTS: Sort[] = ['featured', 'priceUp', 'priceDown'];
const TEASER = 6;

const roundUp = (cents: number) => Math.max(100, Math.ceil(cents / 100) * 100);

const Section: FC<{
  id: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
}> = ({ id, eyebrow, title, children }) => (
  <section id={id} className="panel scroll-mt-24">
    <div className="mb-5">
      <div>
        <p className="text-meta text-primary-400">{eyebrow}</p>
        <h2 className="text-h2 leading-tight">{title}</h2>
      </div>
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

interface ChatLine {
  name: string;
  color: string;
  badge: Wearable | null;
  animated: boolean;
  text: string;
}

const Chat: FC<{ lines: ChatLine[] }> = ({ lines }) => (
  <div className="rounded-md bg-[#0e0e10] px-3 py-2 text-[13px] leading-[2] text-[#efeff1]">
    {lines.map((line, index) => (
      <p key={index} className="min-w-0 break-words">
        {line.badge && (
          <BadgeTile
            slug={line.badge.slug}
            name={line.badge.name}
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

export const Support: FC<{
  locale: string;
  view: 'support' | 'shop';
  item?: string | null;
  topCents: number;
  steps: Step[];
  names: Record<string, string>;
  items: ShopItem[];
  upcoming: Upcoming | null;
  twins: string[];
  me: Me | null;
  paid: boolean;
  code?: string | null;
}> = ({
  locale,
  view,
  item,
  topCents,
  steps: ladder,
  names,
  items,
  upcoming,
  twins,
  me,
  paid,
  code
}) => {
  const { t, rich } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const usd = (cents: number) => t.money(cents, 'USD').replace(/[.,]00(?=\D*$)/, '');
  const dollars = (cents: number) => usd(Math.ceil(cents / 100) * 100);
  const day = (iso: string) => t.date(iso);
  const nameOf = (slug: string) => names[slug] ?? slug;
  const moves = (slug: string) => twins.includes(slug);
  const list = (names: string[]) =>
    new Intl.ListFormat(locale, { type: 'conjunction' }).format(names);

  const [now, setNow] = useState<number | null>(null);
  const [cart, setCart] = useState<Line[]>([]);
  const [trying, setTrying] = useState<string | null>(
    item && items.some((one) => one.slug === item) ? item : null
  );
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('featured');
  const [plan, setPlan] = useState<PlanKey>('year');
  const [giftTo, setGiftTo] = useState('');
  const [giftMonths, setGiftMonths] = useState<GiftMonths>(3);
  const [anonymous, setAnonymous] = useState(false);
  const [designAnonymous, setDesignAnonymous] = useState(false);
  const [thanks] = useState(paid);
  const [patronFor, setPatronFor] = useState<'me' | 'gift'>('me');
  const [giftingDesign, setGiftingDesign] = useState<string | null>(null);
  const [designTo, setDesignTo] = useState('');
  const [equipped, setEquipped] = useState<string | null>(me?.selected ?? null);
  const [animate, setAnimate] = useState(me?.animate ?? true);
  const [preview, setPreview] = useState(true);
  const [giving, setGiving] = useState(1000);
  const [customOpen, setCustomOpen] = useState(false);
  const [customText, setCustomText] = useState('10');
  const [toast, setToast] = useState<string | null>(null);
  const [codeText, setCodeText] = useState(code ?? '');

  useEffect(() => setNow(Date.now()), []);

  // the cart survives a cancelled checkout and is spent by a paid one
  useEffect(() => {
    if (paid) {
      sessionStorage.removeItem(CART_KEY);
      const url = new URL(window.location.href);
      url.searchParams.delete('paid');
      window.history.replaceState(window.history.state, '', url);
      // the webhook usually lands a moment after stripe sends the buyer back
      const timers = [2500, 6000, 12000].map((ms) => setTimeout(() => router.refresh(), ms));
      return () => timers.forEach(clearTimeout);
    }
    try {
      const stored: Line[] = JSON.parse(sessionStorage.getItem(CART_KEY) ?? '[]');
      if (!Array.isArray(stored)) return;
      const mine = new Set(me?.wearable.map((badge) => badge.slug) ?? []);
      const buyable = (slug: string) => items.some((one) => one.slug === slug && !one.retired);
      const stale = stored.filter(
        (line) =>
          (line.type === 'badge' && (!buyable(line.slug) || mine.has(line.slug))) ||
          (line.type === 'designGift' && !buyable(line.slug))
      );
      setCart(stored.filter((line) => !stale.includes(line)));
      if (stale.length) {
        const gone = stale.flatMap((line) =>
          line.type === 'badge' || line.type === 'designGift' ? [nameOf(line.slug)] : []
        );
        setToast(t('support.cart.dropped', { names: list([...new Set(gone)]) }));
      }
    } catch {
      sessionStorage.removeItem(CART_KEY);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paid]);

  useEffect(() => {
    if (now !== null) sessionStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, now]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const wear = useAction(setSelectedUserChatBadge, {
    onFailure: () => setEquipped(me?.selected ?? null)
  });
  const motion = useAction(setChatBadgeAnimate, { onFailure: () => setAnimate((on) => !on) });
  const renewal = useAction(setPatronRenewal);
  const lookup = useAction(findGiftRecipient);
  const pay = useAction(startCart);
  const redeem = useAction(redeemCode);

  const total = me?.totalCents ?? 0;
  const topAt = topCents + 1;
  const owned = new Set(me?.wearable.map((badge) => badge.slug) ?? []);
  const holdsGreen = owned.has('supporter');
  // a patron holds green whatever they gave, the ladder above it still needs money
  const counted = holdsGreen ? Math.max(total, ladder[0]?.cents ?? 100) : total;
  const byRole = me?.patronVia === 'admin';
  const patron =
    byRole || Boolean(me?.patronUntil && now !== null && Date.parse(me.patronUntil) > now);
  const moving = patron && animate;

  const STEPS = useMemo(
    () => [...ladder, { slug: 'top-supporter', cents: topAt }],
    [ladder, topAt]
  );
  const after = total + giving;
  const next = STEPS.find(
    (step) => counted < step.cents && !(step.slug === 'top-supporter' && me?.top)
  );

  const units = (cents: number) => {
    let from = 0;
    for (const [index, step] of STEPS.entries()) {
      if (cents < step.cents) return index + Math.max(0, cents - from) / (step.cents - from);
      from = step.cents;
    }
    return PILLS;
  };

  const itemOf = (slug: string) => items.find((item) => item.slug === slug);
  const lineCents = (line: Line) => {
    if (line.type === 'support') return line.cents;
    if (line.type === 'badge' || line.type === 'designGift') return itemOf(line.slug)?.cents ?? 0;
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

  const fresh = (before: number, afterTotal: number) =>
    STEPS.filter((step) => before < step.cents && afterTotal >= step.cents).map((step) =>
      nameOf(step.slug)
    );

  const put = (line: Line) =>
    setCart((current) => {
      const at = current.findIndex((one) => one.key === line.key);
      if (at === -1) return [...current, line];
      return current.map((one, index) => (index === at ? line : one));
    });
  const added = (line: Line) => setToast(t('support.cart.added', { name: describe(line).title }));

  // nothing else waiting: straight to stripe, otherwise it joins the cart
  const buy = (line: Line) => {
    if (cart.every((one) => one.key === line.key)) {
      put(line);
      void checkout([line]);
      return;
    }
    put(line);
    added(line);
  };
  const drop = (key: string) => setCart((current) => current.filter((one) => one.key !== key));

  const pick = (cents: number) => {
    setGiving(cents);
    setCustomText(String(cents / 100));
    setCustomOpen(!AMOUNTS.includes(cents));
  };

  const choose = (slug: string | null) => {
    setTrying(null);
    if (!me || slug === equipped) return;
    setEquipped(slug);
    void wear.run(slug ?? 'none');
  };

  const toggleAnimate = (on: boolean) => {
    setAnimate(on);
    void motion.run(on);
  };

  const gift = async (event: FormEvent) => {
    event.preventDefault();
    const typed = giftTo.trim().replace(/^@/, '');
    if (!typed) return;
    if (
      cart.filter((line) => line.type === 'gift' || line.type === 'designGift').length >= MAX_GIFTS
    ) {
      setToast(t('support.gift.tooMany', { count: MAX_GIFTS }));
      return;
    }
    const result = await lookup.run(typed);
    if (!result) return;
    if (!result.ok) {
      setToast(t('support.gift.lookupFailed'));
      return;
    }
    if (!result.data) {
      setToast(t('support.gift.unknown', { login: typed }));
      return;
    }
    const to = result.data.login;
    if (me && to === me.login.toLowerCase()) {
      setToast(t('support.gift.self'));
      return;
    }
    const line: Line = { key: `gift-${to}`, type: 'gift', to, months: giftMonths, anonymous };
    put(line);
    added(line);
    setGiftTo('');
  };

  const giftDesign = async (event: FormEvent) => {
    event.preventDefault();
    const typed = designTo.trim().replace(/^@/, '');
    if (!typed || !giftingDesign) return;
    if (
      cart.filter((line) => line.type === 'gift' || line.type === 'designGift').length >= MAX_GIFTS
    ) {
      setToast(t('support.gift.tooMany', { count: MAX_GIFTS }));
      return;
    }
    const result = await lookup.run(typed);
    if (!result) return;
    if (!result.ok) {
      setToast(t('support.gift.lookupFailed'));
      return;
    }
    if (!result.data) {
      setToast(t('support.gift.unknown', { login: typed }));
      return;
    }
    const to = result.data.login;
    if (me && to === me.login.toLowerCase()) {
      setToast(t('support.shop.giftSelf'));
      return;
    }
    put({
      key: `dgift-${giftingDesign}-${to}`,
      type: 'designGift',
      slug: giftingDesign,
      to,
      anonymous: designAnonymous
    });
    setDesignTo('');
    setGiftingDesign(null);
  };

  const submitCode = async (event: FormEvent) => {
    event.preventDefault();
    const result = await redeem.run(locale, codeText.trim());
    if (!result?.ok) {
      if (result) setToast(t('support.code.failed'));
      return;
    }
    if ('url' in result.data) {
      window.location.assign(result.data.url);
      return;
    }
    if ('refused' in result.data) {
      const why = result.data.refused;
      setToast(
        [
          'locked',
          'unknown',
          'tooFast',
          'disabled',
          'notStarted',
          'expired',
          'usedUp',
          'already',
          'alreadyPatron'
        ].includes(why)
          ? t(`support.code.${why}`)
          : t('support.code.failed')
      );
      return;
    }
    const { days, badges } = result.data.gift;
    setToast(
      [
        days ? t('support.code.days', { count: days }) : '',
        badges.length ? t('support.code.badges', { names: list(badges.map(nameOf)) }) : ''
      ]
        .filter(Boolean)
        .join(' ')
    );
    setCodeText('');
    router.refresh();
  };

  useEffect(() => {
    if (giftingDesign)
      document
        .getElementById('design-gift')
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [giftingDesign]);

  // the previewed design is the address, so a link to one opens it
  useEffect(() => {
    if (view !== 'shop' || now === null) return;
    const url = new URL(window.location.href);
    if (trying) url.searchParams.set('item', trying);
    else url.searchParams.delete('item');
    window.history.replaceState(window.history.state, '', url);
  }, [view, trying, now]);

  useEffect(() => {
    if (view === 'shop' && item)
      document.getElementById(`item-${item}`)?.scrollIntoView({ block: 'center' });
  }, [view, item]);

  // a /redeem link lands here with the code filled in
  useEffect(() => {
    if (code) document.getElementById('code')?.scrollIntoView({ block: 'center' });
  }, [code]);

  const checkout = async (lines: Line[] = cart) => {
    if (!lines.length) return;
    const supportLine = lines.find((line) => line.type === 'support');
    const planLine = lines.find((line) => line.type === 'plan');
    const result = await pay.run(view, locale, {
      supportCents: supportLine?.type === 'support' ? supportLine.cents : 0,
      plan: planLine?.type === 'plan' ? planLine.plan : null,
      gifts: lines.flatMap((line) =>
        line.type === 'gift'
          ? [{ login: line.to, months: line.months, anonymous: line.anonymous }]
          : []
      ),
      designs: lines.flatMap((line) => (line.type === 'badge' ? [line.slug] : [])),
      designGifts: lines.flatMap((line) =>
        line.type === 'designGift'
          ? [{ login: line.to, slug: line.slug, anonymous: line.anonymous }]
          : []
      )
    });
    if (!result?.ok) {
      if (result) setToast(t('support.cart.failed'));
      return;
    }
    if ('url' in result.data) {
      window.location.assign(result.data.url);
      return;
    }
    const why = result.data.refused;
    if (why.startsWith('recipient:')) {
      setToast(t('support.gift.unknown', { login: why.slice('recipient:'.length) }));
    } else if (why.startsWith('owns:')) {
      setToast(t('support.shop.theyOwn', { login: why.slice('owns:'.length) }));
    } else if (why === 'self:patron') {
      setToast(t('support.gift.self'));
      setCart((current) => current.filter((line) => line.type !== 'gift' || line.to !== me?.login));
    } else if (why === 'subscribed') {
      setToast(t('support.cart.subscribed'));
      drop('plan');
    } else if (/^(owned|design|self):/.test(why)) {
      const slug = why.slice(why.indexOf(':') + 1);
      setCart((current) =>
        current.filter(
          (line) =>
            !(
              (line.type === 'badge' && line.slug === slug && !why.startsWith('self:')) ||
              (line.type === 'designGift' && line.slug === slug && why.startsWith('self:'))
            ) && !(why.startsWith('design:') && line.type === 'designGift' && line.slug === slug)
        )
      );
      setToast(t('support.cart.dropped', { names: nameOf(slug) }));
    } else {
      setToast(t('support.cart.failed'));
    }
  };

  const tryItem = trying ? itemOf(trying) : undefined;
  const worn = me?.wearable.find((badge) => badge.slug === equipped) ?? null;
  const shown: Wearable | null = tryItem ? { slug: tryItem.slug, name: tryItem.name } : worn;
  const shownAnimated =
    preview && Boolean(shown && moves(shown.slug)) && (tryItem || !patron ? true : animate);

  const sample = (slug: string) => ({ slug, name: nameOf(slug) });
  const lines: ChatLine[] = [
    {
      name: me?.login ?? t('support.chat.you'),
      color: me?.color ?? '#4ADE80',
      badge: shown,
      animated: shownAnimated,
      text: t('support.chat.line1')
    },
    {
      name: 'nightowl',
      color: '#9ACD32',
      badge: sample('nebula'),
      animated: true,
      text: t('support.chat.line2')
    },
    {
      name: 'cozyviewer',
      color: '#FF69B4',
      badge: sample('supporter-violet'),
      animated: false,
      text: t('support.chat.line3')
    },
    {
      name: 'frostbyte',
      color: '#1E90FF',
      badge: sample('patron'),
      animated: true,
      text: t('support.chat.line4')
    },
    {
      name: 'mira',
      color: '#B57EDC',
      badge: sample('supporter-rose'),
      animated: true,
      text: 'AlienDance AlienDance'
    },
    {
      name: 'lurker99',
      color: '#DAA520',
      badge: null,
      animated: false,
      text: t('support.chat.line6')
    },
    {
      name: 'glorpfan',
      color: '#2E8B57',
      badge: sample('obsidian'),
      animated: false,
      text: 'glorp'
    }
  ];

  const daysLeft = (until: string) =>
    now === null ? null : Math.max(0, Math.ceil((Date.parse(until) - now) / DAY));

  const describe = (line: Line): { slug: string; title: string; note: string } => {
    if (line.type === 'support')
      return {
        slug: (next ?? STEPS[STEPS.length - 1]!).slug,
        title: t('support.cart.support'),
        note: t('support.cart.oneTime')
      };
    if (line.type === 'badge')
      return { slug: line.slug, title: nameOf(line.slug), note: t('support.cart.design') };
    if (line.type === 'designGift')
      return {
        slug: line.slug,
        title: t('support.cart.designGiftFor', { name: nameOf(line.slug), login: line.to }),
        note: t(
          line.anonymous ? 'support.cart.designGiftNoteAnonymous' : 'support.cart.designGiftNote'
        )
      };
    if (line.type === 'plan')
      return {
        slug: 'patron',
        title: t(line.plan === 'year' ? 'support.cart.yearly' : 'support.cart.monthly'),
        note: t(line.plan === 'year' ? 'support.cart.renewsYear' : 'support.cart.renewsMonth')
      };
    return {
      slug: 'patron',
      title: t('support.cart.giftFor', { login: line.to }),
      note: t(line.anonymous ? 'support.cart.giftNoteAnonymous' : 'support.cart.giftNote', {
        count: line.months
      })
    };
  };

  const signInButton = (wide = false) => (
    <button
      type="button"
      onClick={() => signIn('twitch', signInOptions(pathname))}
      className={clsx('btn btn-twitch', wide && 'w-full')}
    >
      <TwitchIcon size={18} color="text-white" />
      {t('support.signIn')}
    </button>
  );

  const forSale = items.filter((one) => !one.retired);
  const shelf = items
    .filter((one) => filter === 'owned' || !one.retired)
    .filter((one) =>
      filter === 'new'
        ? one.fresh
        : filter === 'limited'
          ? Boolean(one.until)
          : filter === 'owned'
            ? owned.has(one.slug)
            : true
    )
    .sort((a, b) =>
      sort === 'priceUp'
        ? a.cents - b.cents
        : sort === 'priceDown'
          ? b.cents - a.cents
          : Number(Boolean(b.until)) - Number(Boolean(a.until))
    );

  const freshAfterCart = fresh(counted, total + countsTowardTotal);
  const freshAfterGiving = fresh(counted, after);

  const previewPanelOf = (id: string | undefined) => (
    <div id={id} className="panel scroll-mt-24">
      <div className="flex items-center justify-between mb-4">
        <p className="text-meta text-primary-400">{t('support.chat.title')}</p>
        <Switch on={preview} onChange={setPreview}>
          {t('support.chat.animated')}
        </Switch>
      </div>
      <div className="flex items-center gap-4 mb-4">
        {shown ? (
          <BadgeTile
            key={`${shown.slug}-${shownAnimated}`}
            slug={shown.slug}
            name={shown.name}
            size={56}
            animated={shownAnimated}
          />
        ) : (
          <span className="h-14 w-14 rounded-lg border border-dashed border-[var(--line)]" />
        )}
        <div className="min-w-0">
          <p className="text-h3 font-bold truncate">{shown?.name ?? t('support.chat.noBadge')}</p>
          <p className="text-ui text-primary-400">
            {tryItem
              ? rich('support.chat.previewOnly', {
                  stop: (chunk) => (
                    <button
                      type="button"
                      onClick={() => setTrying(null)}
                      className="underline underline-offset-2"
                    >
                      {chunk}
                    </button>
                  )
                })
              : !shown
                ? t('support.chat.none')
                : patron
                  ? t(animate ? 'support.chat.moving' : 'support.chat.still')
                  : t('support.chat.withPatron')}
          </p>
        </div>
      </div>
      <Chat lines={lines} />
    </div>
  );

  const previewPanel = previewPanelOf('preview');

  const cartPanel = (
    <div id="cart" className="panel scroll-mt-24">
      <div className="flex items-baseline justify-between mb-3">
        <p className="text-meta text-primary-400">{t('support.cart.title')}</p>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => setCart([])}
            className="text-meta text-primary-400 underline"
          >
            {t('support.cart.empty')}
          </button>
        )}
      </div>
      {cart.length === 0 ? (
        <p className="text-ui text-primary-400">{t('support.cart.nothing')}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-3 mb-4">
            {cart.map((line) => {
              const { slug, title, note } = describe(line);
              return (
                <li key={line.key} className="flex items-center gap-3">
                  <BadgeTile slug={slug} name={title} size={28} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-ui font-semibold truncate">{title}</span>
                    <span className="block text-micro text-primary-400 truncate">{note}</span>
                  </span>
                  <span className="text-ui text-primary-300 tabular">{usd(lineCents(line))}</span>
                  <button
                    type="button"
                    onClick={() => drop(line.key)}
                    aria-label={t('support.cart.remove', { name: title })}
                    className="text-primary-400 hover:text-primary-100 px-1"
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex items-baseline justify-between border-t border-[var(--line)] pt-3 mb-1">
            <span className="text-ui font-semibold">{t('support.cart.total')}</span>
            <span className="text-h3 font-extrabold tabular">{usd(cartCents)}</span>
          </div>
          <p className="text-meta text-primary-400 mb-4 min-h-5">
            {countsTowardTotal > 0 &&
              (freshAfterCart.length
                ? t('support.cart.becomesUnlocking', {
                    total: dollars(total + countsTowardTotal),
                    names: list(freshAfterCart)
                  })
                : t('support.cart.becomes', { total: dollars(total + countsTowardTotal) }))}
          </p>
          {me ? (
            <button
              type="button"
              onClick={() => void checkout()}
              disabled={pay.pending}
              className="btn w-full"
            >
              {pay.pending
                ? t('support.cart.opening')
                : t('support.cart.pay', { amount: usd(cartCents) })}
            </button>
          ) : (
            signInButton(true)
          )}
          <p className="text-micro text-primary-400 mt-2 text-center">
            {t('support.cart.through')}
          </p>
        </>
      )}
    </div>
  );

  const codePanel = (
    <>
      {me && (
        <form id="code" onSubmit={submitCode} className="panel scroll-mt-24">
          <p className="text-meta text-primary-400 mb-3">{t('support.code.title')}</p>
          <div className="flex gap-2">
            <span className="search search-md flex-1 min-w-0">
              <input
                value={codeText}
                maxLength={64}
                autoComplete="off"
                spellCheck={false}
                aria-label={t('support.code.field')}
                onChange={(event) => setCodeText(event.target.value.toUpperCase())}
                className="tabular"
              />
            </span>
            <button
              type="submit"
              disabled={redeem.pending || !codeText.trim()}
              className="btn btn-soft shrink-0"
            >
              {t('support.code.redeem')}
            </button>
          </div>
        </form>
      )}

      {!me && (
        <div id="code" className="panel scroll-mt-24">
          <p className="text-meta text-primary-400 mb-3">{t('support.code.title')}</p>
          {code ? <p className="text-ui tabular mb-3 break-all">{code}</p> : null}
          {signInButton(true)}
        </div>
      )}
    </>
  );

  const cheapest = forSale.reduce<ShopItem | null>(
    (low, one) => (!low || one.cents < low.cents ? one : low),
    null
  );
  const PATHS = [
    {
      id: 'patron',
      slug: 'patron',
      title: t('support.paths.patron.title'),
      price: t('support.paths.patron.price', { amount: usd(PLANS[0].cents) }),
      text: t('support.paths.patron.text')
    },
    {
      id: 'designs',
      slug: cheapest?.slug ?? 'patron',
      title: t('support.paths.designs.title'),
      price: t('support.paths.designs.price', { amount: usd(cheapest?.cents ?? 399) }),
      text: t('support.paths.designs.text')
    },
    {
      id: 'support',
      slug: 'supporter',
      title: t('support.paths.give.title'),
      price: t('support.paths.give.price'),
      text: t('support.paths.give.text')
    }
  ];

  const supportView = (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
      <div className="flex min-w-0 flex-col gap-6">
        <header>
          <h1 className="text-h1 mb-3">{t('support.heading')}</h1>
          <p className="text-lead text-primary-300 max-w-prose mb-6">{t('support.lead')}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {PATHS.map((path) => (
              <a
                key={path.id}
                href={`#${path.id}`}
                className={clsx(
                  'rounded-xl border p-4 flex gap-3 sm:flex-col sm:gap-2 transition-colors hover:bg-[var(--raised)]',
                  path.id === 'patron'
                    ? 'border-mod/60 bg-mod/5'
                    : 'border-[var(--line)] hover:border-[var(--line-strong)]'
                )}
              >
                <BadgeTile slug={path.slug} name={path.title} size={40} animated={preview} />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-ui font-bold">{path.title}</span>
                  <span className="text-meta font-semibold text-primary-100">{path.price}</span>
                  <span className="text-meta text-primary-400">{path.text}</span>
                </span>
              </a>
            ))}
          </div>
          {!me && (
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <p className="text-ui text-primary-300 flex-1 min-w-60">
                {rich('support.mine.pitch', { b: (chunk) => <b>{chunk}</b> })}
              </p>
              {signInButton()}
            </div>
          )}
        </header>
        <div className="lg:hidden">{previewPanelOf(undefined)}</div>
        {me && (
          <section className="panel">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
              <div>
                <p className="text-meta text-primary-400">
                  {me
                    ? t('support.mine.signedIn', { login: me.login })
                    : t('support.mine.signedOut')}
                </p>
                <h2 className="text-h2 leading-tight">{t('support.mine.title')}</h2>
              </div>
              {byRole && <p className="text-ui text-primary-400">{t('support.mine.byRole')}</p>}
              {!byRole && patron && me?.patronUntil && (
                <p className="text-ui text-primary-400">
                  {t(me.renews ? 'support.mine.renews' : 'support.mine.until', {
                    date: day(me.patronUntil)
                  })}
                </p>
              )}
            </div>
            {!me ? (
              <div className="flex flex-wrap items-center gap-4">
                <p className="text-ui text-primary-300 flex-1 min-w-60">
                  {rich('support.mine.pitch', { b: (chunk) => <b>{chunk}</b> })}
                </p>
                {signInButton()}
              </div>
            ) : (
              <>
                <p className="text-ui text-primary-400 mb-3">{t('support.mine.pick')}</p>
                <ChatBadgePicker
                  badges={me.wearable}
                  worn={worn?.slug ?? null}
                  onChoose={choose}
                  pending={wear.pending}
                  patron={patron}
                  animate={animate}
                  onAnimate={toggleAnimate}
                  animatePending={motion.pending}
                  moves={moves}
                  label={t('support.mine.title')}
                />
              </>
            )}
          </section>
        )}
        <Section
          id="patron"
          eyebrow={t('support.patron.eyebrow')}
          title={t('support.patron.title')}
        >
          <div className="grid gap-3 sm:grid-cols-3 mb-5">
            {[
              {
                slug: 'patron',
                title: t('support.patron.perk1'),
                text: t('support.patron.perk1Text')
              },
              {
                slug: 'supporter',
                title: t('support.patron.perk2'),
                text: t('support.patron.perk2Text')
              },
              {
                slug: 'verified',
                title: t('support.patron.perk3'),
                text: t('support.patron.perk3Text')
              }
            ].map((perk) => (
              <div
                key={perk.slug}
                className="rounded-lg border border-[var(--line)] p-4 flex gap-3"
              >
                <BadgeTile slug={perk.slug} name={nameOf(perk.slug)} size={40} animated={preview} />
                <div>
                  <p className="text-ui font-semibold">{perk.title}</p>
                  <p className="text-meta text-primary-400">{perk.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div>
            <div className="flex gap-2 mb-3" role="group" aria-label={t('support.patron.title')}>
              {(['me', 'gift'] as const).map((one) => (
                <button
                  key={one}
                  type="button"
                  aria-pressed={patronFor === one}
                  onClick={() => setPatronFor(one)}
                  className={clsx('option', patronFor === one && 'is-active')}
                >
                  {t(one === 'me' ? 'support.patron.forMe' : 'support.patron.forGift')}
                </button>
              ))}
            </div>
            {patronFor === 'me' ? (
              <div className="rounded-lg border border-[var(--line)] p-4 flex flex-col">
                {byRole ? (
                  <p className="text-ui text-primary-300 mb-4">{t('support.patron.byRole')}</p>
                ) : me?.cancelling && patron ? (
                  <div className="mb-4">
                    <p className="text-ui text-primary-300 mb-3">
                      {t('support.patron.ends', { date: day(me.patronUntil!) })}
                    </p>
                    <button
                      type="button"
                      disabled={renewal.pending}
                      onClick={async () => {
                        const result = await renewal.run(true);
                        if (result?.ok) router.refresh();
                        else if (result) setToast(t('support.cart.failed'));
                      }}
                      className="btn w-full"
                    >
                      {t('support.patron.resume')}
                    </button>
                  </div>
                ) : me?.renews && patron ? (
                  <p className="text-ui text-primary-300 mb-4">
                    {rich(
                      'support.patron.subscribed',
                      {
                        link: (chunk) => (
                          <a
                            href={`${localePath(asLocale(locale), '/settings')}#patron`}
                            className="underline underline-offset-2"
                          >
                            {chunk}
                          </a>
                        )
                      },
                      { date: day(me.patronUntil!) }
                    )}
                  </p>
                ) : (
                  <>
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
                          <span className="text-ui">
                            {t(
                              one.key === 'year'
                                ? 'support.patron.yearly'
                                : 'support.patron.monthly'
                            )}
                          </span>
                          <span className="text-h3 font-extrabold tabular text-primary-100">
                            {usd(one.cents)}
                          </span>
                          <span className="text-micro text-mod font-bold h-4">
                            {one.key === 'year' ? t('support.patron.free') : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                    <div className="mt-auto">
                      <button
                        type="button"
                        onClick={() => buy({ key: 'plan', type: 'plan', plan })}
                        className={clsx(
                          'btn w-full',
                          cartPlan?.type === 'plan' &&
                            cartPlan.plan === plan &&
                            'btn-soft !text-mod'
                        )}
                      >
                        {cartPlan?.type === 'plan' && cartPlan.plan === plan ? (
                          <>
                            <CheckIcon size={16} /> {t('support.inCart')}
                          </>
                        ) : (
                          t(
                            plan === 'year'
                              ? 'support.patron.addYearly'
                              : 'support.patron.addMonthly'
                          )
                        )}
                      </button>
                      <p className="text-ui text-primary-400 mt-2.5 min-h-5">
                        {patron && me?.patronUntil
                          ? t('support.patron.startsAfter', { date: day(me.patronUntil) })
                          : t('support.patron.cancel')}
                      </p>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <form
                onSubmit={gift}
                className="rounded-lg border border-[var(--line)] p-4 flex flex-col"
              >
                <label className="block mb-2">
                  <span className="sr-only">{t('support.gift.login')}</span>
                  <span className="search is-compact">
                    <span aria-hidden="true" className="text-primary-400">
                      @
                    </span>
                    <input
                      value={giftTo}
                      onChange={(event) => setGiftTo(event.target.value)}
                      placeholder={t('support.gift.placeholder')}
                      autoComplete="off"
                      spellCheck={false}
                      maxLength={26}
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
                      <span className="text-ui font-bold">
                        {t('support.gift.months', { count: one.months })}
                      </span>
                      <span className="text-meta text-primary-400 tabular">{usd(one.cents)}</span>
                    </button>
                  ))}
                </div>
                <div className="mt-auto">
                  {me ? (
                    <button type="submit" disabled={lookup.pending} className="btn w-full">
                      {t('support.gift.add')}
                    </button>
                  ) : (
                    signInButton(true)
                  )}
                  <div className="mt-2.5 flex items-center justify-between gap-3 min-h-5">
                    <Switch on={anonymous} onChange={setAnonymous}>
                      {t('support.gift.anonymous')}
                    </Switch>
                    <span className="text-meta text-primary-400">{t('support.gift.once')}</span>
                  </div>
                </div>
              </form>
            )}
          </div>
        </Section>
        <section id="designs" className="panel scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
            <div>
              <p className="text-meta text-primary-400">{t('support.shop.eyebrow')}</p>
              <h2 className="text-h2 leading-tight">{t('support.shop.title')}</h2>
            </div>
            <LocaleLink href="/shop" className="btn btn-soft">
              {t('badgePage.toShop')}
            </LocaleLink>
          </div>
          <div className="grid gap-3 grid-cols-3 sm:grid-cols-6">
            {forSale.slice(0, TEASER).map((one) => (
              <LocaleLink
                key={one.slug}
                href={`/shop?item=${one.slug}`}
                className="rounded-lg border border-[var(--line)] p-2 flex flex-col items-center gap-1.5 hover:border-[var(--line-strong)] hover:bg-[var(--raised)]"
              >
                <BadgeTile slug={one.slug} name={one.name} size={48} animated={preview} />
                <span className="text-micro font-semibold truncate max-w-full">{one.name}</span>
              </LocaleLink>
            ))}
          </div>
          <p className="text-ui text-primary-400 mt-3">
            {t('shopPage.teaser', { count: forSale.length })}
          </p>
        </section>
        <Section id="support" eyebrow={t('support.give.eyebrow')} title={t('support.give.title')}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <p className="text-ui text-primary-400">
              {t('support.give.total')}{' '}
              <b className="text-h3 font-extrabold text-primary-100 tabular ml-1">
                {dollars(total)}
              </b>
            </p>
            {next ? (
              <p className="flex items-center gap-2 text-ui text-primary-400">
                <BadgeTile slug={next.slug} name={nameOf(next.slug)} size={20} />
                <span>
                  {rich(
                    'support.give.next',
                    { b: (chunk) => <b className="text-primary-100">{chunk}</b> },
                    {
                      name: nameOf(next.slug),
                      at: dollars(next.cents),
                      missing: dollars(next.cents - total)
                    }
                  )}
                </span>
              </p>
            ) : (
              <p className="text-ui text-primary-400">{t('support.give.all')}</p>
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
              style={{ clipPath: reach(units(me?.top ? topAt : counted)) }}
            />
          </div>

          <div className="grid gap-2 grid-cols-4 sm:grid-cols-7 mb-6">
            {STEPS.map((step, index) => {
              const have = owned.has(step.slug) || counted >= step.cents;
              const soon = !have && after >= step.cents;
              const needed = roundUp(step.cents - total);
              return (
                <button
                  key={step.slug}
                  type="button"
                  disabled={have}
                  onClick={() => pick(needed)}
                  title={
                    have
                      ? t('support.give.unlocked')
                      : t('support.give.gets', {
                          amount: usd(needed),
                          name: nameOf(step.slug)
                        })
                  }
                  className={clsx(
                    'rounded-lg border py-3 flex flex-col items-center gap-2 transition-colors',
                    have
                      ? 'border-mod/50 cursor-default'
                      : soon
                        ? 'border-mod bg-mod/10'
                        : 'border-[var(--line)] hover:border-[var(--line-strong)] hover:bg-[var(--raised)]'
                  )}
                >
                  <BadgeTile
                    slug={step.slug}
                    name={nameOf(step.slug)}
                    size={40}
                    locked={!have && !soon}
                  />
                  <span className="text-meta font-semibold tabular">
                    {index === 0 ? t('support.give.any') : dollars(step.cents)}
                  </span>
                  <span className="text-micro text-primary-400 -mt-1.5 flex items-center gap-1">
                    {have && <CheckIcon size={12} />}
                    {step.slug === 'top-supporter' ? t('support.give.top') : nameOf(step.slug)}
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
                  max={10000}
                  step="1"
                  value={customText}
                  onChange={(event) => {
                    setCustomText(event.target.value);
                    setGiving(
                      Math.min(10000, Math.max(0, Math.round(Number(event.target.value) || 0))) *
                        100
                    );
                  }}
                  aria-label={t('support.give.customLabel')}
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
                <span className="font-bold">{t('support.give.custom')}</span>
              </button>
            )}
            <button
              type="button"
              disabled={giving < 100}
              onClick={() => {
                const line: Line = { key: 'support', type: 'support', cents: giving };
                put(line);
                added(line);
              }}
              className={clsx(
                'btn ml-auto disabled:opacity-50',
                supportInCart && 'btn-soft !text-mod'
              )}
            >
              {supportInCart ? (
                <>
                  <CheckIcon size={16} /> {t('support.inCart')}
                </>
              ) : cartSupport ? (
                t('support.give.change', { amount: usd(giving) })
              ) : (
                t('support.give.add', { amount: usd(giving) })
              )}
            </button>
          </div>
          <p className="text-ui text-primary-400 mt-3 min-h-5">
            {freshAfterGiving.length > 0 &&
              t('support.give.unlocks', { names: list(freshAfterGiving) })}
          </p>
        </Section>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
        <div className="hidden lg:block">{previewPanel}</div>
        {cartPanel}
        {codePanel}
      </aside>
    </div>
  );

  return (
    <div className="pt-10 pb-28 lg:pb-16">
      {thanks && (
        <p className="mx-auto mb-8 max-w-3xl rounded-md border border-mod/40 bg-mod/10 px-4 py-2.5 text-center text-ui text-primary-200">
          {rich('support.paid', { b: (chunk) => <b className="text-mod">{chunk}</b> })}
        </p>
      )}
      {me?.gifts.map((notice, index) => (
        <p
          key={index}
          className="mx-auto mb-4 max-w-3xl rounded-md border border-[var(--line)] bg-[var(--raised)] px-4 py-2.5 text-center text-ui text-primary-200"
        >
          {notice.design
            ? notice.from
              ? t('support.designReceived', { name: nameOf(notice.design), from: notice.from })
              : t('support.designReceivedAnonymous', { name: nameOf(notice.design) })
            : notice.from
              ? t('support.giftReceived', { count: notice.months, from: notice.from })
              : t('support.giftReceivedAnonymous', { count: notice.months })}
        </p>
      ))}

      {view === 'support' ? (
        supportView
      ) : (
        <>
          <header className="pb-10 text-center">
            <h1 className="text-h1 mb-3">
              {view === 'shop' ? t('shopPage.heading') : t('support.heading')}
            </h1>
            <p className="text-lead text-primary-300 max-w-prose mx-auto">
              {view === 'shop' ? t('shopPage.lead') : t('support.lead')}
            </p>
          </header>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
            <div className="flex flex-col gap-6 min-w-0">
              {view === 'shop' && (
                <section id="shop" className="panel">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div
                      className="flex flex-wrap gap-2"
                      role="group"
                      aria-label={t('shopPage.filterLabel')}
                    >
                      {FILTERS.filter((one) => one !== 'owned' || me).map((one) => (
                        <button
                          key={one}
                          type="button"
                          aria-pressed={filter === one}
                          onClick={() => setFilter(one)}
                          className={clsx('option', filter === one && 'is-active')}
                        >
                          {t(`shopPage.filter.${one}`)}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-ui text-primary-400">
                      <span aria-hidden="true">{t('shopPage.sortLabel')}</span>
                      <Select
                        value={sort}
                        label={t('shopPage.sortLabel')}
                        align="end"
                        options={SORTS.map((one) => ({
                          value: one,
                          label: t(`shopPage.sort.${one}`)
                        }))}
                        onChange={setSort}
                      />
                    </div>
                  </div>
                  {giftingDesign && itemOf(giftingDesign) && (
                    <form
                      id="design-gift"
                      onSubmit={giftDesign}
                      className="mb-4 rounded-lg border border-mod/50 bg-mod/5 p-3 flex flex-wrap items-center gap-3"
                    >
                      <BadgeTile
                        slug={giftingDesign}
                        name={nameOf(giftingDesign)}
                        size={32}
                        animated={preview}
                      />
                      <p className="text-ui font-bold">
                        {t('support.shop.giftTitle', { name: nameOf(giftingDesign) })}
                      </p>
                      <label className="flex-1 min-w-40">
                        <span className="sr-only">{t('support.gift.login')}</span>
                        <span className="search is-compact">
                          <span aria-hidden="true" className="text-primary-400">
                            @
                          </span>
                          <input
                            value={designTo}
                            onChange={(event) => setDesignTo(event.target.value)}
                            placeholder={t('support.gift.placeholder')}
                            autoComplete="off"
                            spellCheck={false}
                            maxLength={26}
                            autoFocus
                          />
                        </span>
                      </label>
                      <Switch on={designAnonymous} onChange={setDesignAnonymous}>
                        {t('support.gift.anonymous')}
                      </Switch>
                      <button type="submit" disabled={lookup.pending} className="btn !h-9">
                        {t('support.gift.add')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setGiftingDesign(null)}
                        className="btn btn-soft !h-9"
                      >
                        {t('support.shop.giftCancel')}
                      </button>
                    </form>
                  )}
                  <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 auto-rows-fr">
                    {shelf.map((item) => {
                      const have = owned.has(item.slug);
                      const inCart = cart.some((line) => line.key === `badge-${item.slug}`);
                      const wearing = worn?.slug === item.slug;
                      const isTrying = trying === item.slug;
                      const left = item.until ? daysLeft(item.until) : null;
                      return (
                        <div
                          key={item.slug}
                          id={`item-${item.slug}`}
                          className={clsx(
                            'rounded-lg border p-3 flex flex-col items-center text-center transition-colors scroll-mt-24',
                            item.until ? 'border-vip/50 bg-vip/5' : 'border-[var(--line)]',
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
                              ? t('support.shop.previewing')
                              : item.until
                                ? left === null
                                  ? t('support.shop.limited')
                                  : t('support.shop.daysLeft', { count: left })
                                : item.fresh
                                  ? t('shopPage.filter.new')
                                  : ''}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              if (have) choose(item.slug);
                              else setTrying(isTrying ? null : item.slug);
                              if (!isTrying && window.innerWidth < 1024)
                                document
                                  .getElementById('preview')
                                  ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                            }}
                            className="mb-2 rounded-lg"
                            aria-label={
                              have
                                ? t('support.shop.wearLabel', { name: item.name })
                                : t('support.shop.previewLabel', { name: item.name })
                            }
                          >
                            <BadgeTile
                              slug={item.slug}
                              name={item.name}
                              size={64}
                              animated={have && patron ? moving : preview}
                            />
                          </button>
                          <p className="text-ui font-bold">{item.name}</p>
                          <p className="text-meta text-primary-400 tabular mb-3">
                            {have ? t('support.shop.owned') : usd(item.cents)}
                          </p>
                          <div className="flex gap-1.5 w-full mt-auto">
                            {have ? (
                              <button
                                type="button"
                                disabled={wearing}
                                onClick={() => choose(item.slug)}
                                className={clsx(
                                  'btn btn-soft !h-9 flex-1 min-w-0',
                                  wearing && 'opacity-60 cursor-default'
                                )}
                              >
                                {wearing ? t('support.mine.inChat') : t('support.mine.wear')}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  inCart
                                    ? drop(`badge-${item.slug}`)
                                    : put({
                                        key: `badge-${item.slug}`,
                                        type: 'badge',
                                        slug: item.slug
                                      })
                                }
                                className={clsx(
                                  'btn !h-9 !px-2 flex-1 min-w-0 whitespace-nowrap max-sm:!text-meta',
                                  inCart && 'btn-soft !text-mod'
                                )}
                              >
                                {inCart ? (
                                  <>
                                    <CheckIcon size={16} />
                                    {t('support.inCart')}
                                  </>
                                ) : (
                                  t('support.shop.add')
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                me
                                  ? setGiftingDesign(item.slug)
                                  : signIn('twitch', signInOptions(pathname))
                              }
                              className={clsx(
                                'btn btn-soft !h-9 !w-9 !px-0 shrink-0',
                                giftingDesign === item.slug && '!text-mod'
                              )}
                              aria-label={t('support.shop.giftLabel', { name: item.name })}
                              title={t('support.shop.giftLabel', { name: item.name })}
                            >
                              <GiftIcon size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {shelf.length === 0 && (
                      <p className="col-span-full text-ui text-primary-400 py-6 text-center">
                        {t('shopPage.empty')}
                      </p>
                    )}

                    {upcoming && filter === 'all' && (
                      <div className="rounded-lg border border-dashed border-[var(--line)] p-3 flex flex-col items-center text-center">
                        <p className="text-micro font-bold uppercase tracking-wide h-4 mb-2 text-primary-400">
                          {t('support.shop.coming')}
                        </p>
                        <BadgeTile
                          slug={upcoming.slug}
                          name={upcoming.name}
                          size={64}
                          locked
                          className="mb-2"
                        />
                        <p className="text-ui font-bold">{upcoming.name}</p>
                        <p className="text-meta text-primary-400 mb-3">
                          {t('support.shop.from', { date: day(upcoming.from) })}
                        </p>
                        <button
                          type="button"
                          disabled
                          className="btn btn-soft !h-9 w-full mt-auto opacity-50 cursor-default"
                        >
                          {t('support.shop.soon')}
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>

            <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
              {previewPanel}
              {cartPanel}
              {codePanel}
            </aside>
          </div>
        </>
      )}

      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-[var(--raised)] px-4 py-3 lg:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <span className="text-ui text-primary-300 flex-1">
              {t('support.cart.bar', { count: cart.length, amount: usd(cartCents) })}
            </span>
            <a href="#cart" className="btn">
              {t('support.cart.checkOut')}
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

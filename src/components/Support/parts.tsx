import clsx from 'clsx';
import type { GiftMonths, PlanKey } from '@/misc/shop';
import { BadgeTile, type Wearable } from '@/components/ChatBadgePicker';
import { CSSProperties, FC, ReactNode } from 'react';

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

export type Line =
  | { key: string; type: 'support'; cents: number }
  | { key: string; type: 'plan'; plan: PlanKey }
  | { key: string; type: 'gift'; to: string; months: GiftMonths; anonymous: boolean }
  | { key: string; type: 'badge'; slug: string }
  | { key: string; type: 'designGift'; slug: string; to: string; anonymous: boolean };

export const CART_KEY = 'moddex-cart';
export const AMOUNTS = [500, 1000, 1500, 2500];
const TUBE = ['#22C55E', '#38BDF8', '#A855F7', '#F43F5E', '#F97316', '#D946EF', '#FACC15'];
export const PILLS = 7;
const GAP = 8;
export const DAY = 86_400_000;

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

export type Filter = 'all' | 'new' | 'limited' | 'owned';
export type Sort = 'featured' | 'priceUp' | 'priceDown';
export const FILTERS: Filter[] = ['all', 'new', 'limited', 'owned'];
export const SORTS: Sort[] = ['featured', 'priceUp', 'priceDown'];
export const TEASER = 6;

export const roundUp = (cents: number) => Math.max(100, Math.ceil(cents / 100) * 100);

export const Section: FC<{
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

export const Switch: FC<{ on: boolean; onChange: (on: boolean) => void; children: ReactNode }> = ({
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

export interface ChatLine {
  name: string;
  color: string;
  badge: Wearable | null;
  animated: boolean;
  text: string;
}

export const LOOKS = ['dark', 'light', 'overlay'] as const;
export type Look = (typeof LOOKS)[number];

const LOOK_CLASS: Record<Look, string> = {
  dark: 'bg-[#0e0e10] text-[#efeff1]',
  light: 'bg-white text-[#0e0e10] ring-1 ring-black/10',
  overlay:
    'bg-[radial-gradient(120%_90%_at_20%_10%,#5b3a8c_0%,#1d2b4f_45%,#0b1a24_100%)] text-white font-semibold [text-shadow:0_1px_2px_rgba(0,0,0,.9)]'
};

export const Chat: FC<{
  lines: ChatLine[];
  look?: Look;
  onLook?: (look: Look) => void;
  labels?: Record<Look, string>;
}> = ({ lines, look = 'dark', onLook, labels }) => (
  <div>
    {onLook && labels && (
      <div className="flex gap-1 mb-2" role="group">
        {LOOKS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onLook(key)}
            aria-pressed={look === key}
            className={clsx(
              'option !py-0.5 !px-2 !min-h-0 text-micro',
              look === key && 'is-active'
            )}
          >
            {labels[key]}
          </button>
        ))}
      </div>
    )}
    <div className={clsx('rounded-md px-3 py-2 text-[13px] leading-[2]', LOOK_CLASS[look])}>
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
  </div>
);

// seven pills, one colour each, revealed left to right as one bar
export const reach = (units: number) => {
  let whole = Math.floor(units);
  let part = units - whole;
  if (part === 0 && whole > 0) {
    whole -= 1;
    part = 1;
  }
  const pill = `((100% - ${GAP * (PILLS - 1)}px) / ${PILLS})`;
  return `inset(0 calc(100% - (${whole} * (${pill} + ${GAP}px) + ${part} * ${pill})) 0 0)`;
};

export const Pills: FC<{ fill?: boolean; style?: CSSProperties; className?: string }> = ({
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

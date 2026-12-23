// patron prices live here, the design prices on the api's badge rows
export const PLANS = [
  { key: 'month', cents: 299, months: 1 },
  { key: 'year', cents: 2999, months: 12 }
] as const;

export const GIFTS = [
  { months: 1, cents: 299 },
  { months: 3, cents: 799 },
  { months: 12, cents: 2999 }
] as const;

export type PlanKey = (typeof PLANS)[number]['key'];
export type GiftMonths = (typeof GIFTS)[number]['months'];

export interface CartGift {
  login: string;
  months: GiftMonths;
  anonymous: boolean;
}

export interface CartDesignGift {
  login: string;
  slug: string;
  anonymous: boolean;
}

export interface CartRequest {
  supportCents: number;
  plan: PlanKey | null;
  gifts: CartGift[];
  designs: string[];
  designGifts: CartDesignGift[];
}

export const MAX_GIFTS = 10;
export const MAX_CENTS = 1_000_000;

export const isPlan = (value: unknown): value is PlanKey =>
  PLANS.some((plan) => plan.key === value);

export const isGiftMonths = (value: unknown): value is GiftMonths =>
  GIFTS.some((gift) => gift.months === value);

// a design is for sale with a price and, when it has one, inside its window
export const onSale = (
  entry: {
    priceCents: number | null;
    saleFrom: string | null;
    saleUntil: string | null;
    visibility?: string;
  },
  now: number
): boolean =>
  entry.priceCents !== null &&
  (entry.visibility ?? 'public') === 'public' &&
  (!entry.saleFrom || Date.parse(entry.saleFrom) <= now) &&
  (!entry.saleUntil || Date.parse(entry.saleUntil) > now);

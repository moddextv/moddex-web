import 'server-only';

import Stripe from 'stripe';
import { serverConfig } from '@/serverConfig';

export const stripe = new Stripe(serverConfig.stripe.secretKey);

// electronically supplied services, eligible for Managed Payments
const TAX_CODE = 'txcd_10000000';

let products: Map<string, string> | null = null;

// one stripe product per thing we sell, found by its metadata and made on first use
export const productFor = async (key: string, name: string): Promise<string> => {
  if (!products) {
    products = new Map();
    for await (const product of stripe.products.list({ active: true, limit: 100 })) {
      if (product.metadata?.moddex) products.set(product.metadata.moddex, product.id);
    }
  }

  const known = products.get(key);
  if (known) return known;

  const created = await stripe.products.create(
    { name, tax_code: TAX_CODE, metadata: { moddex: key } },
    { idempotencyKey: `moddex-product-${key}` }
  );
  products.set(key, created.id);

  return created.id;
};

const LIVE = ['active', 'trialing', 'past_due'];

export const patronSubscriptions = async (userId: string): Promise<Stripe.Subscription[]> => {
  const found = await stripe.subscriptions.search({
    query: `metadata['twitchId']:'${userId.replace(/\D/g, '')}'`,
    limit: 10
  });

  return found.data.filter((sub) => LIVE.includes(sub.status));
};

export const patronSubscription = async (userId: string): Promise<Stripe.Subscription | null> =>
  (await patronSubscriptions(userId))[0] ?? null;

const periodEnd = (sub: Stripe.Subscription): string | null => {
  const end = Math.max(0, ...sub.items.data.map((item) => item.current_period_end ?? 0));
  return end ? new Date(end * 1000).toISOString() : null;
};

export interface Renewal {
  renews: boolean;
  endsAt: string | null;
}

export const renewalOf = (sub: Stripe.Subscription): Renewal => ({
  renews: !sub.cancel_at_period_end,
  endsAt: periodEnd(sub)
});

export const patronRenewal = async (userId: string): Promise<Renewal | null> => {
  const sub = await patronSubscription(userId);
  return sub ? renewalOf(sub) : null;
};

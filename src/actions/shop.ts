'use server';

import type Stripe from 'stripe';
import { auth } from '@/auth';
import { asLocale, localePath } from '@/i18n/locales';
import { serverConfig } from '@/serverConfig';
import { attempt } from '@/actions/attempt';
import type { ActionResult } from '@/actions/result';
import { requireUserId } from '@/utils/authz';
import { getUser } from '@/utils/user';
import { getBadges } from '@/utils/api/moddex/public';
import { getUserChatBadges, redeemCodeFor } from '@/utils/api/moddex/me';
import { refreshUser } from '@/utils/api/moddex/internal';
import { ModdexApiError } from '@/utils/api/moddex/client';
import { headers } from 'next/headers';
import {
  patronSubscription,
  patronSubscriptions,
  productFor,
  renewalOf,
  stripe,
  type Renewal
} from '@/utils/stripe';

import {
  GIFTS,
  MAX_CENTS,
  MAX_GIFTS,
  PLANS,
  isGiftMonths,
  isPlan,
  onSale,
  type CartRequest
} from '@/misc/shop';

const LOGIN = /^[a-z0-9_]{3,25}$/;

class RefusedError extends Error {}

// the same answer for nobody, an opt-out and a ban, so a gift form reveals none of them
const recipient = async (login: string) => {
  const clean = login.trim().replace(/^@/, '').toLowerCase();
  if (!LOGIN.test(clean)) return null;

  // a login changes hands when somebody renames, so twitch says who holds it now
  await refreshUser({ login: clean }).catch(() => null);
  const { user } = await getUser(clean);

  return user && user.login === clean ? { id: user.id, login: user.login } : null;
};

export async function findGiftRecipient(
  login: string
): Promise<ActionResult<{ login: string } | null>> {
  return attempt('findGiftRecipient', async () => {
    await requireUserId();
    if (typeof login !== 'string') return null;

    const found = await recipient(login);

    return found ? { login: found.login } : null;
  });
}

const line = (product: string, cents: number, recurring?: 'month' | 'year') => ({
  price_data: {
    currency: 'usd',
    unit_amount: cents,
    product,
    tax_behavior: 'inclusive' as const,
    ...(recurring ? { recurring: { interval: recurring } } : {})
  },
  quantity: 1
});

export async function startCart(
  from: 'support' | 'shop',
  locale: string | undefined,
  cart: CartRequest
): Promise<ActionResult<{ url: string } | { refused: string }>> {
  return attempt('startCart', async () => {
    const userId = await requireUserId();
    const session = await auth();
    const back = (path: string) => `${serverConfig.baseUrl}${localePath(asLocale(locale), path)}`;
    const home = from === 'shop' ? '/shop' : '/support';

    try {
      const support = Number(cart?.supportCents ?? 0);
      if (
        !Number.isInteger(support) ||
        support < 0 ||
        support > MAX_CENTS ||
        (support > 0 && support < 100)
      ) {
        throw new RefusedError('amount');
      }

      const plan = cart?.plan ?? null;
      if (plan !== null && !isPlan(plan)) throw new RefusedError('plan');

      const gifts = Array.isArray(cart?.gifts) ? cart.gifts : [];
      if (gifts.length > MAX_GIFTS) throw new RefusedError('gifts');

      const designs = Array.isArray(cart?.designs) ? [...new Set(cart.designs)] : [];

      const designGifts = Array.isArray(cart?.designGifts) ? cart.designGifts : [];
      if (gifts.length + designGifts.length > MAX_GIFTS) throw new RefusedError('gifts');

      if (!support && !plan && !gifts.length && !designs.length && !designGifts.length)
        throw new RefusedError('empty');

      const [catalogue, mine] = await Promise.all([
        getBadges(),
        getUserChatBadges<{ slug: string }[]>(userId)
      ]);
      const owned = new Set(mine.available.map((badge) => badge.slug));
      const now = Date.now();

      const items: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
      let designCents = 0;

      for (const slug of designs) {
        const entry = catalogue.find((one) => one.slug === slug);
        if (typeof slug !== 'string') throw new RefusedError('design');
        if (!entry || !onSale(entry, now)) throw new RefusedError(`design:${slug}`);
        if (owned.has(slug)) throw new RefusedError(`owned:${slug}`);

        designCents += entry.priceCents!;
        items.push(
          line(
            await productFor(
              `design-${slug}`,
              `${entry.name.charAt(0).toUpperCase()}${entry.name.slice(1)} chat badge`
            ),
            entry.priceCents!
          )
        );
      }

      const resolved = [];
      for (const gift of gifts) {
        if (!isGiftMonths(gift?.months) || typeof gift?.login !== 'string')
          throw new RefusedError('gift');

        const to = await recipient(gift.login);
        if (!to) throw new RefusedError(`recipient:${gift.login}`);
        if (to.id === userId) throw new RefusedError('self:patron');

        resolved.push({ to: to.id, months: gift.months, anonymous: Boolean(gift.anonymous) });
        const cents = GIFTS.find((one) => one.months === gift.months)!.cents;
        items.push(
          line(
            await productFor(
              `gift-${gift.months}`,
              `Patron gift, ${gift.months} ${gift.months === 1 ? 'month' : 'months'}`
            ),
            cents
          )
        );
      }

      const givenDesigns = new Map<string, { to: string; slug: string; anonymous: boolean }>();
      for (const gift of designGifts) {
        const slug = gift?.slug;
        const entry = catalogue.find((one) => one.slug === slug);
        if (typeof slug !== 'string' || typeof gift?.login !== 'string')
          throw new RefusedError('design');
        if (!entry || !onSale(entry, now)) throw new RefusedError(`design:${slug}`);

        const to = await recipient(gift.login);
        if (!to) throw new RefusedError(`recipient:${gift.login}`);
        if (to.id === userId) throw new RefusedError(`self:${slug}`);
        if (givenDesigns.has(`${to.id}:${slug}`)) continue;

        const theirs = await getUserChatBadges<{ slug: string }[]>(to.id);
        if (theirs.available.some((badge) => badge.slug === slug))
          throw new RefusedError(`owns:${to.login}`);

        givenDesigns.set(`${to.id}:${slug}`, {
          to: to.id,
          slug,
          anonymous: Boolean(gift.anonymous)
        });
        items.push(
          line(
            await productFor(
              `design-gift-${slug}`,
              `${entry.name.charAt(0).toUpperCase()}${entry.name.slice(1)} chat badge, gift`
            ),
            entry.priceCents!
          )
        );
      }

      if (support)
        items.push(line(await productFor('support', 'moddex Supporter colours'), support));

      let trialEnd: number | undefined;
      if (plan) {
        if (await patronSubscription(userId)) throw new RefusedError('subscribed');

        const { cents } = PLANS.find((one) => one.key === plan)!;
        items.unshift(line(await productFor('patron', 'moddex Patron'), cents, plan));

        // gifted time runs out first, then the subscription starts charging
        const until = mine.patronUntil ? Date.parse(mine.patronUntil) : 0;
        if (until > now + 3 * 86_400_000) trialEnd = Math.floor(until / 1000);
      }

      const metadata = {
        kind: 'cart',
        buyer: userId,
        support: String(support),
        designs: designs.join(','),
        designCents: String(designCents),
        gifts: resolved.map((g) => `${g.to}:${g.months}:${g.anonymous ? 1 : 0}`).join('|'),
        designGifts: [...givenDesigns.values()]
          .map((g) => `${g.to}:${g.slug}:${g.anonymous ? 1 : 0}`)
          .join('|'),
        plan: plan ?? '',
        twitchUsername: session?.user?.login ?? ''
      };

      const checkout = await stripe.checkout.sessions.create({
        mode: plan ? 'subscription' : 'payment',
        managed_payments: { enabled: true },
        line_items: items,
        metadata,
        // stripe's minimum; an old tab must not buy what was checked half a day ago
        expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
        ...(plan
          ? {
              subscription_data: {
                metadata: { twitchId: userId },
                ...(trialEnd ? { trial_end: trialEnd } : {})
              }
            }
          : {}),
        success_url: `${back(home)}?paid={CHECKOUT_SESSION_ID}`,
        cancel_url: back(home)
      });

      if (!checkout.url) throw new Error('stripe returned a checkout session without a url');

      return { url: checkout.url };
    } catch (error) {
      if (error instanceof RefusedError) return { refused: error.message };
      throw error;
    }
  });
}

export async function setPatronRenewal(renew: boolean): Promise<ActionResult<Renewal | null>> {
  return attempt('setPatronRenewal', async () => {
    if (typeof renew !== 'boolean') throw new TypeError('renew must be a boolean');
    const userId = await requireUserId();

    // two tabs can end in two subscriptions, and stopping one must stop both
    const subs = await patronSubscriptions(userId);
    if (!subs.length) return null;

    const updated = await Promise.all(
      subs.map((sub) => stripe.subscriptions.update(sub.id, { cancel_at_period_end: !renew }))
    );

    return renewalOf(updated[0]!);
  });
}

const REFUSALS = new Set([
  'locked',
  'tooFast',
  'unknown',
  'disabled',
  'notStarted',
  'expired',
  'usedUp',
  'already',
  'alreadyPatron'
]);

export type CodeResult =
  { gift: { days: number | null; badges: string[] } } | { url: string } | { refused: string };

export async function redeemCode(
  locale: string | undefined,
  code: string
): Promise<ActionResult<CodeResult>> {
  return attempt('redeemCode', async () => {
    const userId = await requireUserId();
    if (typeof code !== 'string' || !code.trim() || code.length > 64) return { refused: 'unknown' };

    const head = await headers();
    const ip = head.get('x-forwarded-for')?.split(',')[0]?.trim() || head.get('x-real-ip') || null;

    let redeemed;
    try {
      redeemed = await redeemCodeFor(userId, code, ip);
    } catch (error) {
      if (error instanceof ModdexApiError && REFUSALS.has(error.code))
        return { refused: error.code };
      throw error;
    }

    if (redeemed.kind === 'gift') return { gift: { days: redeemed.days, badges: redeemed.badges } };

    // a trial is a real subscription that starts charging when the free days are over
    const back = (path: string) => `${serverConfig.baseUrl}${localePath(asLocale(locale), path)}`;
    const month = PLANS.find((one) => one.key === 'month')!;
    const checkout = await stripe.checkout.sessions.create({
      // the shortest Stripe allows, so a code switched off cannot linger in an open tab
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      mode: 'subscription',
      managed_payments: { enabled: true },
      payment_method_collection: 'always',
      line_items: [line(await productFor('patron', 'moddex Patron'), month.cents, 'month')],
      metadata: { kind: 'trial', buyer: userId, codeId: String(redeemed.codeId) },
      subscription_data: {
        trial_period_days: redeemed.days,
        metadata: { twitchId: userId, codeId: String(redeemed.codeId) },
        trial_settings: { end_behavior: { missing_payment_method: 'cancel' } }
      },
      success_url: `${back('/support')}?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: back('/support')
    });

    if (!checkout.url) throw new Error('stripe returned a checkout session without a url');

    return { url: checkout.url };
  });
}

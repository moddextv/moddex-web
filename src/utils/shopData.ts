import 'server-only';
import { auth } from '@/auth';
import type { Locale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { logger } from '@/misc/Logger';
import { onSale } from '@/misc/shop';
import { badgeNames } from '@/misc/badgeNames';
import type { Me, ShopItem, Upcoming } from '@/components/Support/Support';
import { serverConfig } from '@/serverConfig';
import { getBadges, getTopDonation } from '@/utils/api/moddex/public';
import { getMyDonations, getUserChatBadges, takeGiftNotices } from '@/utils/api/moddex/me';
import { patronRenewal } from '@/utils/stripe';

const NEW_DESIGNS = 6;

// the signed-in person's chat colour, straight from helix with an app token
const chatColor = async (userId: string): Promise<string | null> => {
  try {
    const token = await fetch('https://id.twitch.tv/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: serverConfig.twitch.clientId,
        client_secret: serverConfig.twitch.clientSecret,
        grant_type: 'client_credentials'
      })
    }).then((response) => response.json() as Promise<{ access_token?: string }>);
    if (!token.access_token) return null;
    const answer = await fetch(
      `https://api.twitch.tv/helix/chat/color?user_id=${encodeURIComponent(userId)}`,
      {
        headers: {
          'Client-Id': serverConfig.twitch.clientId,
          Authorization: `Bearer ${token.access_token}`
        }
      }
    ).then((response) => response.json() as Promise<{ data?: { color?: string }[] }>);
    return answer.data?.[0]?.color || null;
  } catch {
    return null;
  }
};

export const loadShop = async (locale: Locale) => {
  const t = getTranslator(locale);
  const [catalogue, top, session] = await Promise.all([
    getBadges(),
    getTopDonation().catch(() => ({ totalCents: null })),
    auth()
  ]);

  const names = badgeNames(catalogue, t);

  const steps = catalogue
    .filter((entry) => entry.slug === 'supporter' || entry.variantOf === 'supporter')
    .map((entry) => ({ slug: entry.slug, cents: entry.unlockCents ?? 100 }))
    .sort((a, b) => a.cents - b.cents);

  const now = Date.now();
  const forSale = catalogue.filter((entry) => entry.priceCents !== null && !entry.staticOf);
  const items: ShopItem[] = forSale
    .filter((entry) => onSale(entry, now))
    .sort((a, b) => (b.order ?? 0) - (a.order ?? 0))
    .map((entry, index) => ({
      slug: entry.slug,
      name: names[entry.slug]!,
      cents: entry.priceCents!,
      until: entry.saleUntil,
      fresh: index < NEW_DESIGNS,
      retired: false
    }));
  // sold out for good, listed only for those who own one
  const retired: ShopItem[] = forSale
    .filter(
      (entry) =>
        (entry.saleUntil && Date.parse(entry.saleUntil) <= now) ||
        (entry.visibility ?? 'public') !== 'public'
    )
    .map((entry) => ({
      slug: entry.slug,
      name: names[entry.slug]!,
      cents: entry.priceCents!,
      until: entry.saleUntil,
      fresh: false,
      retired: true
    }));

  const next = forSale
    .filter(
      (entry) =>
        (entry.visibility ?? 'public') === 'public' &&
        entry.saleFrom &&
        Date.parse(entry.saleFrom) > now
    )
    .sort((a, b) => Date.parse(a.saleFrom!) - Date.parse(b.saleFrom!))[0];
  const upcoming: Upcoming | null = next
    ? { slug: next.slug, name: names[next.slug]!, from: next.saleFrom!, until: next.saleUntil }
    : null;
  const twins = catalogue.flatMap((entry) => (entry.staticOf ? [entry.staticOf] : []));

  let me: Me | null = null;
  const userId = session?.user?.id;

  if (userId) {
    try {
      const [badges, donations, color, renewal, notices] = await Promise.all([
        getUserChatBadges<{ slug: string }[]>(userId),
        getMyDonations(userId),
        chatColor(userId),
        patronRenewal(userId).catch(() => null),
        takeGiftNotices(userId).catch(() => ({ items: [] }))
      ]);

      me = {
        login: session.user.login ?? '',
        color,
        totalCents: donations.totalCents,
        top: donations.top,
        wearable: badges.available.map((badge) => ({
          slug: badge.slug,
          name: names[badge.slug] ?? badge.slug
        })),
        selected: badges.selected,
        animate: badges.animate ?? true,
        patronUntil: badges.patronUntil ?? null,
        patronVia: badges.patronVia ?? null,
        renews: Boolean(renewal?.renews),
        cancelling: Boolean(renewal && !renewal.renews),
        gifts: notices.items
      };
    } catch (error) {
      logger.warn('support: could not load the signed-in view', error);
    }
  }

  return {
    topCents: top.totalCents ?? 0,
    steps,
    names,
    items: [...items, ...retired],
    upcoming,
    twins,
    me
  };
};

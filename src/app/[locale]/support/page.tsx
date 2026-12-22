import { Metadata } from 'next';
import { auth } from '@/auth';
import { config } from '@/config';
import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { pageMetadata } from '@/misc/metadata';
import { logger } from '@/misc/Logger';
import { onSale } from '@/misc/shop';
import { Container } from '@/components/UI/Container';
import { Support, type Me, type ShopItem, type Upcoming } from '@/components/Support/Support';
import { serverConfig } from '@/serverConfig';
import { getBadges, getTopDonation } from '@/utils/api/moddex/public';
import { getMyDonations, getUserChatBadges, takeGiftNotices } from '@/utils/api/moddex/me';
import { patronRenewal } from '@/utils/stripe';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ paid?: string; code?: string }>;
}

export const generateMetadata = async ({ params }: Pick<Props, 'params'>): Promise<Metadata> => {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);

  return {
    ...pageMetadata('/support', locale),
    title: t('pages.support'),
    description: t('support.metaDescription', { brandName: config.brand.name })
  };
};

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

const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

export default async function SupportPage({ params, searchParams }: Props) {
  const locale = asLocale((await params).locale);
  const { paid, code } = await searchParams;
  const t = getTranslator(locale);

  const [catalogue, top, session] = await Promise.all([
    getBadges(),
    getTopDonation().catch(() => ({ totalCents: null })),
    auth()
  ]);

  const translated = (slug: string): string | null => {
    const key = `support.names.${slug}`;
    const value = t(key);
    return value === key ? null : value;
  };
  const names: Record<string, string> = {};
  for (const entry of catalogue) names[entry.slug] = translated(entry.slug) ?? capital(entry.name);

  const steps = catalogue
    .filter((entry) => entry.slug === 'supporter' || entry.variantOf === 'supporter')
    .map((entry) => ({ slug: entry.slug, cents: entry.unlockCents ?? 100 }))
    .sort((a, b) => a.cents - b.cents);

  const now = Date.now();
  const forSale = catalogue.filter((entry) => entry.priceCents !== null && !entry.staticOf);
  const items: ShopItem[] = forSale
    .filter((entry) => onSale(entry, now))
    .map((entry) => ({
      slug: entry.slug,
      name: names[entry.slug]!,
      cents: entry.priceCents!,
      until: entry.saleUntil
    }))
    // the limited one first, while it lasts
    .sort((a, b) => Number(Boolean(b.until)) - Number(Boolean(a.until)));
  const next = forSale
    .filter((entry) => entry.saleFrom && Date.parse(entry.saleFrom) > now)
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
        gifts: notices.items
      };
    } catch (error) {
      logger.warn('support: could not load the signed-in view', error);
    }
  }

  return (
    <main id="main" className="flex-grow">
      <Container>
        <Support
          locale={locale}
          topCents={top.totalCents ?? 0}
          steps={steps}
          names={names}
          items={items}
          upcoming={upcoming}
          twins={twins}
          me={me}
          paid={Boolean(paid)}
          code={typeof code === 'string' ? code.slice(0, 64) : null}
        />
      </Container>
    </main>
  );
}

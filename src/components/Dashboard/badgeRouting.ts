import type { Badge } from '@/misc/badges';

type Kind = 'admins' | 'bots' | 'badge' | 'flag';

// a flag badge is a column, read and never granted
const KINDS: Record<string, Kind> = {
  admin: 'admins',
  bot: 'bots',
  verified: 'flag',
  affiliate: 'flag',
  partner: 'flag',
  staff: 'flag'
};

export const kindOf = (badge: string): Kind => KINDS[badge] ?? 'badge';

// variants are unlocked, designs bought, twins follow, patron is a subscription: none is granted here
export const grantable = <
  T extends {
    slug: string;
    variantOf: string | null;
    staticOf: string | null;
    priceCents: number | null;
  }
>(
  catalogue: T[]
): T[] =>
  catalogue.filter(
    (badge) =>
      !badge.variantOf && !badge.staticOf && badge.priceCents === null && badge.slug !== 'patron'
  );

// a flag few enough to list, read-only, through its own index
export const listsHolders = (badge: string): boolean => badge === 'verified';

// which sentence says who writes it, since a flag badge is not twitch's by definition
const FLAG_COPY: Record<string, string> = {
  verified: 'dash.badge.signInFlag',
  affiliate: 'dash.badge.twitchOwned',
  partner: 'dash.badge.twitchOwned',
  staff: 'dash.badge.twitchOwned'
};

export const flagCopyFor = (badge: string): string => FLAG_COPY[badge] ?? 'dash.badge.twitchOwned';

export const SOURCES: Record<string, string> = {
  affiliate: 'twitch',
  partner: 'twitch',
  staff: 'twitch',
  verified: 'signing in',
  supporter: 'the donations',
  'top supporter': 'the donations',
  patron: 'the subscription',
  'early patron': 'the first fifty patrons',
  booster: 'discord boosts'
};

export const wears = (badges: Badge[] | undefined, name: string): boolean =>
  (badges ?? []).some((badge) => badge.name === name);

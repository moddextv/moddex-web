/**
 * Every top-level path that carries a locale, listed rather than excluded.
 *
 * A negative lookahead would be shorter and is exactly how the visitor counter
 * was lost once: a matcher meant to exclude something quietly caught the collect
 * endpoint, and the failure was invisible because the script still loaded. This
 * list cannot reach /insights, /api, /health, or any metadata file, because it
 * never mentions them. tests/localeRouting.test.ts pins that.
 *
 * A .mjs because next.config.mjs cannot import TypeScript, and both it and
 * src/i18n/locales.ts have to read the same table or the urls disagree.
 */
export const LOCALIZED_SEGMENTS = [
  'about',
  'c',
  'channel',
  'compare',
  'dashboard',
  'design',
  'donate',
  'leaderboard',
  'live',
  'login-failed',
  'privacy',
  'redeem',
  'settings',
  'shop',
  'support',
  'tos',
  'u',
  'user'
];

// a page that shares its name with a public/ folder: only the bare path is rewritten
export const EXACT_SEGMENTS = ['badges'];

/**
 * What a route is called in a language that has its own word for it. A segment
 * missing here keeps its english name in every language, and that is a decision
 * per route rather than an omission:
 *
 *   c, u          the short links people paste into chat. they are short on
 *                 purpose and the same in every language
 *   dashboard     signed in, team only, and never linked publicly
 *   design        internal, noindex
 *   login-failed  next-auth builds this url itself and knows no locale, so the
 *                 english address is the only one it can send anybody to
 *   settings      signed in
 *   privacy, tos  the contract, english whatever you read it in. a translated
 *                 slug would promise a translation the page does not have
 *
 * Only the first segment translates. `/de/kanal/page/2` is deliberate: the
 * deeper segments are paging and usernames, which nobody types.
 */
export const ROUTE_SLUGS = {
  about: { de: 'ueber-moddex', fr: 'a-propos', es: 'acerca-de' },
  channel: { de: 'kanal', fr: 'chaine', es: 'canal' },
  compare: { de: 'vergleich', fr: 'comparer', es: 'comparar' },
  donate: { de: 'spenden', fr: 'don', es: 'donar' },
  leaderboard: { de: 'rangliste', fr: 'classement', es: 'clasificacion' },
  user: { de: 'account', fr: 'compte', es: 'cuenta' }
};

export const slugFor = (locale, segment) => ROUTE_SLUGS[segment]?.[locale] ?? segment;

export const routeFor = (locale, slug) => {
  for (const [route, byLocale] of Object.entries(ROUTE_SLUGS)) {
    if (byLocale[locale] === slug) return route;
  }

  return slug;
};

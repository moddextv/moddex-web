import { config } from '@/config';
import { LOCALES, localePath } from '@/i18n/locales';
import { LOCALIZED_SEGMENTS } from '@/i18n/routes.mjs';
import type { MetadataRoute } from 'next';

// a dashboard on this domain rather than a subdomain, so it reads as a page
const PRIVATE = ['/insights', '/dashboard', '/settings', '/design', '/api/'];

// /u and /c redirect into the same profiles, so a list naming one needs both
const PROFILES = ['/user', '/channel', '/u', '/c'];

// crawlers that walk the profile graph, 99 % of traffic in 2026-09
const PROFILE_CRAWLERS = [
  'ClaudeBot',
  'Applebot',
  'PerplexityBot',
  'GPTBot',
  'Claude-SearchBot',
  'meta-externalagent',
  'Amazonbot',
  'ShapBot',
  'ExaSearchBot',
  'ExaSearchBot-Images'
];

// an seo crawler brings no visitor, so it gets nothing at all
const BLOCKED_CRAWLERS = ['AhrefsBot'];

// only paths that carry a locale are expanded, see routes.mjs
const localized = (path: string): string[] => {
  const segment = path.split('/')[1] ?? '';

  if (!LOCALIZED_SEGMENTS.includes(segment)) return [path];

  return LOCALES.map((locale) => localePath(locale, path));
};

const expand = (paths: string[]): string[] => [...new Set(paths.flatMap(localized))];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: expand(PRIVATE)
      },
      // a named group replaces the wildcard one rather than adding to it
      {
        userAgent: PROFILE_CRAWLERS,
        disallow: expand([...PRIVATE, ...PROFILES])
      },
      {
        userAgent: BLOCKED_CRAWLERS,
        disallow: '/'
      }
    ],
    sitemap: `${config.brand.url}/sitemap.xml`,
    host: config.brand.url
  };
}

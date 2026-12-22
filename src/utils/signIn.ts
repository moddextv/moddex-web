import { asLocale, localePath, stripLocale } from '@/i18n/locales';

const RESUMES_HERE = '/support';

export const signInOptions = (pathname: string): { redirectTo: string } | undefined => {
  // a rendered pathname, so the locale has to go before it matches
  if (stripLocale(pathname).startsWith(RESUMES_HERE)) return undefined;

  return { redirectTo: localePath(asLocale(pathname.split('/')[1]), '/settings') };
};

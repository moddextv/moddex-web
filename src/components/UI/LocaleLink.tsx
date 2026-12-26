'use client';

import { useI18n } from '@/i18n/context';
import { FC, ReactNode } from 'react';
import Link from 'next/link';

interface LocaleLinkProps {
  href: string;
  className?: string;
  target?: string;
  rel?: string;
  title?: string;
  prefetch?: false;
  'aria-pressed'?: boolean;
  'aria-current'?: 'page';
  children: ReactNode;
}

// keeps the reader in their locale; absolute hrefs pass through
export const LocaleLink: FC<LocaleLinkProps> = ({
  href,
  className,
  target,
  rel,
  title,
  prefetch,
  'aria-pressed': pressed,
  'aria-current': current,
  children
}) => {
  const { path } = useI18n();
  const internal = href.startsWith('/') && !href.startsWith('//');
  // a profile is a full server render, and a list shows hundreds of them
  const profile = /^\/(user|channel|u|c|compare)\//.test(href);
  const url = internal ? path(href) : href;
  // the router caches a rewritten english page by its /en path, so a query change renders stale
  const hard = internal && url.includes('?') && !/^\/[a-z]{2}(\/|\?|$)/.test(url);

  if (hard) {
    return (
      <a
        href={url}
        className={className}
        target={target}
        rel={rel}
        title={title}
        aria-current={pressed ? 'page' : current}
      >
        {children}
      </a>
    );
  }

  return (
    <Link
      href={url}
      prefetch={profile ? false : prefetch}
      className={className}
      target={target}
      rel={rel}
      title={title}
      aria-pressed={pressed}
      aria-current={current}
    >
      {children}
    </Link>
  );
};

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
  'aria-pressed'?: boolean;
  children: ReactNode;
}

/**
 * An internal link that keeps the reader in the language they are reading.
 *
 * A client component on purpose: server components cannot reach the context,
 * and threading the locale into every call site is what this exists to avoid.
 * An absolute or external href is passed through untouched.
 */
export const LocaleLink: FC<LocaleLinkProps> = ({
  href,
  className,
  target,
  rel,
  title,
  'aria-pressed': pressed,
  children
}) => {
  const { path } = useI18n();
  const internal = href.startsWith('/') && !href.startsWith('//');
  // a profile is a full server render, and a list shows hundreds of them
  const profile = /^\/(user|channel|u|c|compare)\//.test(href);

  return (
    <Link
      href={internal ? path(href) : href}
      prefetch={profile ? false : undefined}
      className={className}
      target={target}
      rel={rel}
      title={title}
      aria-pressed={pressed}
    >
      {children}
    </Link>
  );
};

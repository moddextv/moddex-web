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

// keeps the reader in their locale; absolute hrefs pass through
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

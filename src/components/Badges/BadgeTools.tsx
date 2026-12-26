'use client';

import { ownBadgeSlugs } from '@/actions/ownBadges';
import { CheckIcon } from '@/components/Icons';
import { useT } from '@/i18n/context';
import { FC, useEffect, useState } from 'react';

// one request per page view, shared by every row
let own: Promise<string[]> | null = null;
const ownBadges = () => (own ??= ownBadgeSlugs().catch(() => []));

export const OwnMark: FC<{ slug: string }> = ({ slug }) => {
  const t = useT();
  const [has, setHas] = useState(false);

  useEffect(() => {
    let live = true;
    ownBadges().then((slugs) => live && setHas(slugs.includes(slug)));
    return () => {
      live = false;
    };
  }, [slug]);

  if (!has) return null;
  return (
    <span
      className="absolute -bottom-1 -right-1 grid h-[18px] w-[18px] place-items-center rounded-full bg-[var(--mod)] text-[#0b0b0c] ring-2 ring-[rgb(var(--primary-900))]"
      title={t('badgePage.own')}
    >
      <CheckIcon size={12} />
      <span className="sr-only">{t('badgePage.own')}</span>
    </span>
  );
};

export const CopyLink: FC<{ slug: string; name: string }> = ({ slug, name }) => {
  const t = useT();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(`${location.origin}${location.pathname}#${slug}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const label = t('badgePage.copyLink', { name });
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      title={label}
      className="text-primary-400 hover:text-primary-100 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
    >
      {copied ? (
        <CheckIcon size={14} color="text-mod" />
      ) : (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M10 14a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
          <path d="M14 10a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
        </svg>
      )}
    </button>
  );
};

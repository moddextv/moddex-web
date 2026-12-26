'use client';

import { ownBadgeSlugs } from '@/actions/ownBadges';
import { CheckIcon, ShareIcon } from '@/components/Icons';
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
    <span className="inline-flex items-center gap-1 text-micro text-mod" title={t('badgePage.own')}>
      <CheckIcon size={14} color="text-mod" />
      {t('badgePage.own')}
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
      {copied ? <CheckIcon size={14} color="text-mod" /> : <ShareIcon size={14} />}
    </button>
  );
};

'use client';

import { FC, Key, useEffect, useState } from 'react';
import { Dropdown, DropdownItem, DropdownMenu, DropdownTrigger } from '@heroui/react';
import { useI18n } from '@/i18n/context';
import {
  CheckIcon,
  CompareIcon,
  CopyIcon,
  MoreIcon,
  ReloadIcon,
  ShareIcon
} from '@/components/Icons';
import { CompareDialog } from '@/components/Compare/CompareDialog';
import { shareProfileCard } from '@/components/User/ShareCard';

export const ProfileMore: FC<{
  login: string;
  isUser: boolean;
  url: string;
  onRefresh: () => void;
}> = ({ login, isUser, url, onRefresh }) => {
  const { t, locale } = useI18n();
  const [comparing, setComparing] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const act = (key: Key) => {
    if (key === 'compare') setComparing(true);
    if (key === 'copy')
      void navigator.clipboard
        ?.writeText(url)
        .then(() => setCopied(true))
        .catch(() => setCopied(false));
    if (key === 'share')
      void shareProfileCard(
        `/${locale}/${isUser ? 'user' : 'channel'}/${login}/opengraph-image`,
        login,
        url
      );
    if (key === 'refresh') onRefresh();
  };

  const items = [
    ...(isUser
      ? []
      : [
          <DropdownItem
            key="compare"
            startContent={<CompareIcon size={16} />}
            textValue={t('compare.button')}
          >
            {t('compare.button')}
          </DropdownItem>
        ]),
    <DropdownItem
      key="copy"
      startContent={<CopyIcon size={16} />}
      textValue={t('profile.copyShortUrl')}
    >
      {t('profile.copyShortUrl')}
    </DropdownItem>,
    <DropdownItem
      key="share"
      startContent={<ShareIcon size={16} />}
      textValue={t('profile.shareCard')}
    >
      {t('profile.shareCard')}
    </DropdownItem>,
    <DropdownItem
      key="refresh"
      startContent={<ReloadIcon size={16} />}
      textValue={t('profile.refresh')}
    >
      {t('profile.refresh')}
    </DropdownItem>
  ];

  return (
    <>
      <Dropdown placement="bottom-end">
        <DropdownTrigger>
          <button
            type="button"
            aria-label={t('profile.more')}
            title={t('profile.more')}
            className="btn btn-soft w-10 p-0"
          >
            {copied ? <CheckIcon size={16} color="text-mod" /> : <MoreIcon size={18} />}
          </button>
        </DropdownTrigger>
        <DropdownMenu aria-label={t('profile.more')} onAction={act}>
          {items}
        </DropdownMenu>
      </Dropdown>

      {!isUser && (
        <CompareDialog login={login} open={comparing} onClose={() => setComparing(false)} />
      )}
    </>
  );
};

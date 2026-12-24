'use client';

import { FC, useState } from 'react';

import { ShareIcon } from '@/components/Icons';
import { useI18n } from '@/i18n/context';

// the profile's og image, shared as a file where the device can, opened otherwise
export const ShareCard: FC<{ login: string; isUser: boolean; url: string }> = ({
  login,
  isUser,
  url
}) => {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const image = `/${locale}/${isUser ? 'user' : 'channel'}/${login}/opengraph-image`;

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await fetch(image).then((response) => response.blob());
      const file = new File([blob], `moddex-${login}.png`, { type: 'image/png' });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], url, title: `${login} · moddex` });
        return;
      }

      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = file.name;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch {
      window.open(image, '_blank', 'noopener');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      title={t('profile.shareCard')}
      aria-label={t('profile.shareCard')}
      aria-busy={busy}
      className="btn btn-soft w-10 p-0"
    >
      <ShareIcon size={16} />
    </button>
  );
};

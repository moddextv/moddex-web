'use client';

import { useT } from '@/i18n/context';
import { FC, useState } from 'react';
import { setIgnoredUser } from '@/actions/settings';
import { OptOutEffect } from '@/components/OptOutPromise';
import { useAction } from '@/hooks/useAction';

interface OptOutProps {
  initialIsIgnored: boolean;
}

export const OptOut: FC<OptOutProps> = ({ initialIsIgnored }) => {
  const t = useT();
  const [isIgnored, setIsIgnored] = useState(initialIsIgnored);
  const [saved, setSaved] = useState(false);

  const save = useAction(setIgnoredUser, {
    onSuccess: () => {
      setIsIgnored((current) => !current);
      setSaved(true);
    }
  });

  const { pending: loading, error: failed } = save;

  const toggle = () => {
    void save.run(!isIgnored);
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <label className="flex items-center gap-3 cursor-pointer">
        <span className={isIgnored ? 'text-ui text-primary-200' : 'text-ui text-primary-400'}>
          {isIgnored ? t('optOut.hidden') : t('optOut.listed')}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={isIgnored}
          aria-label={t('optOutPanel.title')}
          data-on={isIgnored}
          disabled={loading}
          onClick={toggle}
          className="toggle cursor-pointer disabled:opacity-60"
        >
          <span />
        </button>
      </label>
      {saved && !failed && (
        <p className="text-micro text-mod" role="status">
          {isIgnored ? t('optOut.savedHidden') : t('optOut.savedListed')}
        </p>
      )}
      {failed && (
        <p className="text-micro text-vip" role="alert">
          {failed} {t('optOut.nothingChanged')}
        </p>
      )}
    </div>
  );
};

export const OptOutNote: FC = () => <OptOutEffect />;

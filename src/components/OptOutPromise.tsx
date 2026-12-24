'use client';

import { useI18n } from '@/i18n/context';
import { FC } from 'react';

// client component so server pages need not pass a locale
export const OptOutEffect: FC = () => {
  const { rich } = useI18n();

  return <>{rich('optOut.effect', { em: (chunk) => <em>{chunk}</em> })}</>;
};

export const OptOutReversible: FC = () => {
  const { t } = useI18n();

  return <>{t('optOut.reversible')}</>;
};

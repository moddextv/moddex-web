import { getRich, getTranslator } from '@/i18n/dictionary';
import { DEFAULT_LOCALE } from '@/i18n/locales';
import { FC } from 'react';

// the legal pages state the promise in english whatever the reader's language
export const OptOutEffectEnglish: FC = () => (
  <>{getRich(DEFAULT_LOCALE)('optOut.effect', { em: (chunk) => <em>{chunk}</em> })}</>
);

export const OptOutReversibleEnglish: FC = () => (
  <>{getTranslator(DEFAULT_LOCALE)('optOut.reversible')}</>
);

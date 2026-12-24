import { Metadata } from 'next';
import { UnknownPage } from '@/components/Errors';
import { Footer } from '@/components/Footer';
import { I18nProvider } from '@/i18n/context';
import { dictionaryOf } from '@/i18n/dictionary';
import { DEFAULT_LOCALE } from '@/i18n/locales';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'not found'
};

// renders outside the layout and must stay synchronous, TRAPS.md 237
export default function NotFoundPage() {
  const dictionary = dictionaryOf(DEFAULT_LOCALE);

  return (
    <div className="min-h-screen flex flex-col bg-primary-900 font-sans text-base text-primary-100">
      <I18nProvider locale={DEFAULT_LOCALE} dictionary={dictionary} fallback={dictionary}>
        <Providers>
          <UnknownPage />
          <Footer locale={DEFAULT_LOCALE} />
        </Providers>
      </I18nProvider>
    </div>
  );
}

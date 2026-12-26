import { Metadata } from 'next';

import { killMyKey, listMyKeys, mintMyKey, swapMyKey } from '@/actions/settings';
import { auth } from '@/auth';
import { ClientKeys } from '@/components/Dashboard/ClientKeys';
import { Login } from '@/components/Login';
import { SettingsHead } from '@/components/Settings/SettingsHead';
import { Container } from '@/components/UI/Container';
import { getTranslator } from '@/i18n/dictionary';
import { asLocale } from '@/i18n/locales';
import { alternatesFor } from '@/misc/metadata';
import { getMyKeys } from '@/utils/api/moddex/me';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: PageProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/settings/keys', locale),
    robots: { index: false, follow: false },
    title: getTranslator(locale)('dash.nav.keys')
  };
};

export default async function MyKeysPage({ params }: PageProps) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const session = await auth();

  if (!session?.user?.id) {
    return (
      <Login locale={locale} heading={t('settings.signInHeading')} redirectTo="/settings/keys" />
    );
  }

  const mine = await getMyKeys(session.user.id).catch(() => null);

  return (
    <main id="main" className="flex-grow">
      <Container>
        <SettingsHead t={t} tab="keys" />

        <div className="enter pb-12">
          {mine ? (
            <ClientKeys
              keys={mine.items}
              mine={mine}
              actions={{ list: listMyKeys, mint: mintMyKey, swap: swapMyKey, kill: killMyKey }}
            />
          ) : (
            <p className="text-ui text-primary-400 px-4 pb-4">{t('dash.keys.unreadable')}</p>
          )}
        </div>
      </Container>
    </main>
  );
}

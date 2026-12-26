import { Metadata } from 'next';

import { auth } from '@/auth';
import { Login } from '@/components/Login';
import { ActivityLog } from '@/components/Settings/ActivityLog';
import { SettingsHead } from '@/components/Settings/SettingsHead';
import { Container } from '@/components/UI/Container';
import { getTranslator } from '@/i18n/dictionary';
import { asLocale } from '@/i18n/locales';
import { badgeNames } from '@/misc/badgeNames';
import { alternatesFor } from '@/misc/metadata';
import { getBadges } from '@/utils/api/moddex/public';
import { getActivity } from '@/utils/api/moddex/me';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: PageProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/settings/activity', locale),
    robots: { index: false, follow: false },
    title: getTranslator(locale)('pages.activity')
  };
};

export default async function ActivityPage({ params }: PageProps) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const session = await auth();

  if (!session?.user?.id) {
    return (
      <Login
        locale={locale}
        heading={t('settings.signInHeading')}
        redirectTo="/settings/activity"
      />
    );
  }

  const [page, catalogue] = await Promise.all([
    getActivity(session.user.id).catch(() => null),
    getBadges().catch(() => [])
  ]);

  return (
    <main id="main" className="flex-grow">
      <Container>
        <SettingsHead t={t} tab="activity" />

        <div className="enter panel-flush">
          {page ? (
            <ActivityLog
              me={session.user.id}
              initial={page}
              names={{ ...badgeNames(catalogue, t), supporter: 'Supporter' }}
            />
          ) : (
            <p className="text-ui text-primary-400 px-4 pb-4">
              {t('settings.activity.unreadable')}
            </p>
          )}
        </div>
      </Container>
    </main>
  );
}

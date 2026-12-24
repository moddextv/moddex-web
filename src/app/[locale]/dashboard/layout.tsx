import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { ReactNode } from 'react';
import { Metadata } from 'next';

import { auth } from '@/auth';
import { Container } from '@/components/UI/Container';
import { DashboardNav } from '@/components/Dashboard/DashboardNav';
import { Login } from '@/components/Login';
import { TeamOnly } from '@/components/Notices';
import { permissions } from '@/utils/permissions';

// none of this may be baked at build
export const dynamic = 'force-dynamic';

interface LayoutProps {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: LayoutProps): Promise<Metadata> => ({
  title: getTranslator(asLocale((await params).locale))('pages.dashboard'),
  robots: { index: false, follow: false }
});

export default async function DashboardLayout({ children, params }: LayoutProps) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const session = await auth();

  if (!session) {
    return (
      <Login
        locale={locale}
        heading={t('dashboard.signInHeading')}
        blurb={t('dashboard.signInBlurb')}
        redirectTo="/dashboard"
      />
    );
  }

  if (session.user.perms < permissions.team) {
    return <TeamOnly login={session.user.login} />;
  }

  return (
    <main id="main" className="flex-grow">
      <Container>
        <div className="dash-shell pt-6 pb-12 sm:pt-10">
          <DashboardNav isAdmin={session.user.perms >= permissions.admin} />
          <div className="min-w-0">{children}</div>
        </div>
      </Container>
    </main>
  );
}

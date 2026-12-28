import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';

import { auth } from '@/auth';
import { Overview } from '@/components/Dashboard/Overview';
import { getBadges } from '@/utils/api/moddex/public';
import { PageHead } from '@/components/Dashboard/kit';
import {
  fetchJobHealth,
  fetchOverview,
  listAudit,
  listMembers,
  listPayments
} from '@/actions/dashboard';
import { permissions } from '@/utils/permissions';

interface MetaProps {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: MetaProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard', locale),
    robots: { index: false, follow: false },
    title: 'Dashboard'
  };
};

export default async function DashboardPage({ params }: MetaProps) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const session = await auth();
  const isAdmin = (session?.user.perms ?? 0) >= permissions.admin;

  if (!isAdmin) {
    return (
      <section className="enter pb-6">
        <div className="panel">
          <p className="text-read text-primary-300">{t('misc.adminOnly')}</p>
        </div>
      </section>
    );
  }

  const [overview, health, payments, audit, members, catalogue] = await Promise.all([
    fetchOverview(),
    fetchJobHealth(),
    listPayments(),
    listAudit('actions'),
    listMembers('new'),
    getBadges().catch(() => [])
  ]);

  return (
    <>
      <PageHead title={t('dash.nav.overview')} />
      <Overview
        overview={overview.ok ? overview.data : null}
        health={health.ok ? health.data : null}
        payments={payments.ok ? payments.data.items.slice(0, 6) : []}
        audit={audit.ok ? audit.data.items.slice(0, 6) : []}
        members={members.ok ? members.data.items.slice(0, 6) : []}
        catalogue={catalogue}
        locale={locale}
      />
    </>
  );
}

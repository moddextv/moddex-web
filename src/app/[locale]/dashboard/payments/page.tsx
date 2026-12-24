import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';

import { Card, PageHead, Stat, Stats, Views } from '@/components/Dashboard/kit';
import { Payments } from '@/components/Dashboard/Payments';
import { DonorList } from '@/components/Dashboard/Donations';
import { fetchOverview, listDonors, listPayments } from '@/actions/dashboard';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ view?: string }>;
}

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/payments', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.nav.payments')} · Dashboard`
  };
};

export default async function PaymentsPage({ params, searchParams }: Props) {
  const t = getTranslator(asLocale((await params).locale));
  const view = (await searchParams).view === 'supporters' ? 'supporters' : 'payments';
  const overview = await fetchOverview();
  const revenue = overview.ok ? overview.data.revenue : null;
  const usd = (cents: number) => t.money(cents, 'USD');

  return (
    <>
      <PageHead title={t('dash.nav.payments')} />

      {revenue && (
        <Stats>
          <Stat label={t('dash.pay.today')} value={usd(revenue.todayCents)} />
          <Stat label={t('dash.pay.week')} value={usd(revenue.weekCents)} />
          <Stat label={t('dash.pay.month')} value={usd(revenue.monthCents)} />
          <Stat
            label={t('dash.pay.total')}
            value={usd(revenue.totalCents)}
            note={t('dash.pay.totalNote', { count: revenue.payments, payers: revenue.payers })}
          />
        </Stats>
      )}

      <Views
        href="/dashboard/payments"
        current={view}
        options={[
          { key: 'payments', label: t('dash.pay.viewPayments') },
          { key: 'supporters', label: t('dash.pay.viewSupporters') }
        ]}
      />

      {view === 'payments' ? <PaymentsView t={t} /> : <SupportersView t={t} />}
    </>
  );
}

const PaymentsView = async ({ t }: { t: ReturnType<typeof getTranslator> }) => {
  const page = await listPayments();
  return (
    <Card>
      {page.ok ? (
        <Payments initial={page.data} />
      ) : (
        <p className="text-ui text-primary-400">{t('dash.pay.unreadable')}</p>
      )}
    </Card>
  );
};

const SupportersView = async ({ t }: { t: ReturnType<typeof getTranslator> }) => {
  const board = await listDonors();
  return (
    <Card>
      {board.ok ? (
        <DonorList board={board.data} />
      ) : (
        <p className="text-ui text-primary-400">{t('dash.ledgerUnreadable')}</p>
      )}
    </Card>
  );
};

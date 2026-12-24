import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';

import { Codes } from '@/components/Dashboard/Codes';
import { Card, PageHead, Stat, Stats, Views } from '@/components/Dashboard/kit';
import { BadgeCatalog } from '@/components/Dashboard/BadgeCatalog';
import { listCodeBatches } from '@/actions/codes';
import { listAdminBadges } from '@/actions/badgeAdmin';
import { fetchOverview } from '@/actions/dashboard';
import { serverConfig } from '@/serverConfig';

interface MetaProps {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ view?: string }>;
}

export const generateMetadata = async ({ params }: MetaProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/codes', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.nav.codes')} · Dashboard`
  };
};

const capital = (name: string) => `${name.charAt(0).toUpperCase()}${name.slice(1)}`;

export default async function CodesPage({ params, searchParams }: MetaProps) {
  const view = (await searchParams)?.view === 'codes' ? 'codes' : 'designs';
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const [batches, badges, overview] = await Promise.all([
    listCodeBatches(),
    listAdminBadges(),
    fetchOverview()
  ]);

  const designs = badges.ok
    ? badges.data.items.filter(
        (badge) => badge.priceCents !== null && !badge.variantOf && !badge.animated
      )
    : [];
  const shop = overview.ok ? overview.data.shop : null;

  return (
    <>
      <PageHead title={t('dash.nav.codes')} />

      {shop && (
        <Stats>
          <Stat
            label={t('dash.shop.sold')}
            value={t.number(shop.sold)}
            note={t('dash.shop.sold30', { count: shop.sold30 })}
          />
          <Stat
            label={t('dash.shop.viaCode')}
            value={t.number(shop.unpaid)}
          />
          <Stat
            label={t('dash.shop.redeemed')}
            value={t.number(shop.redeemed30)}
          />
          <Stat
            label={t('dash.shop.gifts')}
            value={t.number(shop.gifts30)}
          />
        </Stats>
      )}

      <Views
        href="/dashboard/codes"
        current={view}
        options={[
          { key: 'designs', label: t('dash.shop.designs'), count: designs.length },
          {
            key: 'codes',
            label: t('dash.codes.heading'),
            count: batches.ok ? batches.data.items.length : undefined
          }
        ]}
      />

      {view === 'designs' ? (
        badges.ok ? (
          <div className="enter">
            <BadgeCatalog badges={badges.data.items} />
          </div>
        ) : (
          <Card>
            <p className="text-ui text-primary-400">{t('dash.catalog.unreadable')}</p>
          </Card>
        )
      ) : batches.ok ? (
        <div className="enter">
          <Codes
            batches={batches.data.items}
            designs={designs.map((design) => ({ slug: design.slug, name: capital(design.name) }))}
            origin={serverConfig.baseUrl}
          />
        </div>
      ) : (
        <Card>
          <p className="text-ui text-primary-400">{t('dash.codes.unreadable')}</p>
        </Card>
      )}
    </>
  );
}

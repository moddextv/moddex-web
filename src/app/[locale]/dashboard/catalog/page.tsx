import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';

import { BadgeCatalog } from '@/components/Dashboard/BadgeCatalog';
import { listAdminBadges } from '@/actions/badgeAdmin';

interface Props {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/catalog', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.catalog.tab')} · Dashboard`
  };
};

export default async function CatalogPage({ params }: Props) {
  const t = getTranslator(asLocale((await params).locale));
  const badges = await listAdminBadges();

  return (
    <section className="enter pb-6">
      {badges.ok ? (
        <BadgeCatalog badges={badges.data.items} />
      ) : (
        <div className="panel">
          <p className="text-read text-primary-300">{t('dash.catalog.unreadable')}</p>
        </div>
      )}
    </section>
  );
}

import { asLocale, localePath } from '@/i18n/locales';
import { redirect } from 'next/navigation';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';

import { BadgeManager } from '@/components/Dashboard/BadgeManager';
import { Card, PageHead } from '@/components/Dashboard/kit';
import { listBadgeCatalogue, listBadgeCounts } from '@/actions/badges';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ view?: string; badge?: string }>;
}

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/badges', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.nav.badges')} · Dashboard`
  };
};

export default async function BadgesPage({ params, searchParams }: Props) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const query = await searchParams;
  if (query.view === 'catalog') redirect(localePath(locale, '/dashboard/codes'));

  const head = <PageHead title={t('dash.nav.badges')} />;

  const [catalogueResult, countsResult] = await Promise.all([
    listBadgeCatalogue(),
    listBadgeCounts()
  ]);
  const catalogue = catalogueResult.ok ? catalogueResult.data : [];

  return (
    <>
      {head}
      {catalogue.length ? (
        <div className="enter">
          <BadgeManager
            catalogue={catalogue}
            counts={countsResult.ok ? countsResult.data.counts : {}}
            initial={query.badge}
          />
        </div>
      ) : (
        <Card>
          <p className="text-ui text-primary-400">{t('dash.catalogueUnreadable')}</p>
        </Card>
      )}
    </>
  );
}

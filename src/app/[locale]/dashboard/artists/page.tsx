import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';

import { Artists } from '@/components/Dashboard/Artists';
import { PageHead } from '@/components/Dashboard/kit';
import { fetchArtistSightings } from '@/actions/dashboard';

interface MetaProps {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: MetaProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/artists', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.nav.artists')} · Dashboard`
  };
};

export default async function ArtistsPage({ params }: MetaProps) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const result = await fetchArtistSightings();

  return (
    <>
      <PageHead title={t('dash.nav.artists')} />
      {result.ok ? (
        <Artists sightings={result.data} locale={locale} />
      ) : (
        <div className="panel">
          <p className="text-read text-primary-300">{t('dash.artists.unreadable')}</p>
        </div>
      )}
    </>
  );
}

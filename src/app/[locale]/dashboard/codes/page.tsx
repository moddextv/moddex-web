import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';

import { Codes } from '@/components/Dashboard/Codes';
import { listCodeBatches, listPatronGrants } from '@/actions/codes';
import { getBadges } from '@/utils/api/moddex/public';
import { serverConfig } from '@/serverConfig';

interface MetaProps {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: MetaProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/codes', locale),
    robots: { index: false, follow: false },
    title: 'Codes · Dashboard'
  };
};

export default async function CodesPage({ params }: MetaProps) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const [batches, grants, catalogue] = await Promise.all([
    listCodeBatches(),
    listPatronGrants(),
    getBadges().catch(() => [])
  ]);

  if (!batches.ok || !grants.ok) {
    return (
      <section className="enter pb-6">
        <div className="panel">
          <p className="text-read text-primary-300">{t('dash.codes.unreadable')}</p>
        </div>
      </section>
    );
  }

  const designs = catalogue
    .filter((entry) => entry.priceCents !== null && !entry.staticOf)
    .map((entry) => ({
      slug: entry.slug,
      name: `${entry.name.charAt(0).toUpperCase()}${entry.name.slice(1)}`
    }));

  return (
    <section className="enter pb-6">
      <Codes
        batches={batches.data.items}
        grants={grants.data.items}
        designs={designs}
        origin={serverConfig.baseUrl}
      />
    </section>
  );
}

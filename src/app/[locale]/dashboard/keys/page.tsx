import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';
import { PageHead, Stat, Stats } from '@/components/Dashboard/kit';

import { ClientKeys } from '@/components/Dashboard/ClientKeys';
import {
  blockKey,
  killClientKey,
  listClientKeys,
  mintClientKey,
  swapClientKey
} from '@/actions/dashboard';

interface MetaProps {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: MetaProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/keys', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.nav.keys')} · Dashboard`
  };
};

export default async function KeysPage({ params }: MetaProps) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const result = await listClientKeys();

  if (!result.ok) {
    return (
      <section className="enter pb-6">
        <div className="panel">
          <p className="text-read text-primary-300">{t('dash.keys.unreadable')}</p>
        </div>
      </section>
    );
  }

  const keys = result.data.items;
  const now = Date.now();
  const usedToday = keys.filter(
    (key) => key.lastUsedAt && now - Date.parse(key.lastUsedAt) < 86_400_000
  ).length;

  return (
    <>
      <PageHead title={t('dash.nav.keys')} />
      <Stats>
        <Stat label={t('dash.keys.active')} value={t.number(keys.length)} />
        <Stat
          label={t('dash.keys.usedDay')}
          value={t.number(usedToday)}
          tone={usedToday ? 'good' : undefined}
        />
        <Stat
          label={t('dash.keys.never')}
          value={t.number(keys.filter((key) => !key.lastUsedAt).length)}
        />
      </Stats>
      <section className="enter pb-6">
        <ClientKeys
          keys={keys}
          actions={{
            list: listClientKeys,
            mint: mintClientKey,
            swap: swapClientKey,
            kill: killClientKey,
            block: blockKey
          }}
        />
      </section>
    </>
  );
}

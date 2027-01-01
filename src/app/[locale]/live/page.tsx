import { CSSProperties } from 'react';
import { Metadata } from 'next';

import { Container } from '@/components/UI/Container';
import { FilterChoice } from '@/components/UI/FilterMenu';
import { LiveFeed } from '@/components/Live/LiveFeed';
import { config } from '@/config';
import { getTranslator } from '@/i18n/dictionary';
import { asLocale } from '@/i18n/locales';
import { pageMetadata } from '@/misc/metadata';
import { getLive } from '@/utils/api/moddex/public';
import { LIVE_ROLES, LiveFilter, LivePage, LiveRole } from '@/utils/api/moddex/live';

export const dynamic = 'force-dynamic';

const SIZES = [0, 1_000, 10_000, 100_000];

interface MetaProps {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: MetaProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);

  // a stream of names is not something to index
  return {
    ...pageMetadata('/live', locale),
    title: t('pages.live'),
    description: t('live.metaDescription', { brandName: config.brand.name }),
    robots: { index: false, follow: false }
  };
};

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ role?: string; kind?: string; min?: string; bots?: string }>;
}

export default async function LiveRoute({ params: routeParams, searchParams }: PageProps) {
  const locale = asLocale((await routeParams).locale);
  const t = getTranslator(locale);
  const params = await searchParams;

  const role = LIVE_ROLES.includes(params.role as LiveRole) ? (params.role as LiveRole) : undefined;
  const kind = params.kind === 'granted' || params.kind === 'removed' ? params.kind : undefined;
  const min =
    SIZES.includes(Number(params.min)) && Number(params.min) > 0 ? Number(params.min) : undefined;
  // people first here, the api keeps include as its default
  const bots = params.bots === 'include' ? 'include' : 'exclude';
  const filter: LiveFilter = { role, kind, min, bots };

  const page: LivePage = await getLive(filter).catch(() => ({
    items: [],
    limit: 50,
    hasMore: false,
    cursor: null
  }));

  const href = (next: Partial<Record<'role' | 'kind' | 'min' | 'bots', string | undefined>>) => {
    const merged = {
      role,
      kind,
      min: min ? String(min) : undefined,
      bots: bots === 'include' ? 'include' : undefined,
      ...next
    };
    const query = new URLSearchParams(
      Object.entries(merged).filter((entry): entry is [string, string] => Boolean(entry[1]))
    ).toString();
    return query ? `/live?${query}` : '/live';
  };

  return (
    <main id="main" className="flex-grow">
      <Container>
        <header className="enter pt-12 pb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className="key-pulse" aria-hidden="true" />
            <h1 className="text-h1">{t('pages.live')}</h1>
          </div>
          <p className="text-lead text-primary-300 max-w-prose">
            {t('live.lead', { brandName: config.brand.name })}
          </p>
        </header>

        <section
          className="enter flex flex-col gap-3 pb-8"
          style={{ '--i': 1 } as CSSProperties}
          aria-label={t('live.filters')}
        >
          <span className="flex items-center gap-2 flex-wrap">
            <span className="text-meta text-primary-400 mr-1 w-20">{t('live.role')}</span>
            <FilterChoice pressed={!role} href={href({ role: undefined })}>
              {t('live.all')}
            </FilterChoice>
            {LIVE_ROLES.map((one) => (
              <FilterChoice key={one} pressed={role === one} href={href({ role: one })}>
                {t(`roles.title.channel.${one}`)}
              </FilterChoice>
            ))}
          </span>
          <span className="flex items-center gap-2 flex-wrap">
            <span className="text-meta text-primary-400 mr-1 w-20">{t('live.kind')}</span>
            <FilterChoice pressed={!kind} href={href({ kind: undefined })}>
              {t('live.all')}
            </FilterChoice>
            <FilterChoice pressed={kind === 'granted'} href={href({ kind: 'granted' })}>
              {t('live.kinds.granted')}
            </FilterChoice>
            <FilterChoice pressed={kind === 'removed'} href={href({ kind: 'removed' })}>
              {t('live.kinds.removed')}
            </FilterChoice>
          </span>
          <span className="flex items-center gap-2 flex-wrap">
            <span className="text-meta text-primary-400 mr-1 w-20">{t('live.size')}</span>
            {SIZES.map((size) => (
              <FilterChoice
                key={size}
                pressed={(min ?? 0) === size}
                href={href({ min: size ? String(size) : undefined })}
              >
                {size ? t('live.atLeast', { n: t.number(size) }) : t('live.all')}
              </FilterChoice>
            ))}
          </span>
          <span className="flex items-center gap-2 flex-wrap">
            <span className="text-meta text-primary-400 mr-1 w-20">
              {t('controls.groups.bots')}
            </span>
            <FilterChoice pressed={bots === 'exclude'} href={href({ bots: undefined })}>
              {t('controls.botModes.hide')}
            </FilterChoice>
            <FilterChoice pressed={bots === 'include'} href={href({ bots: 'include' })}>
              {t('controls.botModes.all')}
            </FilterChoice>
          </span>
        </section>

        <section className="enter pb-12" style={{ '--i': 2 } as CSSProperties}>
          <LiveFeed
            key={JSON.stringify(filter)}
            initial={page}
            filter={filter}
            apiUrl={config.brand.apiUrl}
            wsUrl={config.brand.wsUrl}
          />
          <p className="text-ui text-primary-400 mt-6 max-w-prose">{t('live.note')}</p>
        </section>
      </Container>
    </main>
  );
}

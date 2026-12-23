import { Metadata } from 'next';
import { config } from '@/config';
import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { pageMetadata } from '@/misc/metadata';
import { Container } from '@/components/UI/Container';
import { Support } from '@/components/Support/Support';
import { loadShop } from '@/utils/shopData';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ paid?: string; code?: string }>;
}

export const generateMetadata = async ({ params }: Pick<Props, 'params'>): Promise<Metadata> => {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);

  return {
    ...pageMetadata('/support', locale),
    title: t('pages.support'),
    description: t('support.metaDescription', { brandName: config.brand.name })
  };
};

export default async function SupportPage({ params, searchParams }: Props) {
  const locale = asLocale((await params).locale);
  const { paid, code } = await searchParams;
  const data = await loadShop(locale);

  return (
    <main id="main" className="flex-grow">
      <Container>
        <Support
          locale={locale}
          view="support"
          {...data}
          paid={Boolean(paid)}
          code={typeof code === 'string' ? code.slice(0, 64) : null}
        />
      </Container>
    </main>
  );
}

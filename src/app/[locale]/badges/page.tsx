import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { pageMetadata } from '@/misc/metadata';
import { badgeNames } from '@/misc/badgeNames';
import { BadgeCatalogueEntry } from '@/misc/badges';
import { getBadges } from '@/utils/api/moddex/public';
import { onSale } from '@/misc/shop';
import { CHAT_CLIENTS, CLIENT_KINDS } from '@/misc/chatClients';
import { Container } from '@/components/UI/Container';
import { LocaleLink } from '@/components/UI/LocaleLink';
import { Metadata } from 'next';
import { CSSProperties, FC } from 'react';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export const revalidate = 3600;

export const generateMetadata = async ({ params }: PageProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);

  return {
    ...pageMetadata('/badges', locale),
    title: t('pages.badges'),
    description: t('badgePage.metaDescription')
  };
};

// the blocks of badges.order: kind, project, earned here, twitch; the shop sits after
const BLOCKS = [
  { key: 'kind', from: 0, to: 19 },
  { key: 'project', from: 20, to: 29 },
  { key: 'earned', from: 30, to: 59 },
  { key: 'twitch', from: 60, to: 99 },
  { key: 'shop', from: 100, to: Infinity }
] as const;

export default async function BadgesPage({ params }: PageProps) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const catalogue = await getBadges().catch(() => []);
  const names = badgeNames(catalogue, t);

  const now = Date.now();
  const ahead = (one: BadgeCatalogueEntry) =>
    one.saleFrom && Date.parse(one.saleFrom) > now ? Date.parse(one.saleFrom) : null;
  // only the next drop is announced, later ones stay a surprise
  const nextDrop = Math.min(...catalogue.map((one) => ahead(one) ?? Infinity));
  const shown = catalogue.filter(
    (one) =>
      !one.staticOf &&
      !one.variantOf &&
      (one.visibility ?? 'public') === 'public' &&
      (ahead(one) ?? 0) <= nextDrop
  );
  const variantsOf = (slug: string) => catalogue.filter((one) => one.variantOf === slug);
  const order = (one: BadgeCatalogueEntry) => one.order ?? 0;

  const Card: FC<{ badge: BadgeCatalogueEntry }> = ({ badge }) => {
    const how = `badgePage.how.${badge.slug}`;
    const text = t(how) === how ? null : t(how);
    const held = badge.holders ?? null;
    const variants = variantsOf(badge.slug);
    const price = badge.priceCents ?? null;
    const selling = price !== null && onSale(badge, now);
    const upcoming = Boolean(badge.saleFrom && Date.parse(badge.saleFrom) > now);

    return (
      <li id={badge.slug} className="panel !p-4 flex gap-4 scroll-mt-24">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/badges/${badge.slug}/icon.svg`}
          alt=""
          aria-hidden="true"
          width={48}
          height={48}
          className="h-12 w-12 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-ui font-semibold leading-tight">
            {selling ? (
              <LocaleLink href={`/shop?item=${badge.slug}`} className="hover:underline">
                {names[badge.slug]}
              </LocaleLink>
            ) : (
              names[badge.slug]
            )}
          </h3>
          <p className="text-micro text-primary-400 mt-0.5 tabular">
            {price !== null
              ? selling
                ? t.money(price, 'USD')
                : upcoming
                  ? t('support.shop.from', { date: t.date(badge.saleFrom!) })
                  : t('badgePage.retired')
              : held === null
                ? null
                : held === 0
                  ? t('badgePage.nobody')
                  : t('badges.holders', { count: held, n: t.number(held) })}
          </p>
          {text && <p className="text-ui text-primary-300 mt-2">{text}</p>}
          {variants.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {variants.map((variant) => (
                <li
                  key={variant.slug}
                  className="flex items-center gap-1.5 rounded-md border border-[var(--line)] py-1 pl-1 pr-2"
                  title={names[variant.slug]}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/badges/${variant.slug}/icon.svg`}
                    alt=""
                    aria-hidden="true"
                    width={20}
                    height={20}
                    className="h-5 w-5"
                  />
                  <span className="text-micro text-primary-300">
                    {variant.unlockCents
                      ? t('badgePage.from', { amount: t.money(variant.unlockCents, 'USD') })
                      : names[variant.slug]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </li>
    );
  };

  return (
    <main id="main" className="flex-grow">
      <Container>
        <header className="enter pt-12 pb-8">
          <h1 className="text-h1 mb-3">{t('pages.badges')}</h1>
          <p className="text-lead text-primary-300 max-w-prose">{t('badgePage.lead')}</p>
        </header>

        <section className="enter pb-8" aria-labelledby="block-where">
          <h2 id="block-where" className="text-h2 mb-4">
            {t('badgePage.where.title')}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CLIENT_KINDS.flatMap((kind) => CHAT_CLIENTS.filter((one) => one.kind === kind)).map(
              (client) => {
                const inner = (
                  <>
                    <span className="min-w-0">
                      <span className="text-ui font-semibold block truncate">{client.name}</span>
                      <span className="text-micro text-primary-400 block">
                        {t(`badgePage.where.kinds.${client.kind}`)}
                      </span>
                    </span>
                    <span
                      className={
                        client.live
                          ? 'text-micro text-mod shrink-0'
                          : 'text-micro text-primary-400 shrink-0'
                      }
                    >
                      {t(client.live ? 'badgePage.where.live' : 'badgePage.where.soon')}
                    </span>
                  </>
                );

                return (
                  <li key={client.key}>
                    {client.url ? (
                      <a
                        href={client.url}
                        target="_blank"
                        rel="noopener"
                        className="panel !p-4 flex items-center justify-between gap-3 transition-colors hover:border-[var(--line-strong)]"
                      >
                        {inner}
                      </a>
                    ) : (
                      <span className="panel !p-4 flex items-center justify-between gap-3">
                        {inner}
                      </span>
                    )}
                  </li>
                );
              }
            )}
          </ul>
        </section>

        {BLOCKS.map((block, index) => {
          const listed = shown
            .filter((one) => order(one) >= block.from && order(one) <= block.to)
            .sort((a, b) => order(a) - order(b));
          if (listed.length === 0) return null;

          return (
            <section
              key={block.key}
              className="enter pb-8"
              style={{ '--i': index + 1 } as CSSProperties}
              aria-labelledby={`block-${block.key}`}
            >
              <h2 id={`block-${block.key}`} className="text-h2 mb-4">
                {t(`badgePage.blocks.${block.key}`)}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {listed.map((badge) => (
                  <Card key={badge.slug} badge={badge} />
                ))}
              </ul>
              {block.key === 'shop' && (
                <LocaleLink href="/shop" className="btn mt-4 w-fit">
                  {t('badgePage.toShop')}
                </LocaleLink>
              )}
            </section>
          );
        })}
      </Container>
    </main>
  );
}

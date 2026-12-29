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
import { CSSProperties, FC, ReactNode, Fragment } from 'react';
import { CopyLink, OwnMark } from '@/components/Badges/BadgeTools';
import { outbound } from '@/misc/outbound';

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

// the blocks of badges.order: kind, project, earned here, twitch
const BLOCKS = [
  { key: 'kind', from: 0, to: 19 },
  { key: 'project', from: 20, to: 29 },
  { key: 'earned', from: 30, to: 59 },
  { key: 'twitch', from: 60, to: 99 }
] as const;

export default async function BadgesPage({ params }: PageProps) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const catalogue = await getBadges().catch(() => []);
  // the support page names the green supporter by its colour, here it is the badge itself
  const names: Record<string, string> = {
    ...badgeNames(catalogue, t),
    supporter: t('badges.donator')
  };

  const now = Date.now();
  // a shop badge is listed while it can be bought, never before and never after
  const shown = catalogue.filter(
    (one) =>
      !one.staticOf &&
      !one.variantOf &&
      (one.visibility ?? 'public') === 'public' &&
      (one.priceCents == null || onSale(one, now))
  );
  const variantsOf = (slug: string) => catalogue.filter((one) => one.variantOf === slug);
  const moves = (slug: string) => catalogue.some((one) => one.staticOf === slug);
  const order = (one: BadgeCatalogueEntry) => one.order ?? 0;
  const shop = shown.filter((one) => one.priceCents != null).sort((a, b) => order(a) - order(b));
  const seriesOf = new Map<string, BadgeCatalogueEntry[]>();
  for (const one of shop) {
    if (!one.series) continue;
    seriesOf.set(one.series, [...(seriesOf.get(one.series) ?? []), one]);
  }
  const series = [...seriesOf.values()].filter((members) => members.length > 1);
  const singles = shop.filter((one) => !one.series || (seriesOf.get(one.series)?.length ?? 0) < 2);
  const sharedName = (face: BadgeCatalogueEntry, members: BadgeCatalogueEntry[]) => {
    const [first = [], ...rest] = members.map((one) => (names[one.slug] ?? one.slug).split(' '));
    const shared = first.filter(
      (word, i) => i < first.length - 1 && rest.every((w) => w.length > i + 1 && w[i] === word)
    );
    const cut = shared.findIndex((word, i) => word !== first[i]);
    return (cut < 0 ? shared : shared.slice(0, cut)).join(' ') || (face.series ?? face.slug);
  };

  const Icon: FC<{ slug: string; size: number; animate?: boolean }> = ({
    slug,
    size,
    animate = false
  }) => (
    <span
      className={animate && moves(slug) ? 'badge-moves block shrink-0' : 'block shrink-0'}
      style={
        animate && moves(slug)
          ? ({ '--moves': `url(/badges/${slug}-animated/4x.webp)` } as CSSProperties)
          : undefined
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/badges/${slug}/icon.svg`}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className="block"
        style={{ width: size, height: size }}
      />
    </span>
  );

  const Row: FC<{ badge: BadgeCatalogueEntry }> = ({ badge }) => {
    const how = `badgePage.how.${badge.slug}`;
    const text = t(how) === how ? null : t(how);
    const held = badge.holders ?? null;
    const variants = variantsOf(badge.slug);

    return (
      <li
        id={badge.slug}
        className="group flex gap-4 border-b border-[var(--line)] py-4 first:pt-0 last:border-b-0 scroll-mt-24"
      >
        <span className="relative block shrink-0">
          <Icon slug={badge.slug} size={44} />
          <OwnMark slug={badge.slug} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2.5">
            <h3 className="text-ui font-bold leading-tight">{names[badge.slug]}</h3>
            <CopyLink slug={badge.slug} name={names[badge.slug] ?? badge.slug} />
            {held !== null && (
              <span className="ml-auto whitespace-nowrap font-mono text-micro text-primary-300 tabular">
                {t('badgePage.accounts', { count: held, n: t.number(held) })}
              </span>
            )}
          </div>
          {text && <p className="text-ui text-primary-300 mt-1 max-w-prose">{text}</p>}
          {variants.length > 0 && (
            <ul className="mt-2.5 flex flex-wrap gap-1.5">
              {variants.map((variant) => (
                <li
                  key={variant.slug}
                  className="flex items-center gap-1.5 rounded-md border border-[var(--line)] py-0.5 pl-1 pr-2"
                  title={names[variant.slug]}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/badges/${variant.slug}/icon.svg`}
                    alt=""
                    aria-hidden="true"
                    width={18}
                    height={18}
                    className="h-[18px] w-[18px]"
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

  const Section: FC<{
    id: string;
    title: string;
    note: string;
    index: number;
    children: ReactNode;
  }> = ({ id, title, note, index, children }) => (
    <section
      className="enter mt-11 grid gap-4 border-t border-[var(--line)] pt-11 md:grid-cols-[220px_1fr] md:gap-8"
      style={{ '--i': index } as CSSProperties}
      aria-labelledby={id}
    >
      <header className="md:sticky md:top-24 md:self-start">
        <h2 id={id} className="text-h3 font-extrabold">
          {title}
        </h2>
        <p className="text-micro text-primary-400 mt-1">{note}</p>
      </header>
      <div>{children}</div>
    </section>
  );

  return (
    <main id="main" className="flex-grow">
      <Container>
        <div className="pb-24">
          <header className="enter pt-14">
            <h1 className="text-h1 mb-3">{t('pages.badges')}</h1>
            <p className="text-lead text-primary-300 max-w-prose">{t('badgePage.lead')}</p>
          </header>

          <div className="enter mt-10 border-t border-[var(--line)] pt-5">
            <p className="text-ui text-primary-400 pb-4">{t('badgePage.where.title')}</p>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[9rem_1fr] sm:items-center">
              {CLIENT_KINDS.map((kind) => {
                const clients = CHAT_CLIENTS.filter((one) => one.kind === kind);
                if (!clients.length) return null;

                return (
                  <Fragment key={kind}>
                    <dt className="text-micro text-primary-400">
                      {t(`badgePage.where.kinds.${kind}`)}
                    </dt>
                    <dd>
                      <ul className="flex flex-wrap gap-2.5">
                        {clients.map((client) => {
                          const inner = (
                            <>
                              <i
                                className={`h-2 w-2 rounded-full ${client.live ? 'bg-[var(--mod)]' : 'bg-[var(--line-strong)]'}`}
                              />
                              <span className={client.live ? 'font-bold' : 'text-primary-400'}>
                                {client.name}
                              </span>
                              {!client.live && (
                                <small className="text-micro text-primary-400">
                                  {t('badgePage.where.soon')}
                                </small>
                              )}
                            </>
                          );
                          const pill =
                            'inline-flex items-center gap-2 rounded-full border border-[var(--line)] py-2 pl-3.5 pr-4 text-ui';

                          return (
                            <li key={client.key}>
                              {client.url ? (
                                <a
                                  href={outbound(client.url)}
                                  target="_blank"
                                  rel="noopener"
                                  className={`${pill} transition-colors hover:border-[var(--line-strong)]`}
                                >
                                  {inner}
                                </a>
                              ) : (
                                <span className={pill}>{inner}</span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </dd>
                  </Fragment>
                );
              })}
            </dl>
          </div>

          {BLOCKS.map((block, index) => {
            const listed = shown
              .filter(
                (one) =>
                  one.priceCents == null && order(one) >= block.from && order(one) <= block.to
              )
              .sort((a, b) => order(a) - order(b));
            if (listed.length === 0) return null;

            return (
              <Section
                key={block.key}
                id={`block-${block.key}`}
                title={t(`badgePage.blocks.${block.key}`)}
                note={t(`badgePage.notes.${block.key}`)}
                index={index + 1}
              >
                <ul>
                  {listed.map((badge) => (
                    <Row key={badge.slug} badge={badge} />
                  ))}
                </ul>
              </Section>
            );
          })}

          {shop.length > 0 && (
            <Section
              id="block-shop"
              title={t('badgePage.blocks.shop')}
              note={t('badgePage.notes.shop')}
              index={BLOCKS.length + 1}
            >
              <ul className="grid gap-x-8 sm:grid-cols-2">
                {series.map(([face, ...rest]) => {
                  if (!face) return null;
                  const members = [face, ...rest];
                  const prices = new Set(members.map((one) => one.priceCents));

                  return (
                    <li
                      key={face.slug}
                      id={face.series ?? face.slug}
                      className="flex items-center gap-4 border-b border-[var(--line)] py-3.5 scroll-mt-24 sm:col-span-2"
                    >
                      <span className="relative block shrink-0">
                        <Icon slug={face.slug} size={64} animate />
                      </span>
                      <div className="min-w-0 flex-1">
                        <LocaleLink
                          href={`/shop?item=${face.slug}`}
                          className="text-lead font-bold hover:underline"
                        >
                          {sharedName(face, members)}
                        </LocaleLink>
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {members.map((one) => (
                            <li key={one.slug} id={one.slug} className="scroll-mt-24">
                              <LocaleLink
                                href={`/shop?item=${one.slug}`}
                                title={names[one.slug]}
                                aria-label={names[one.slug]}
                                className="block rounded-md transition-transform hover:scale-110"
                              >
                                <Icon slug={one.slug} size={26} />
                              </LocaleLink>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <span className="ml-auto self-start whitespace-nowrap font-mono text-micro text-primary-300 tabular">
                        {prices.size === 1
                          ? t.money(face.priceCents!, 'USD')
                          : t('badgePage.from', {
                              amount: t.money(
                                Math.min(...members.map((one) => one.priceCents!)),
                                'USD'
                              )
                            })}
                      </span>
                    </li>
                  );
                })}
                {singles.map((badge) => (
                  <li
                    key={badge.slug}
                    id={badge.slug}
                    className="group flex items-center gap-4 border-b border-[var(--line)] py-3.5 scroll-mt-24"
                  >
                    <span className="relative block shrink-0">
                      <Icon slug={badge.slug} size={64} animate />
                      <OwnMark slug={badge.slug} />
                    </span>
                    <LocaleLink
                      href={`/shop?item=${badge.slug}`}
                      className="text-lead font-bold hover:underline"
                    >
                      {names[badge.slug]}
                    </LocaleLink>
                    <span className="ml-auto font-mono text-micro text-primary-300 tabular">
                      {t.money(badge.priceCents!, 'USD')}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </Container>
    </main>
  );
}

import { getTranslator } from '@/i18n/dictionary';
import type { Locale } from '@/i18n/locales';
import { badgeNames } from '@/misc/badgeNames';
import { onSale } from '@/misc/shop';
import { getBadges } from '@/utils/api/moddex/public';
import { LocaleLink } from '@/components/UI/LocaleLink';
import { BadgeTile } from '@/components/ChatBadgePicker';

const SHOWN = 6;

export const HomeShop = async ({ locale }: { locale: Locale }) => {
  const t = getTranslator(locale);
  const catalogue = await getBadges().catch(() => []);
  const now = Date.now();
  const buyable = catalogue.filter(
    (entry) => entry.priceCents !== null && !entry.staticOf && onSale(entry, now)
  );
  const forSale = [...buyable]
    .sort((a, b) => (b.order ?? 0) - (a.order ?? 0))
    .filter(
      (entry, index, all) =>
        !entry.series || all.findIndex((other) => other.series === entry.series) === index
    );

  if (!forSale.length) return null;

  const names = badgeNames(catalogue, t);

  return (
    <div className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-h2 leading-tight">{t('support.shop.title')}</h2>
        <LocaleLink href="/shop" className="btn btn-soft">
          {t('badgePage.toShop')}
        </LocaleLink>
      </div>
      <div className="grid gap-3 grid-cols-3 sm:grid-cols-6">
        {forSale.slice(0, SHOWN).map((one) => (
          <LocaleLink
            key={one.slug}
            href={`/shop?item=${one.slug}`}
            className="rounded-lg border border-[var(--line)] p-2 flex flex-col items-center gap-1.5 hover:border-[var(--line-strong)] hover:bg-[var(--raised)]"
          >
            <BadgeTile slug={one.slug} name={names[one.slug]!} size={48} animated />
            <span className="text-micro font-semibold text-center leading-tight line-clamp-2 max-w-full">
              {names[one.slug]}
            </span>
          </LocaleLink>
        ))}
      </div>
      <p className="text-ui text-primary-400 mt-3">
        {t('shopPage.teaser', { count: buyable.length })}
      </p>
    </div>
  );
};

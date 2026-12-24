import { asLocale, localePath } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { Card, PageHead, Stat, Stats } from '@/components/Dashboard/kit';
import { SearchIcon } from '@/components/Icons';
import { fetchOverview } from '@/actions/dashboard';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ login?: string }>;
}

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/members', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.nav.members')} · Dashboard`
  };
};

export default async function MembersPage({ params, searchParams }: Props) {
  const locale = asLocale((await params).locale);
  const t = getTranslator(locale);
  const login = (await searchParams).login?.trim().replace(/^@/, '').toLowerCase();

  if (login && /^[a-z0-9_]{1,25}$/.test(login)) {
    redirect(localePath(locale, `/dashboard/members/${login}`));
  }

  const overview = await fetchOverview();
  const people = overview.ok ? overview.data.people : null;

  return (
    <>
      <PageHead title={t('dash.nav.members')} />

      <Card className="mb-6">
        <form method="get" className="flex flex-wrap items-center gap-3">
          <label className="search search-md w-full sm:w-80">
            <SearchIcon size={16} color="text-primary-400" />
            <input
              name="login"
              defaultValue={login ?? ''}
              placeholder={t('dash.twitchLogin')}
              aria-label={t('dash.twitchLogin')}
              autoComplete="off"
              autoFocus
            />
          </label>
          <button type="submit" className="btn">
            {t('dash.members.open')}
          </button>
        </form>
        {login && <p className="text-ui text-vip pt-3">{t('dash.members.notALogin')}</p>}
      </Card>

      {people && (
        <Stats>
          <Stat label={t('dash.members.signedIn')} value={t.number(people.signedIn)} />
          <Stat
            label={t('dash.members.new7')}
            value={t.number(people.new7)}
            tone={people.new7 ? 'good' : undefined}
          />
          <Stat label={t('dash.members.new30')} value={t.number(people.new30)} />
          <Stat label={t('dash.members.active7')} value={t.number(people.active7)} />
        </Stats>
      )}
    </>
  );
}

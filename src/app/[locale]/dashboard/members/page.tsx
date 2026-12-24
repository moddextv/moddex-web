import { asLocale, localePath } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';
import { redirect } from 'next/navigation';

import {
  Card,
  Empty,
  PageHead,
  Person,
  Pill,
  Stat,
  Stats,
  Views
} from '@/components/Dashboard/kit';
import { SearchIcon } from '@/components/Icons';
import { fetchOverview, listMembers } from '@/actions/dashboard';
import { LocaleLink } from '@/components/UI/LocaleLink';
import type { MemberSort } from '@/utils/api/moddex/admin';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ login?: string; view?: string }>;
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
  const query = await searchParams;
  const login = query.login?.trim().replace(/^@/, '').toLowerCase();
  const view: MemberSort = query.view === 'new' || query.view === 'most' ? query.view : 'recent';

  if (login && /^[a-z0-9_]{1,25}$/.test(login)) {
    redirect(localePath(locale, `/dashboard/members/${login}`));
  }

  const [overview, members] = await Promise.all([fetchOverview(), listMembers(view)]);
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

      <Views
        href="/dashboard/members"
        current={view}
        options={[
          { key: 'recent', label: t('dash.members.viewRecent') },
          { key: 'new', label: t('dash.members.viewNew') },
          { key: 'most', label: t('dash.members.viewMost') }
        ]}
      />

      <Card className="mb-6">
        {!members.ok ? (
          <p className="text-ui text-primary-400">{t('dash.members.unreadable')}</p>
        ) : members.data.items.length === 0 ? (
          <Empty>{t('dash.members.none')}</Empty>
        ) : (
          <ul className="dash-list">
            {members.data.items.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center justify-between gap-3">
                <LocaleLink
                  href={`/dashboard/members/${member.login ?? member.id}`}
                  className="min-w-0 hover:underline"
                >
                  <Person person={member} />
                </LocaleLink>
                <span className="flex flex-wrap items-center gap-3 sm:gap-5 text-ui">
                  {member.patron && <Pill tone="good">{t('dash.ov.patron')}</Pill>}
                  {member.paidCents > 0 && (
                    <span className="tabular text-primary-300">
                      {t.money(member.paidCents, 'USD')}
                    </span>
                  )}
                  <span className="text-micro text-primary-400 hidden md:inline tabular">
                    {t('dash.members.logins', { count: member.logins })}
                  </span>
                  <span className="text-micro text-primary-400 tabular w-28 text-right">
                    {t.ago(view === 'new' ? member.firstAt : member.lastAt)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

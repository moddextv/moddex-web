import { asLocale, localePath } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { Card, PageHead, Stat, Stats, Views } from '@/components/Dashboard/kit';
import { fetchOverview, listMembers } from '@/actions/dashboard';
import { MembersList } from '@/components/Dashboard/MembersList';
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
        ) : (
          <>
            {login && <p className="text-ui text-vip pb-3">{t('dash.members.notALogin')}</p>}
            <MembersList items={members.data.items} byFirst={view === 'new'} asked={login} />
          </>
        )}
      </Card>
    </>
  );
}

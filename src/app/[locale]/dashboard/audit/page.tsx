import { asLocale } from '@/i18n/locales';
import { getTranslator } from '@/i18n/dictionary';
import { alternatesFor } from '@/misc/metadata';
import { Metadata } from 'next';

import { AuditLog } from '@/components/Dashboard/AuditLog';
import { PageHead, Card } from '@/components/Dashboard/kit';
import { listAudit } from '@/actions/dashboard';

interface MetaProps {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ user?: string }>;
}

export const generateMetadata = async ({ params }: MetaProps): Promise<Metadata> => {
  const locale = asLocale((await params).locale);

  return {
    alternates: alternatesFor('/dashboard/audit', locale),
    robots: { index: false, follow: false },
    title: `${getTranslator(locale)('dash.nav.audit')} · Dashboard`
  };
};

export default async function AuditPage({ params, searchParams }: MetaProps) {
  const t = getTranslator(asLocale((await params).locale));
  const asked = (await searchParams)?.user;
  const user = asked && /^\d{1,20}$/.test(asked) ? asked : undefined;
  const result = await listAudit(user ? 'everything' : 'actions', undefined, user);

  const party =
    user && result.ok
      ? result.data.items.flatMap((row) => [row.actor, row.subject]).find((one) => one?.id === user)
      : undefined;

  return (
    <>
      <PageHead title={t('dash.nav.audit')} />
      {result.ok ? (
        <div className="enter">
          <AuditLog
            initial={result.data}
            user={user ? { id: user, name: party?.name || party?.login || user } : undefined}
          />
        </div>
      ) : (
        <Card>
          <p className="text-ui text-primary-400">{t('dash.auditUnreadable')}</p>
        </Card>
      )}
    </>
  );
}

import { Locale } from '@/i18n/locales';
import { Translator } from '@/i18n/translate';
import { getTranslator } from '@/i18n/dictionary';
import { FC } from 'react';

import { LocaleLink } from '@/components/UI/LocaleLink';
import { Card, Empty, Person, Pill, Stat, Stats, type Tone } from '@/components/Dashboard/kit';
import { readableAudit } from '@/utils/auditText';
import { backupLate, nightlyRuns, size } from '@/utils/jobHealth';
import type { AdminOverview, AuditEntry, JobHealth, PaymentEntry } from '@/utils/api/moddex/admin';

const usd = (t: Translator, cents: number) => t.money(cents, 'USD');

const delta = (t: Translator, now: number, before: number): { note: string; tone: Tone } => {
  if (!before) return { note: t('dash.ov.noComparison'), tone: 'quiet' };
  const change = Math.round(((now - before) / before) * 100);
  return {
    note: t('dash.ov.vsBefore', { change: `${change > 0 ? '+' : ''}${change}` }),
    tone: change >= 0 ? 'good' : 'bad'
  };
};

const lastTwelve = (byMonth: AdminOverview['revenue']['byMonth']) => {
  const now = new Date();
  return Array.from({ length: 12 }, (_, index) => {
    const at = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1));
    const key = at.toISOString().slice(0, 7);
    return {
      key,
      at,
      ...(byMonth.find((one) => one.month === key) ?? {
        totalCents: 0,
        supportCents: 0,
        designCents: 0,
        patronCents: 0
      })
    };
  });
};

const Revenue: FC<{ overview: AdminOverview; t: Translator }> = ({ overview, t }) => {
  const months = lastTwelve(overview.revenue.byMonth);
  const top = Math.max(1, ...months.map((one) => one.totalCents));
  const parts = [
    { key: 'supportCents', label: t('dash.ov.support'), color: 'rgb(var(--founder-rgb))' },
    { key: 'designCents', label: t('dash.ov.designs'), color: 'rgb(var(--vip-rgb))' },
    { key: 'patronCents', label: t('dash.ov.patron'), color: 'rgb(var(--mod-rgb))' }
  ] as const;

  return (
    <Card
      title={t('dash.ov.revenueTitle')}
      blurb={t('dash.ov.revenueTotal', { total: usd(t, overview.revenue.totalCents) })}
      action={
        <span className="flex flex-wrap gap-3">
          {parts.map((part) => (
            <span key={part.key} className="flex items-center gap-1.5 text-micro text-primary-400">
              <span className="w-2.5 h-2.5 rounded-xs" style={{ background: part.color }} />
              {part.label}
            </span>
          ))}
        </span>
      }
    >
      <div className="dash-bars" role="img" aria-label={t('dash.ov.revenueTitle')}>
        {months.map((month) => (
          <div
            key={month.key}
            className="dash-bar"
            title={`${t.monthYear(month.at.toISOString())}: ${usd(t, month.totalCents)}`}
          >
            {month.totalCents === 0 ? (
              <span style={{ height: 2, background: 'var(--line)' }} />
            ) : (
              parts.map((part) => (
                <span
                  key={part.key}
                  style={{
                    height: `${(month[part.key] / top) * 100}%`,
                    background: part.color
                  }}
                />
              ))
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 pt-2">
        {months.map((month) => (
          <span key={month.key} className="flex-1 text-center text-micro text-primary-400 truncate">
            {t.monthName(month.at.toISOString())}
          </span>
        ))}
      </div>
    </Card>
  );
};

type Note = { tone: Tone; text: string; href: string };

const attention = (
  overview: AdminOverview | null,
  health: JobHealth | null,
  t: Translator
): Note[] => {
  const notes: Note[] = [];

  if (health) {
    const nightly = nightlyRuns(health.runs);
    const missed = nightly.total - nightly.ran;
    if (!health.backup || backupLate(health.backup.at, health.backup.expectedEverySeconds)) {
      notes.push({ tone: 'bad', text: t('dash.ov.backupLate'), href: '/dashboard/jobs' });
    }
    if (missed > 0) {
      notes.push({
        tone: 'bad',
        text: t('dash.missedSlot', { count: missed }),
        href: '/dashboard/jobs'
      });
    }
    if (health.snapshot.overdue) {
      notes.push({ tone: 'warn', text: t('dash.ov.snapshotLate'), href: '/dashboard/jobs' });
    }
  }

  if (overview) {
    if (overview.patrons.expiring > 0) {
      notes.push({
        tone: 'warn',
        text: t('dash.ov.patronsExpiring', { count: overview.patrons.expiring }),
        href: '/dashboard/patrons'
      });
    }
    if (overview.counts.reversed30 > 0) {
      notes.push({
        tone: 'warn',
        text: t('dash.ov.reversed', { count: overview.counts.reversed30 }),
        href: '/dashboard/payments'
      });
    }
  }

  return notes;
};

const kindLabel = (t: Translator, kind: string) => t(`dash.pay.kind.${kind}`);

export const Overview: FC<{
  overview: AdminOverview | null;
  health: JobHealth | null;
  payments: PaymentEntry[];
  audit: AuditEntry[];
  locale: Locale;
}> = ({ overview, health, payments, audit, locale }) => {
  const t = getTranslator(locale);
  const notes = attention(overview, health, t);

  return (
    <>
      {overview ? (
        <Stats>
          <Stat
            label={t('dash.ov.revenue30')}
            value={usd(t, overview.revenue.monthCents)}
            {...delta(t, overview.revenue.monthCents, overview.revenue.previousMonthCents)}
            href="/dashboard/payments"
          />
          <Stat
            label={t('dash.ov.patrons')}
            value={t.number(overview.patrons.active)}
            note={t('dash.ov.paying', { count: overview.patrons.paying })}
            href="/dashboard/patrons"
          />
          <Stat
            label={t('dash.ov.newPeople')}
            value={t.number(overview.people.new7)}
            note={t('dash.ov.signedInTotal', { count: overview.people.signedIn })}
            href="/dashboard/members"
          />
          <Stat
            label={t('dash.ov.designsSold')}
            value={t.number(overview.shop.sold30)}
            note={t('dash.ov.redeemed', { count: overview.shop.redeemed30 })}
            href="/dashboard/codes"
          />
        </Stats>
      ) : (
        <Card>
          <p className="text-ui text-primary-400">{t('dash.ov.unreadable')}</p>
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] pb-6">
        {overview && <Revenue overview={overview} t={t} />}

        <Card title={t('dash.ov.attention')}>
          {notes.length === 0 ? (
            <p className="flex items-center gap-2 text-ui text-mod">
              <Pill tone="good">{t('dash.ov.allGood')}</Pill>
            </p>
          ) : (
            <ul className="dash-list">
              {notes.map((note) => (
                <li key={note.text}>
                  <LocaleLink
                    href={note.href}
                    className="flex items-center gap-2.5 text-ui hover:underline"
                  >
                    <Pill tone={note.tone}>{note.tone === 'bad' ? '!' : '·'}</Pill>
                    <span>{note.text}</span>
                  </LocaleLink>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 pb-6">
        <Card
          title={t('dash.ov.latestPayments')}
          action={
            <LocaleLink href="/dashboard/payments" className="btn btn-ghost">
              {t('dash.ov.all')}
            </LocaleLink>
          }
        >
          {payments.length === 0 ? (
            <Empty>{t('dash.pay.none')}</Empty>
          ) : (
            <ul className="dash-list">
              {payments.map((payment) => (
                <li key={payment.id} className="flex items-center justify-between gap-3">
                  <Person person={payment.user} fallback={t('dash.pay.anonymous')} />
                  <span className="flex items-center gap-3 shrink-0">
                    <span className="text-micro text-primary-400 hidden sm:inline">
                      {kindLabel(t, payment.kind)} · {payment.paidAt ? t.ago(payment.paidAt) : ''}
                    </span>
                    <span
                      className={
                        payment.reversedAt
                          ? 'line-through text-primary-400 tabular text-ui'
                          : 'tabular text-ui font-bold'
                      }
                    >
                      {t.money(payment.totalCents, payment.currency.toUpperCase())}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title={t('dash.ov.latestActions')}
          action={
            <LocaleLink href="/dashboard/audit" className="btn btn-ghost">
              {t('dash.ov.all')}
            </LocaleLink>
          }
        >
          {audit.length === 0 ? (
            <Empty>{t('dash.auditEmpty')}</Empty>
          ) : (
            <ul className="dash-list">
              {audit.map((entry) => (
                <li key={entry.id} className="flex flex-col gap-0.5">
                  <span className="text-ui line-clamp-2">{readableAudit(entry)}</span>
                  <span className="text-micro text-primary-400">
                    {entry.type} · {entry.createdAt ? t.ago(entry.createdAt) : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {health && (
        <Card
          title={t('dash.ov.system')}
          action={
            <LocaleLink href="/dashboard/jobs" className="btn btn-ghost">
              {t('dash.nav.jobs')}
            </LocaleLink>
          }
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <span className="text-micro text-primary-400 block">{t('dash.accountsIndexed')}</span>
              <span className="text-h3 tabular block">{t.number(health.snapshot.users ?? 0)}</span>
              <span className="text-micro text-primary-400">
                {health.snapshot.lastAt
                  ? t('dash.readAgo', { ago: t.ago(health.snapshot.lastAt) })
                  : t('dash.noSnapshotYet')}
              </span>
            </div>
            <div>
              <span className="text-micro text-primary-400 block">{t('dash.sweepHead')}</span>
              <span className="text-h3 block">
                {health.sweepHead ? t.ago(health.sweepHead) : t('dash.never')}
              </span>
              <span className="text-micro text-primary-400">{t('dash.oldestNotRevisited')}</span>
            </div>
            <div>
              <span className="text-micro text-primary-400 block">{t('dash.lastBackup')}</span>
              <span className="text-h3 block">
                {health.backup ? t.ago(health.backup.at) : t('dash.never')}
              </span>
              <span className="text-micro text-primary-400">
                {health.backup ? size(health.backup.bytes) : t('dash.nothingWritten')}
              </span>
            </div>
            <div>
              <span className="text-micro text-primary-400 block">{t('dash.nav.channels')}</span>
              <span className="text-h3 tabular block">
                {t.number(overview?.counts.channels ?? 0)}
              </span>
              <span className="text-micro text-primary-400">{t('dash.ov.connected')}</span>
            </div>
          </div>
        </Card>
      )}
    </>
  );
};

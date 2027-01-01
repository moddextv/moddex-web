import { Locale } from '@/i18n/locales';
import { Translator } from '@/i18n/translate';
import { getTranslator } from '@/i18n/dictionary';
import { FC } from 'react';

import { LocaleLink } from '@/components/UI/LocaleLink';
import { Card, Empty, Person, Pill, Stat, Stats, type Tone } from '@/components/Dashboard/kit';
import { RoleDays } from '@/components/Dashboard/RoleDays';
import { auditType } from '@/utils/auditText';
import { AuditSentence } from '@/components/AuditSentence';
import { BadgeTile } from '@/components/ChatBadgePicker';
import type { BadgeCatalogueEntry } from '@/misc/badges';
import { backupLate, nightlyRuns, size } from '@/utils/jobHealth';
import type {
  AdminOverview,
  AuditEntry,
  RoleDay,
  JobHealth,
  PaymentEntry,
  MemberEntry
} from '@/utils/api/moddex/admin';

const LIVE_ROLES = [
  ['mod', 'text-mod'],
  ['vip', 'text-vip'],
  ['founder', 'text-founder'],
  ['artist', 'text-artist']
] as const;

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
      blurb={t('dash.ov.revenueSplit', {
        year: usd(
          t,
          months.reduce((sum, one) => sum + one.totalCents, 0)
        ),
        total: usd(t, overview.revenue.totalCents)
      })}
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
            {month.totalCents > 0 && (
              <>
                <span className="dash-bar-value text-micro text-primary-400 tabular">
                  {usd(t, month.totalCents)}
                </span>
                <span
                  className="dash-bar-stack"
                  style={{ height: `${(month.totalCents / top) * 100}%` }}
                >
                  {parts.map((part) => (
                    <span
                      key={part.key}
                      style={{
                        flexGrow: month[part.key],
                        background: part.color
                      }}
                    />
                  ))}
                </span>
              </>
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

const attention = (health: JobHealth | null, t: Translator): Note[] => {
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

  return notes;
};

const contentLabel = (t: Translator, payment: PaymentEntry) =>
  [
    payment.supportCents > 0 && t('dash.ov.support'),
    payment.designCents > 0 && t('dash.ov.designs'),
    payment.patronCents > 0 && t('dash.ov.patron')
  ]
    .filter(Boolean)
    .join(' + ') || t(`dash.pay.kind.${payment.kind}`);

// shop designs by how many wear them, then how many own them; the animated twin counts with its still
const worn = (catalogue: BadgeCatalogueEntry[]) => {
  const groups = new Map<
    string,
    { slug: string; name: string; wearers: number; holders: number }
  >();
  for (const entry of catalogue) {
    const slug = entry.staticOf ?? entry.slug;
    const base = catalogue.find((one) => one.slug === slug) ?? entry;
    if (base.priceCents === null) continue;
    const group = groups.get(slug) ?? { slug, name: base.name, wearers: 0, holders: 0 };
    group.wearers += entry.wearers ?? 0;
    if (!entry.staticOf) group.holders = entry.holders ?? 0;
    groups.set(slug, group);
  }
  return [...groups.values()]
    .filter((group) => group.holders > 0)
    .sort((a, b) => b.wearers - a.wearers || b.holders - a.holders)
    .slice(0, 6);
};

export const Overview: FC<{
  overview: AdminOverview | null;
  health: JobHealth | null;
  payments: PaymentEntry[];
  audit: AuditEntry[];
  members: MemberEntry[];
  catalogue: BadgeCatalogueEntry[];
  locale: Locale;
}> = ({ overview, health, payments, audit, members, catalogue, locale }) => {
  const t = getTranslator(locale);
  const notes = attention(health, t);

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

      {health && (
        <div className="pb-6">
          <Card
            title={t('dash.ov.system')}
            action={
              <span className="flex flex-wrap items-center justify-end gap-2">
                {notes.map((note) => (
                  <LocaleLink key={note.text} href={note.href}>
                    <Pill tone={note.tone}>{note.text}</Pill>
                  </LocaleLink>
                ))}
                <LocaleLink href="/dashboard/jobs" className="btn btn-ghost">
                  {t('dash.nav.jobs')}
                </LocaleLink>
              </span>
            }
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <span className="text-micro text-primary-400 block">
                  {t('dash.accountsIndexed')}
                </span>
                <span className="text-h3 tabular block">
                  {t.number(health.snapshot.users ?? 0)}
                </span>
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
        </div>
      )}

      {overview && (
        <div className="pb-6">
          <Revenue overview={overview} t={t} />
        </div>
      )}

      {overview && (
        <div className="grid gap-6 lg:grid-cols-2 2xl:grid-cols-3 pb-6">
          <Card title={t('dash.ov.liveTitle')}>
            {overview.live ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-x-8 gap-y-3">
                  <div>
                    <span className="text-micro text-primary-400 block">
                      {t('dash.ov.liveAdded')}
                    </span>
                    <span className="text-h2 font-bold tabular text-mod">
                      {t.number(overview.live.added)}
                    </span>
                  </div>
                  <div>
                    <span className="text-micro text-primary-400 block">
                      {t('dash.ov.liveRemoved')}
                    </span>
                    <span className="text-h2 font-bold tabular text-vip">
                      {t.number(overview.live.removed)}
                    </span>
                  </div>
                </div>
                {overview.live.byRole && (
                  <ul className="dash-list">
                    {LIVE_ROLES.map(([role, tone]) => (
                      <li key={role} className="flex items-baseline justify-between gap-3 text-ui">
                        <span className={tone}>{t(`roles.short.${role}`)}</span>
                        <span className="flex gap-4 tabular font-bold">
                          <span className="text-mod">
                            +{t.number(overview.live!.byRole![role].added)}
                          </span>
                          <span className="text-primary-400 w-20 text-right font-normal">
                            {t('dash.ov.liveFreshOf', {
                              count: overview.live!.byRole![role].fresh ?? 0
                            })}
                          </span>
                          <span className="text-vip w-16 text-right">
                            −{t.number(overview.live!.byRole![role].removed)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <ul className="dash-list">
                  <li className="flex justify-between gap-3 text-ui">
                    <span>{t('dash.ov.liveFresh')}</span>
                    <span className="tabular font-bold">{t.number(overview.live.fresh ?? 0)}</span>
                  </li>
                  <li className="flex justify-between gap-3 text-ui">
                    <span>{t('dash.ov.liveEvent')}</span>
                    <span className="tabular font-bold">{t.number(overview.live.byEvent)}</span>
                  </li>
                  <li className="flex justify-between gap-3 text-ui">
                    <span>{t('dash.ov.liveFirehose')}</span>
                    <span className="tabular font-bold">
                      {t.number(overview.live.firehoseChannels)}
                    </span>
                  </li>
                </ul>
                {overview.live.since && (
                  <span className="text-micro text-primary-400">
                    {t('dash.ov.liveSince', { time: t.time(overview.live.since) })}
                  </span>
                )}
              </div>
            ) : (
              <Empty>{t('dash.ov.unreadable')}</Empty>
            )}
          </Card>

          <Card
            title={t('dash.ov.endingTitle')}
            action={
              <LocaleLink href="/dashboard/patrons" className="btn btn-ghost">
                {t('dash.ov.all')}
              </LocaleLink>
            }
          >
            {!overview.ending?.length ? (
              <Empty>{t('dash.ov.endingNone')}</Empty>
            ) : (
              <ul className="dash-list">
                {overview.ending.map((patron) => (
                  <li key={patron.id} className="flex items-center justify-between gap-3">
                    <Person person={patron} />
                    <span className="flex items-center gap-3 shrink-0">
                      {patron.paying && <Pill tone="good">{t('dash.ov.endingRenews')}</Pill>}
                      <span className="text-micro text-primary-400 tabular">
                        {t.date(patron.until)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title={t('dash.ov.shopTitle')}
            action={
              <LocaleLink href="/dashboard/codes" className="btn btn-ghost">
                {t('dash.ov.all')}
              </LocaleLink>
            }
          >
            {!worn(catalogue).length ? (
              <Empty>{t('dash.ov.shopNone')}</Empty>
            ) : (
              <ul className="dash-list">
                {worn(catalogue).map((design) => (
                  <li key={design.slug} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-3 min-w-0">
                      <BadgeTile
                        slug={design.slug}
                        name={design.name}
                        size={28}
                        label={false}
                        className="rounded"
                      />
                      <span className="text-ui font-semibold truncate">{design.name}</span>
                    </span>
                    <span className="text-micro text-primary-400 shrink-0">
                      {t('dash.ov.shopWorn', {
                        wearers: t.number(design.wearers),
                        holders: t.number(design.holders)
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {overview?.liveDays && overview.liveDays.length > 1 && (
        <div className="pb-6">
          <RoleDays
            days={overview.liveDays.filter(
              (day): day is RoleDay & { day: string; byRole: NonNullable<RoleDay['byRole']> } =>
                Boolean(day.day && day.byRole)
            )}
            t={t}
          />
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2 2xl:grid-cols-3 pb-6">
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
                      {contentLabel(t, payment)} · {payment.paidAt ? t.ago(payment.paidAt) : ''}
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
                  <span className="text-ui line-clamp-2">
                    <AuditSentence row={entry} lead />
                  </span>
                  <span className="text-micro text-primary-400">
                    {auditType(t, entry.type)} · {entry.createdAt ? t.ago(entry.createdAt) : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title={t('dash.ov.newMembers')}
          action={
            <LocaleLink href="/dashboard/members?view=new" className="btn btn-ghost">
              {t('dash.ov.all')}
            </LocaleLink>
          }
        >
          {members.length === 0 ? (
            <Empty>{t('dash.members.none')}</Empty>
          ) : (
            <ul className="dash-list">
              {members.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-3">
                  <Person person={member} />
                  <span className="text-micro text-primary-400 shrink-0">
                    {t.ago(member.firstAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
};

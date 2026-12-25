import type { Translator } from '@/i18n/translate';
import type { AuditEntry, AuditParty } from '@/utils/api/moddex/admin';

type Row = Pick<AuditEntry, 'message' | 'event' | 'data'> &
  Partial<Pick<AuditEntry, 'actor' | 'subject'>>;

const EVENTS = new Set([
  'signedIn',
  'designCreated',
  'designChanged',
  'designDeleted',
  'designUploaded',
  'boostersSynced',
  'keyCreated',
  'keyRotated',
  'keyRevoked',
  'batchCreated',
  'batchDisabled',
  'codeTakenBack',
  'codeRedeemed',
  'patronGranted',
  'patronTakenBack',
  'cartPaid',
  'giftReversed',
  'renewalReversed',
  'planReversed',
  'badgeGranted',
  'badgeRevoked',
  'chatBadgeSet',
  'topSupporter',
  'topSupporterMoved',
  'paymentReversed',
  'supporterRevoked',
  'designRefunded'
]);

const nameOf = (party: AuditParty | null | undefined) =>
  party ? party.name || party.login || party.id : '';

const num = (value: unknown) => (typeof value === 'number' ? value : Number(value) || 0);
const list = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);
const design = (value: unknown) => String(value ?? '').replace(/-/g, ' ');

// what was granted or taken: days and badges, in one phrase
const grant = (t: Translator, data: Record<string, unknown>) =>
  [
    num(data.days) > 0 && t('dash.auditPart.days', { count: num(data.days) }),
    ...list(data.badges).map(design)
  ]
    .filter(Boolean)
    .join(', ') || t('dash.auditPart.nothing');

const cart = (t: Translator, data: Record<string, unknown>) => {
  const parts = [
    num(data.supportCents) > 0 &&
      t('dash.auditPart.support', { amount: t.money(num(data.supportCents), 'USD') }),
    ...list(data.designs).map(design),
    num(data.gifts) > 0 && t('dash.auditPart.gifts', { count: num(data.gifts) }),
    num(data.designGifts) > 0 && t('dash.auditPart.designGifts', { count: num(data.designGifts) }),
    (data.plan === 'month' || data.plan === 'year') && t(`dash.auditPart.plan.${data.plan}`)
  ].filter(Boolean);
  const paid = parts.join(', ') || t('dash.auditPart.nothing');
  const owned = list(data.unclaimed);
  return owned.length
    ? `${paid} · ${t('dash.auditPart.unclaimed', { designs: owned.map(design).join(', ') })}`
    : paid;
};

const reversal = (t: Translator, kind: unknown) =>
  t(kind === 'chargeback' ? 'dash.auditPart.chargeback' : 'dash.auditPart.refund');

const chatTo = (t: Translator, to: unknown) =>
  to === 'none'
    ? t('dash.auditPart.noBadge')
    : to === 'animated'
      ? t('dash.auditPart.animated')
      : to === 'still'
        ? t('dash.auditPart.still')
        : design(to);

const cleared = (t: Translator, data: Record<string, unknown>) =>
  data.cleared ? ` ${t('dash.auditPart.cleared')}` : '';

const sentence = (t: Translator, row: Row, data: Record<string, unknown>): string => {
  const key = `dash.auditEvent.${row.event}`;
  const who = nameOf(row.subject);
  const months = t('dash.auditPart.months', { count: num(data.months) });

  switch (row.event) {
    case 'designCreated':
    case 'designDeleted':
    case 'designRefunded':
      return t(key, { design: design(data.slug) });
    case 'designChanged':
      return t(key, {
        design: design(data.slug),
        fields: list(data.fields)
          .map((field) => t(`dash.auditPart.field.${field}`))
          .join(', ')
      });
    case 'designUploaded':
      return t(key, { design: design(data.slug), file: String(data.file ?? '') });
    case 'boostersSynced':
      return (
        t(key, { granted: num(data.granted), revoked: num(data.revoked) }) +
        (num(data.cleared) ? ` ${t('dash.auditPart.cleared')}` : '')
      );
    case 'keyCreated':
    case 'keyRevoked':
      return t(key, { prefix: String(data.prefix ?? ''), label: String(data.label ?? '') });
    case 'keyRotated':
      return t(key, {
        prefix: String(data.prefix ?? ''),
        from: String(data.from ?? ''),
        label: String(data.label ?? '')
      });
    case 'batchCreated':
      return t(key, {
        name: String(data.name ?? data.batch ?? ''),
        codes: t('dash.auditPart.codes', { count: num(data.count) }),
        kind: t(data.kind === 'trial' ? 'dash.auditPart.trial' : 'dash.auditPart.gift')
      });
    case 'batchDisabled':
      return t(key, { batch: String(data.batch ?? '') });
    case 'codeTakenBack':
      return t(key, { batch: String(data.batch ?? ''), who, what: grant(t, data) });
    case 'codeRedeemed':
      return t(key, { what: grant(t, data) });
    case 'patronGranted':
      return t(key, {
        who,
        days: t('dash.auditPart.days', { count: num(data.days) }),
        reason: String(data.reason ?? '')
      });
    case 'patronTakenBack':
      return t(key, { who, days: t('dash.auditPart.days', { count: num(data.days) }) });
    case 'cartPaid':
      return t(key, { what: cart(t, data) });
    case 'giftReversed':
    case 'planReversed':
      return t(key, { months });
    case 'renewalReversed':
      return t(key, { kind: reversal(t, data.kind), months });
    case 'badgeGranted':
      return t(key, { badge: design(data.badge), who });
    case 'badgeRevoked':
      return t(key, { badge: design(data.badge), who }) + cleared(t, data);
    case 'chatBadgeSet':
      return t(key, { who, to: chatTo(t, data.to) });
    case 'topSupporter':
      return t(key, { amount: t.money(num(data.cents), 'USD') });
    case 'topSupporterMoved':
      return t(key, { kind: reversal(t, data.kind), amount: t.money(num(data.cents), 'USD') });
    case 'paymentReversed':
      return t(key, { kind: reversal(t, data.kind) });
    case 'supporterRevoked':
      return t(key) + cleared(t, data);
    default:
      return t(key);
  }
};

// raw ids in an unknown row become names, so it still reads
const named = (row: Row) =>
  [row.actor, row.subject].reduce(
    (text, party) =>
      party?.login && party.id
        ? text.replace(new RegExp(`\\b${party.id}\\b`, 'g'), party.name || party.login)
        : text,
    row.message
  );

// lead names who did it, for lists without a column for that
export const auditText = (t: Translator, row: Row, lead = false): string => {
  if (!row.event || !EVENTS.has(row.event)) return named(row);

  const text = sentence(t, row, row.data ?? {});
  const doer = nameOf(row.actor ?? row.subject);
  return lead && doer ? `${doer}: ${text}` : text;
};

export const auditType = (t: Translator, type: string) =>
  ['badge', 'booster', 'client-key', 'code', 'donation', 'login', 'patron'].includes(type)
    ? t(`dash.auditTypes.${type.replace('-k', 'K')}`)
    : type;

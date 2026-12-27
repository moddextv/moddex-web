import { tokenize, type Translator } from '@/i18n/translate';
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
  'keyBlocked',
  'keyUnblocked',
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
  'optedOut',
  'optedIn',
  'discordLinked',
  'discordUnlinked',
  'channelConnected',
  'channelDisconnected',
  'moderatedShared',
  'channelHidden',
  'channelShown',
  'giftReceived',
  'topSupporter',
  'topSupporterMoved',
  'paymentReversed',
  'supporterRevoked',
  'designRefunded'
]);

export const nameOf = (party: AuditParty | null | undefined) =>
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

// newer rows carry what was worn before and whether it moves
export interface ChatChange {
  key: string;
  vars: Record<string, string>;
  from: string | null;
  to: string;
  extra: string;
}

export const chatChange = (t: Translator, data: Record<string, unknown>, who = ''): ChatChange => {
  if (data.badge) {
    const to = String(data.badge);
    return {
      key: who ? 'dash.auditEvent.chatBadgeSet' : 'dash.auditEvent.chatBadgeOwn',
      vars: { who, to: design(to) },
      from: null,
      to,
      extra: chatTo(t, data.to)
    };
  }

  const to = String(data.to ?? 'none');
  const from = !who && data.from !== undefined ? String(data.from) : null;
  const moves = data.animate !== undefined && to !== 'none';
  return {
    key: from
      ? 'dash.auditEvent.chatBadgeChanged'
      : who
        ? 'dash.auditEvent.chatBadgeSet'
        : 'dash.auditEvent.chatBadgeOwn',
    vars: { who, to: chatTo(t, to), ...(from ? { from: chatTo(t, from) } : {}) },
    from,
    to,
    extra: moves ? chatTo(t, data.animate ? 'animated' : 'still') : ''
  };
};

const flat = (text: string) =>
  tokenize(text)
    .map((token) => token.text)
    .join('');

const chatSentence = (t: Translator, change: ChatChange, withExtra = true) =>
  flat(t(change.key, change.vars)) + (withExtra && change.extra ? `, ${change.extra}` : '');

const gift = (t: Translator, data: Record<string, unknown>) =>
  data.design
    ? design(data.design)
    : t('dash.auditPart.patronMonths', {
        months: t('dash.auditPart.months', { count: num(data.months) })
      });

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
    case 'keyBlocked':
    case 'keyUnblocked':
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
    case 'cartPaid': {
      const donationOnly =
        num(data.supportCents) > 0 &&
        !list(data.designs).length &&
        !num(data.gifts) &&
        !num(data.designGifts) &&
        !data.plan;
      if (donationOnly) {
        return t('dash.auditEvent.donated', { amount: t.money(num(data.supportCents), 'USD') });
      }
      const total = num(data.totalCents);
      return t(key, { what: cart(t, data) }) + (total > 0 ? ` · ${t.money(total, 'USD')}` : '');
    }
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
      return chatSentence(t, chatChange(t, data, who));
    case 'moderatedShared':
      return t(key, { channels: t.number(num(data.channels)) });
    case 'channelHidden':
    case 'channelShown':
      return t(key, { channel: String(data.channel ?? '') });
    case 'giftReceived':
      return t(key, { who, what: gift(t, data) });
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

// a run of uploads as one sentence, anything else worded by its newest row
export const auditFoldText = (t: Translator, rows: Row[]): string => {
  const [first] = rows;
  if (!first) return '';
  if (rows.length === 1 || first.event !== 'designUploaded') return auditText(t, first);

  return t('dash.auditEvent.designUploadedMany', {
    files: t('dash.auditPart.files', { count: rows.length }),
    designs: [...new Set(rows.map((row) => design(row.data?.slug)))].join(', ')
  });
};

// the same rows worded for the person they are about
export const activityText = (t: Translator, row: Row): string => {
  const data = row.data ?? {};
  const days = t('dash.auditPart.days', { count: num(data.days) });

  switch (row.event) {
    case 'chatBadgeSet':
      return chatSentence(t, chatChange(t, data), false);
    case 'patronGranted':
    case 'patronTakenBack':
      return t(`settings.activity.${row.event}`, { days });
    case 'badgeGranted':
      return t('settings.activity.badgeGranted', { badge: design(data.badge) });
    case 'badgeRevoked':
      return t('settings.activity.badgeRevoked', { badge: design(data.badge) }) + cleared(t, data);
    case 'codeTakenBack':
      return num(data.days) > 0 || list(data.badges).length
        ? t('settings.activity.codeTakenBack', { what: grant(t, data) })
        : t('settings.activity.codeTakenBackEmpty');
    case 'giftReceived':
      return t('settings.activity.giftReceived', { what: gift(t, data) });
    default:
      return auditText(t, row);
  }
};

// what a member's row says under its sentence
export const activityNote = (t: Translator, row: Row): string =>
  row.event === 'chatBadgeSet' ? chatChange(t, row.data ?? {}).extra : '';

export const auditType = (t: Translator, type: string) =>
  ['badge', 'booster', 'client-key', 'code', 'donation', 'login', 'patron', 'settings'].includes(
    type
  )
    ? t(`dash.auditTypes.${type.replace('-k', 'K')}`)
    : type;

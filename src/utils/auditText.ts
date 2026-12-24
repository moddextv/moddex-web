import type { AuditEntry } from '@/utils/api/moddex/admin';

const usd = (cents: string | number) => `$${(Number(cents) / 100).toFixed(2)}`;
const counted = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

const cart = (
  _: string,
  buyer: string,
  support: string,
  designs: string,
  gifts: string,
  designGifts: string,
  plan: string,
  rest = ''
) => {
  const parts = [
    Number(support) > 0 && `${usd(support)} support`,
    designs !== 'none' && designs,
    Number(gifts) > 0 && counted(Number(gifts), 'patron gift'),
    Number(designGifts) > 0 && counted(Number(designGifts), 'design gift'),
    plan !== 'none' && `${plan} plan`
  ].filter(Boolean);
  return `${buyer} paid for ${parts.join(', ') || 'nothing'}${rest}`;
};

// older rows were written for a log file; these read them back as sentences
const REWRITES: [RegExp, (...match: string[]) => string][] = [
  [
    /^(.+?) paid a cart: support (\d+), designs (.+?), (\d+) patron gifts, (\d+) design gifts, plan (\S+)(;.*)?$/,
    cart
  ],
  [
    /^top-(?:supporter|donator) is now (.+?): (\d+)$/,
    (_, who, cents) => `${who} is now top supporter with ${usd(cents)}`
  ],
  [
    /^top-(?:supporter|donator) moved to (.+?) after a (\w+): (\d+)$/,
    (_, who, kind, cents) => `top supporter moved to ${who} after a ${kind}, ${usd(cents)}`
  ],
  [/(\d+) ([a-z ]*?)\(s\)/g, (_, count, noun) => counted(Number(count), noun)]
];

export const readableAudit = (
  row: Pick<AuditEntry, 'message'> & Partial<Pick<AuditEntry, 'actor' | 'subject'>>
): string => {
  const named = [row.actor, row.subject].reduce(
    (text, party) =>
      party?.login && party.id
        ? text.replace(new RegExp(`\\b${party.id}\\b`, 'g'), party.name || party.login)
        : text,
    row.message
  );
  return REWRITES.reduce(
    (text, [pattern, rewrite]) => text.replace(pattern, rewrite as (...args: string[]) => string),
    named
  );
};

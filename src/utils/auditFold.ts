import type { AuditEntry } from '@/utils/api/moddex/admin';

export type AuditFold = { key: string; rows: AuditEntry[] };
export type AuditDay = { day: string; at: string | null; folds: AuditFold[] };

const BURST_MS = 30 * 60 * 1000;

const dayOf = ({ createdAt }: AuditEntry, zone: string) =>
  createdAt ? new Date(createdAt).toLocaleDateString('en-CA', { timeZone: zone }) : '';

const near = (a: AuditEntry, b: AuditEntry) =>
  Math.abs(Date.parse(a.createdAt ?? '') - Date.parse(b.createdAt ?? '')) <= BURST_MS;

const belongs = (last: AuditEntry, next: AuditEntry) => {
  if (last.event !== next.event || last.actor?.id !== next.actor?.id) return false;
  if (next.event === 'designUploaded') return near(last, next);

  // two equal payments are two payments
  return (
    next.type !== 'donation' &&
    last.type === next.type &&
    last.message === next.message &&
    JSON.stringify(last.data) === JSON.stringify(next.data) &&
    last.subject?.id === next.subject?.id
  );
};

// newest first in, one block per day out, neighbours that say the same thing in one fold
export const foldAudit = (rows: AuditEntry[], zone = 'UTC'): AuditDay[] => {
  const days: AuditDay[] = [];

  for (const row of rows) {
    const day = dayOf(row, zone);
    let block = days.at(-1);

    if (!block || block.day !== day) {
      block = { day, at: row.createdAt, folds: [] };
      days.push(block);
    }

    const fold = block.folds.at(-1);
    const last = fold?.rows.at(-1);

    if (fold && last && belongs(last, row)) fold.rows.push(row);
    else block.folds.push({ key: row.id, rows: [row] });
  }

  return days;
};

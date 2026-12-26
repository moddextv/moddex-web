import { describe, expect, it } from 'vitest';

import { getTranslator } from '@/i18n/dictionary';
import type { AuditEntry } from '@/utils/api/moddex/admin';
import { foldAudit } from '@/utils/auditFold';
import { auditFoldText } from '@/utils/auditText';

const maersux = { id: '1', login: 'maersux', name: 'maersux', avatar: '' };
let id = 100;

const row = (over: Partial<AuditEntry> = {}): AuditEntry => ({
  id: String(id--),
  type: 'badge',
  event: 'designChanged',
  data: null,
  message: 'changed',
  createdAt: '2026-12-26T20:33:00.000Z',
  actor: maersux,
  subject: null,
  ...over
});

const upload = (slug: string, file: string, createdAt: string) =>
  row({
    event: 'designUploaded',
    data: { slug, file },
    message: `1 uploaded ${file} for ${slug}`,
    createdAt
  });

const sizes = (rows: AuditEntry[]) =>
  foldAudit(rows).map((day) => day.folds.map((fold) => fold.rows.length));

describe('the audit log folds what repeats', () => {
  it('reads one upload session as one row naming every design', () => {
    const rows = [
      upload('abyss-animated', 'icon.svg', '2026-12-26T20:33:09.000Z'),
      upload('abyss-animated', '1x.webp', '2026-12-26T20:33:05.000Z'),
      upload('abyss', 'icon.svg', '2026-12-26T20:33:01.000Z')
    ];

    expect(sizes(rows)).toEqual([[3]]);
    expect(auditFoldText(getTranslator('en'), rows)).toBe(
      'Uploaded 3 files for abyss animated, abyss'
    );
  });

  it('cuts the days where the reader has midnight', () => {
    const rows = [
      upload('abyss', 'icon.svg', '2026-12-26T23:10:00.000Z'),
      upload('abyss', '1x.webp', '2026-12-26T22:50:00.000Z')
    ];

    expect(foldAudit(rows).map(({ day }) => day)).toEqual(['2026-12-26']);
    expect(foldAudit(rows, 'Europe/Zurich').map(({ day }) => day)).toEqual([
      '2026-12-27',
      '2026-12-26'
    ]);
  });

  it('keeps two sessions, two days and two people apart', () => {
    const late = upload('abyss', 'icon.svg', '2026-12-26T20:33:00.000Z');

    expect(sizes([late, upload('lava', 'icon.svg', '2026-12-26T19:40:00.000Z')])).toEqual([[1, 1]]);
    expect(
      sizes([
        upload('abyss', 'icon.svg', '2026-12-26T00:01:00.000Z'),
        upload('abyss', '1x.webp', '2026-12-25T23:59:00.000Z')
      ])
    ).toEqual([[1], [1]]);
    expect(sizes([late, { ...late, id: '1', actor: { ...maersux, id: '2' } }])).toEqual([[1, 1]]);
  });

  it('folds equal neighbours but never two payments', () => {
    expect(sizes([row(), row(), row({ message: 'other' })])).toEqual([[2, 1]]);

    const paid = { type: 'donation', event: 'cartPaid', message: 'paid $5' };
    expect(sizes([row(paid), row(paid)])).toEqual([[1, 1]]);
  });

  it('drops no row', () => {
    const rows = [row(), row(), upload('a', 'b', '2026-12-25T10:00:00.000Z'), row({ event: null })];
    const kept = foldAudit(rows).flatMap((day) => day.folds.flatMap((fold) => fold.rows));

    expect(kept).toEqual(rows);
  });
});

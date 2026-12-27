'use client';

import { FC, ReactNode, useState } from 'react';

import { ChevronDownIcon } from '@/components/Icons';
import { Reveal } from '@/components/UI/Accordion';
import { useT } from '@/i18n/context';
import type { AuditEntry } from '@/utils/api/moddex/admin';
import { foldAudit } from '@/utils/auditFold';
import { auditFoldText, auditType } from '@/utils/auditText';
import { AuditSentence } from '@/components/AuditSentence';

type Who = (row: AuditEntry) => ReactNode;

const SIGNS = {
  add: <path d="M12 5v14M5 12h14" />,
  remove: <path d="M5 12h14" />,
  change: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  money: <path d="M3 6h18v12H3zM3 10h18" />,
  person: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
} satisfies Record<string, ReactNode>;

export const signOf = ({ event, type }: AuditEntry): keyof typeof SIGNS => {
  if (event === 'designUploaded') return 'upload';
  if (type === 'login') return 'person';
  if (
    event &&
    /Deleted|Revoked|Disabled|TakenBack|Reversed|Refunded|Unlinked|Disconnected|keyBlocked/.test(
      event
    )
  )
    return 'remove';
  if (event && /Created|Granted|Redeemed|Received|Linked|Connected/.test(event)) return 'add';
  if (type === 'donation') return 'money';
  return 'change';
};

export const Sign: FC<{ row: AuditEntry }> = ({ row }) => {
  const t = useT();

  return (
    <span className="text-primary-400" title={auditType(t, row.type)}>
      <svg
        width={16}
        height={16}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {SIGNS[signOf(row)]}
      </svg>
    </span>
  );
};

const Fold: FC<{ rows: AuditEntry[]; who: Who }> = ({ rows, who }) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [first] = rows;
  if (!first) return null;

  const text = auditFoldText(t, rows);
  const uploads = first.event === 'designUploaded';

  return (
    <>
      <div className="row cols-audit">
        <Sign row={first} />

        {rows.length === 1 ? (
          <span className="text-ui min-w-0 break-words">
            <AuditSentence row={first} />
          </span>
        ) : (
          <button
            type="button"
            className="audit-fold text-ui"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <span className="min-w-0 break-words">{text}</span>
            {!uploads && <span className="tabular text-primary-400">×{rows.length}</span>}
            <ChevronDownIcon size={14} color="text-primary-400" />
          </button>
        )}

        <span className="min-w-0 truncate">{who(first)}</span>

        <span className="text-ui text-primary-400 tabular whitespace-nowrap text-right">
          {t.time(first.createdAt)}
        </span>
      </div>

      <Reveal open={open}>
        {rows.map((row) => (
          <div key={row.id} className="row cols-audit is-detail text-primary-300">
            <span />
            <span className="text-ui min-w-0 break-words">
              <AuditSentence row={row} />
            </span>
            <span />
            <span className="text-ui text-primary-400 tabular whitespace-nowrap text-right">
              {t.time(row.createdAt)}
            </span>
          </div>
        ))}
      </Reveal>
    </>
  );
};

export const AuditRows: FC<{ rows: AuditEntry[]; who: Who }> = ({ rows, who }) => {
  const t = useT();

  return foldAudit(rows).map(({ day, at, folds }) => (
    <section key={folds[0]?.key ?? day}>
      <h2 className="audit-day">{t.dateLong(at)}</h2>
      {folds.map((fold) => (
        <Fold key={fold.key} rows={fold.rows} who={who} />
      ))}
    </section>
  ));
};

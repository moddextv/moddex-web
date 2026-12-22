'use client';

import { Translator } from '@/i18n/translate';
import { useT } from '@/i18n/context';
import { FC, useState } from 'react';
import clsx from 'clsx';
import { LocaleLink } from '@/components/UI/LocaleLink';
import { Image } from '@/components/UI/Image';

import { listDonations } from '@/actions/dashboard';
import type { DonorBoard, DonorEntry, Ledger, LedgerEntry } from '@/utils/api/moddex/admin';

// a refunded charge still wearing a donator badge is the case to catch
const COUNTED = new Set(['paid', 'db_insertion']);

type View = 'payments' | 'donors';

const Who: FC<{ row: LedgerEntry; t: Translator }> = ({ row, t }) =>
  row.login ? (
    <LocaleLink href={`/user/${row.login}`} className="row-name text-base font-bold truncate">
      {row.displayName || row.login}
    </LocaleLink>
  ) : (
    <span className="text-base truncate" title={t('dash.don.noAccountLinked')}>
      {row.donorName || t('dash.don.anonymous')}
    </span>
  );

const Donor: FC<{ row: DonorEntry; t: Translator }> = ({ row, t }) => (
  <span className="flex items-center gap-2 min-w-0">
    {row.login ? (
      <LocaleLink href={`/user/${row.login}`} className="row-name text-base font-bold truncate">
        {row.displayName || row.login}
      </LocaleLink>
    ) : (
      <span className="text-base truncate">{row.userId}</span>
    )}
    {row.top && (
      <Image
        src="/badges/top-supporter/icon.svg"
        alt={t('badges.alt', { name: t('badges.topDonator') })}
        title={t('badges.topDonator')}
        width={20}
        height={20}
        radius="sm"
        className="shrink-0"
      />
    )}
  </span>
);

const Donors: FC<{ board: DonorBoard; t: Translator }> = ({ board, t }) => (
  <>
    <div className="rows">
      <div className="row-head cols-donors">
        <span>{t('dash.don.place')}</span>
        <span>{t('dash.don.who')}</span>
        <span className="text-right">{t('dash.don.payments')}</span>
        <span>{t('dash.don.latest')}</span>
        <span className="text-right">{t('dash.amount')}</span>
      </div>

      {board.items.map((row) => (
        <div key={row.userId} className="row cols-donors">
          <span className="text-ui text-primary-400 tabular">{t.number(row.place)}</span>
          <Donor row={row} t={t} />
          <span className="text-ui text-primary-300 tabular text-right">
            {t.number(row.payments)}
          </span>
          <span className="text-ui text-primary-300 tabular">{t.date(row.latest)}</span>
          <span className="text-ui font-bold tabular text-right">
            {t.money(row.totalCents, 'USD')}
          </span>
        </div>
      ))}
    </div>

    {board.unlinked.payments > 0 && (
      <p className="text-ui text-primary-400 px-4 pt-4">
        {t('dash.don.unlinked', {
          total: t.money(board.unlinked.totalCents, 'USD'),
          count: t.number(board.unlinked.payments)
        })}
      </p>
    )}
  </>
);

export const Donations: FC<{ initial: Ledger; donors: DonorBoard | null }> = ({
  initial,
  donors
}) => {
  const t = useT();
  const [view, setView] = useState<View>('payments');
  const [rows, setRows] = useState(initial.items);
  const [cursor, setCursor] = useState(initial.cursor);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [busy, setBusy] = useState(false);

  const total = rows
    .filter((row) => COUNTED.has(row.status))
    .reduce((sum, row) => sum + row.amountCents, 0);

  const more = async () => {
    if (!cursor) return;

    setBusy(true);
    const next = await listDonations(cursor);
    setBusy(false);

    if (!next.ok) return;

    setRows([...rows, ...next.data.items]);
    setCursor(next.data.cursor);
    setHasMore(next.data.hasMore);
  };

  const showDonors = view === 'donors' && donors;

  return (
    <div className="panel-flush">
      <div className="flex items-center gap-3 flex-wrap px-4 pb-5">
        <h2 className="text-h2">{t('dash.donations')}</h2>
        <span className="w-full sm:w-auto sm:ml-auto text-ui text-primary-400">
          {showDonors
            ? t('dash.don.donorsSummary', { count: donors.items.length })
            : t('dash.don.summary', {
                shown: t.number(rows.length),
                total: t.money(total, 'USD')
              })}
        </span>
      </div>

      {donors && (
        <nav aria-label={t('dash.don.view')} className="flex flex-wrap gap-2 px-4 pb-5">
          {(['payments', 'donors'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              className={clsx('option', view === option && 'is-active')}
              onClick={() => setView(option)}
            >
              {t(option === 'payments' ? 'dash.don.byPayment' : 'dash.don.byDonor')}
            </button>
          ))}
        </nav>
      )}

      {showDonors ? (
        <Donors board={donors} t={t} />
      ) : (
        <>
          <div className="rows">
            <div className="row-head cols-donations">
              <span>{t('dash.don.who')}</span>
              <span>{t('dash.when')}</span>
              <span>{t('dash.status')}</span>
              <span className="text-right">{t('dash.amount')}</span>
            </div>

            {rows.map((row) => (
              <div key={row.id} className="row cols-donations">
                <span className="min-w-0">
                  <Who row={row} t={t} />
                </span>

                <span className="text-ui text-primary-300 tabular">{t.date(row.time)}</span>

                <span
                  className={
                    COUNTED.has(row.status)
                      ? 'text-ui text-primary-400'
                      : 'text-ui text-vip font-bold'
                  }
                >
                  {row.status}
                </span>

                <span className="text-ui tabular text-right">
                  {t.money(row.amountCents, 'USD')}
                </span>
              </div>
            ))}
          </div>

          {hasMore ? (
            <div className="px-4 py-4">
              <button type="button" className="button" onClick={() => void more()} disabled={busy}>
                {busy ? t('dash.loading') : t('dash.loadMore')}
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};

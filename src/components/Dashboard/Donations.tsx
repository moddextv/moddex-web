'use client';

import { Translator } from '@/i18n/translate';
import { useT } from '@/i18n/context';
import { FC } from 'react';
import { LocaleLink } from '@/components/UI/LocaleLink';
import { Image } from '@/components/UI/Image';

import type { DonorBoard, DonorEntry } from '@/utils/api/moddex/admin';

const Donor: FC<{ row: DonorEntry; t: Translator }> = ({ row, t }) => (
  <span className="flex items-center gap-2 min-w-0">
    {row.login ? (
      <LocaleLink
        href={`/dashboard/members/${row.login}`}
        className="row-name text-base font-bold truncate"
      >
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

export const DonorList: FC<{ board: DonorBoard }> = ({ board }) => {
  const t = useT();
  return <Donors board={board} t={t} />;
};

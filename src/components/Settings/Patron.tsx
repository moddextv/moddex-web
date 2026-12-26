'use client';

import { FC, useState } from 'react';
import { useI18n } from '@/i18n/context';
import { useAction } from '@/hooks/useAction';
import { setPatronRenewal } from '@/actions/shop';
import { LocaleLink } from '@/components/UI/LocaleLink';

interface PatronProps {
  until: string | null;
  renewal: { renews: boolean; endsAt: string | null } | null;
  byRole?: boolean;
}

export const Patron: FC<PatronProps> = ({ until, renewal: initial, byRole = false }) => {
  const { t, rich } = useI18n();
  const [renewal, setRenewal] = useState(initial);
  const save = useAction(setPatronRenewal, { onSuccess: (next) => setRenewal(next) });

  const active = Boolean(until && Date.parse(until) > Date.now());
  const date = renewal?.endsAt ?? until;
  const link = (chunk: string) => (
    <LocaleLink href="/support" className="underline underline-offset-2">
      {chunk}
    </LocaleLink>
  );

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
      <p className="text-ui text-primary-300">
        {byRole && !renewal
          ? t('settings.patron.byRole')
          : renewal && date
            ? t(renewal.renews ? 'settings.patron.renews' : 'settings.patron.ends', {
                date: t.date(date)
              })
            : active && until
              ? rich('settings.patron.gifted', { link }, { date: t.date(until) })
              : rich('settings.patron.none', { link })}
      </p>
      {renewal && (
        <span>
          <button
            type="button"
            disabled={save.pending}
            onClick={() => void save.run(!renewal.renews)}
            className={renewal.renews ? 'btn btn-soft btn-sm' : 'btn btn-sm'}
          >
            {t(renewal.renews ? 'settings.patron.stop' : 'settings.patron.keep')}
          </button>
        </span>
      )}
      {save.error && <p className="text-ui text-founder">{t('settings.patron.failed')}</p>}
    </div>
  );
};

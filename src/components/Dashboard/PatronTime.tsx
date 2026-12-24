'use client';

import { FC, FormEvent, useState, useTransition } from 'react';
import clsx from 'clsx';

import { ConfirmDialog } from '@/components/UI/ConfirmDialog';
import { grantPatronTime, listPatronGrants, takeBackPatronGrant } from '@/actions/codes';
import { useI18n } from '@/i18n/context';
import type { PatronGrant } from '@/utils/api/moddex/admin';

const PRESETS = [7, 30, 90, 365];

export const PatronTime: FC<{ grants: PatronGrant[]; login?: string; userId?: string }> = ({
  grants: first,
  login: fixed,
  userId
}) => {
  const { t } = useI18n();
  const mine = (list: PatronGrant[]) =>
    userId ? list.filter((one) => one.userId === userId) : list;
  const [grants, setGrants] = useState(mine(first));
  const [pending, start] = useTransition();
  const [login, setLogin] = useState('');
  const [days, setDays] = useState('30');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [asked, setAsked] = useState<PatronGrant | null>(null);

  const who = (fixed ?? login).trim().replace(/^@/, '');

  const reload = async () => {
    const next = await listPatronGrants();
    if (next.ok) setGrants(mine(next.data.items));
  };

  const grant = (event: FormEvent) => {
    event.preventDefault();
    start(async () => {
      setMessage(null);
      const result = await grantPatronTime(who, Number(days), reason.trim());

      if (!result.ok) return setMessage({ ok: false, text: t('dash.patron.failed') });
      if ('unknown' in result.data)
        return setMessage({ ok: false, text: t('dash.noAccountCalled', { login: who }) });

      setMessage({
        ok: true,
        text: t('dash.patron.granted', { login: who, date: t.date(result.data.until) })
      });
      if (!fixed) setLogin('');
      setReason('');
      await reload();
    });
  };

  const takeBack = () =>
    start(async () => {
      if (!asked) return;
      const result = await takeBackPatronGrant(asked.id);
      setAsked(null);
      if (!result.ok) return setMessage({ ok: false, text: t('dash.patron.takeBackFailed') });
      await reload();
    });

  const field = 'search search-md w-full';

  return (
    <>
      <form onSubmit={grant} className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-3">
          {!fixed && (
            <label className="flex flex-col gap-1.5 sm:w-56">
              <span className="text-meta text-primary-400">{t('dash.twitchLogin')}</span>
              <span className={field}>
                <input value={login} maxLength={26} onChange={(e) => setLogin(e.target.value)} />
              </span>
            </label>
          )}
          <label className="flex flex-col gap-1.5 sm:flex-1">
            <span className="text-meta text-primary-400">{t('dash.patron.reason')}</span>
            <span className={field}>
              <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <span className="flex flex-col gap-1.5">
            <span className="text-meta text-primary-400">{t('dash.patron.days')}</span>
            <span className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={clsx('option', days === String(preset) && 'is-active')}
                  onClick={() => setDays(String(preset))}
                >
                  {t('dash.codes.daysCount', { count: preset })}
                </button>
              ))}
              <span className={clsx(field, 'w-24')}>
                <input
                  value={days}
                  inputMode="numeric"
                  aria-label={t('dash.patron.days')}
                  onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))}
                />
              </span>
            </span>
          </span>

          <button
            className="btn ml-auto"
            disabled={pending || !who || !Number(days) || !reason.trim()}
          >
            {t('dash.patron.grant')}
          </button>
        </div>

        <p className={clsx('text-ui min-h-5', message?.ok ? 'text-mod' : 'text-vip')}>
          {message?.text}
        </p>
      </form>

      {grants.length > 0 && (
        <ul className="dash-list pt-2">
          {grants.map((one) => (
            <li
              key={one.id}
              className={clsx(
                'flex flex-wrap items-center justify-between gap-3',
                one.revokedAt && 'opacity-50'
              )}
            >
              <span className="flex flex-col min-w-0">
                <span className="text-ui font-bold truncate">
                  {!fixed && <>{one.displayName ?? one.login ?? one.userId} · </>}
                  {t('dash.codes.daysCount', { count: one.days })}
                </span>
                <span className="text-micro text-primary-400">
                  {[
                    one.source === 'code' ? t('dash.patron.viaCode') : one.reason,
                    one.createdAt ? t.date(one.createdAt) : '',
                    one.revokedAt ? t('dash.patron.revoked') : ''
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>

              {!one.revokedAt && one.source !== 'code' && (
                <button
                  className="btn btn-ghost shrink-0"
                  disabled={pending}
                  onClick={() => setAsked(one)}
                >
                  {t('dash.patron.takeBack')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={asked !== null}
        pending={pending}
        title={t('dash.patron.takeBackTitle')}
        body={t('dash.patron.takeBackBody', {
          login: asked?.login ?? asked?.userId ?? '',
          count: asked?.days ?? 0
        })}
        confirm={t('dash.patron.takeBack')}
        cancel={t('common.cancel')}
        onConfirm={takeBack}
        onCancel={() => setAsked(null)}
      />
    </>
  );
};

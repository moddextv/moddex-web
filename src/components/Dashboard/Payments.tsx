'use client';

import { FC, FormEvent, useState, useTransition } from 'react';
import clsx from 'clsx';

import { listPayments } from '@/actions/dashboard';
import { useT } from '@/i18n/context';
import { Empty, Person, Pill } from '@/components/Dashboard/kit';
import { SearchIcon } from '@/components/Icons';
import type {
  PaymentEntry,
  PaymentKind,
  PaymentMonth,
  PaymentPage
} from '@/utils/api/moddex/admin';

const KINDS: (PaymentKind | null)[] = [null, 'cart', 'renewal', 'donation'];

const lastTwelve = (months: PaymentMonth[]) => {
  const now = new Date();
  return Array.from({ length: 12 }, (_, index) => {
    const at = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1));
    const key = at.toISOString().slice(0, 7);
    const found = months.find((one) => one.month === key);
    return { key, at, cents: found?.cents ?? 0, payments: found?.payments ?? 0 };
  });
};

export const Payments: FC<{ initial: PaymentPage }> = ({ initial }) => {
  const t = useT();
  const [kind, setKind] = useState<PaymentKind | null>(null);
  const [items, setItems] = useState<PaymentEntry[]>(initial.items);
  const [before, setBefore] = useState(initial.before);
  const [months, setMonths] = useState<PaymentMonth[]>(initial.months ?? []);
  const [login, setLogin] = useState('');
  const [who, setWho] = useState('');
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  const load = (next: PaymentKind | null, person: string, cursor?: string) =>
    start(async () => {
      setFailed(false);
      const result = await listPayments(cursor, next ?? undefined, person || undefined);
      if (!result.ok) return setFailed(true);
      setItems(cursor ? [...items, ...result.data.items] : result.data.items);
      setBefore(result.data.before);
      if (result.data.months) setMonths(result.data.months);
    });

  const pick = (next: PaymentKind | null) => {
    setKind(next);
    load(next, who);
  };

  const filterBy = (person: string) => {
    setWho(person);
    setLogin(person);
    load(kind, person);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    filterBy(login.trim().replace(/^@/, '').toLowerCase());
  };

  const top = Math.max(1, ...months.map((month) => month.cents));

  const split = (payment: PaymentEntry) =>
    payment.kind === 'cart' &&
    [
      payment.supportCents && `${t('dash.ov.support')} ${t.money(payment.supportCents, 'USD')}`,
      payment.designCents && `${t('dash.ov.designs')} ${t.money(payment.designCents, 'USD')}`,
      payment.patronCents && `${t('dash.ov.patron')} ${t.money(payment.patronCents, 'USD')}`
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <>
      {months.some((month) => month.cents > 0) && (
        <div className="pb-5">
          <div className="dash-bars dash-bars-sm" role="img" aria-label={t('dash.pay.perMonth')}>
            {lastTwelve(months).map((month) => (
              <div
                key={month.key}
                className="dash-bar"
                title={`${t.monthYear(month.at.toISOString())}: ${t.money(month.cents, 'USD')} · ${t('dash.members.paymentsCount', { count: month.payments })}`}
              >
                {month.cents > 0 && (
                  <>
                    <span className="dash-bar-value text-micro text-primary-400 tabular">
                      {t.money(month.cents, 'USD')}
                    </span>
                    <span
                      className="dash-bar-stack"
                      style={{
                        height: `${(month.cents / top) * 100}%`,
                        background: 'rgb(var(--founder-rgb))'
                      }}
                    />
                  </>
                )}
              </div>
            ))}
          </div>
          <div className="flex gap-1.5 pt-2">
            {lastTwelve(months).map((month) => (
              <span
                key={month.key}
                className="flex-1 text-center text-micro text-primary-400 truncate"
              >
                {t.monthName(month.at.toISOString())}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pb-4">
        {KINDS.map((one) => (
          <button
            key={one ?? 'all'}
            type="button"
            className={clsx('option', kind === one && 'is-active')}
            onClick={() => pick(one)}
            disabled={pending}
          >
            {one ? t(`dash.pay.kind.${one}`) : t('dash.pay.all')}
          </button>
        ))}
        <form onSubmit={submit} className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
          <label className="search search-md w-full sm:w-56">
            <SearchIcon size={16} color="text-primary-400" />
            <input
              value={login}
              onChange={(event) => setLogin(event.target.value)}
              placeholder={t('dash.twitchLogin')}
              aria-label={t('dash.twitchLogin')}
              autoComplete="off"
            />
          </label>
          {who && (
            <button type="button" className="option is-active" onClick={() => filterBy('')}>
              {who} ×
            </button>
          )}
        </form>
      </div>

      {failed && <p className="text-ui text-vip pb-3">{t('dash.pay.unreadable')}</p>}

      {items.length === 0 ? (
        <Empty>{t('dash.pay.none')}</Empty>
      ) : (
        <ul className={clsx('dash-list', pending && 'opacity-60')}>
          {items.map((payment) => (
            <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex items-center gap-3 min-w-0">
                <Person person={payment.user} fallback={t('dash.pay.anonymous')} />
              </span>
              <span className="flex flex-wrap items-center gap-3 sm:gap-5">
                <span className="text-micro text-primary-400 hidden lg:inline">
                  {split(payment)}
                </span>
                <Pill tone={payment.kind === 'renewal' ? 'good' : 'quiet'}>
                  {t(`dash.pay.kind.${payment.kind}`)}
                </Pill>
                {payment.reversedAt && <Pill tone="bad">{t('dash.pay.reversed')}</Pill>}
                <span className="text-micro text-primary-400 tabular w-28 text-right whitespace-nowrap">
                  {t.date(payment.paidAt)}
                </span>
                <span
                  className={clsx(
                    'tabular text-ui w-20 text-right',
                    payment.reversedAt ? 'line-through text-primary-400' : 'font-bold'
                  )}
                >
                  {t.money(payment.totalCents, payment.currency.toUpperCase())}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {before && (
        <div className="flex justify-center pt-4">
          <button
            className="btn btn-soft"
            disabled={pending}
            onClick={() => load(kind, who, before)}
          >
            {t('dash.loadMore')}
          </button>
        </div>
      )}
    </>
  );
};

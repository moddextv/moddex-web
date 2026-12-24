'use client';

import { FC, useState, useTransition } from 'react';
import clsx from 'clsx';

import { listPayments } from '@/actions/dashboard';
import { useT } from '@/i18n/context';
import { Empty, Person, Pill } from '@/components/Dashboard/kit';
import type { PaymentEntry, PaymentKind, PaymentPage } from '@/utils/api/moddex/admin';

const KINDS: (PaymentKind | null)[] = [null, 'cart', 'renewal', 'donation'];

export const Payments: FC<{ initial: PaymentPage }> = ({ initial }) => {
  const t = useT();
  const [kind, setKind] = useState<PaymentKind | null>(null);
  const [items, setItems] = useState<PaymentEntry[]>(initial.items);
  const [before, setBefore] = useState(initial.before);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  const load = (next: PaymentKind | null, cursor?: string) =>
    start(async () => {
      setFailed(false);
      const result = await listPayments(cursor, next ?? undefined);
      if (!result.ok) return setFailed(true);
      setItems(cursor ? [...items, ...result.data.items] : result.data.items);
      setBefore(result.data.before);
    });

  const pick = (next: PaymentKind | null) => {
    setKind(next);
    load(next);
  };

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
      <div className="flex flex-wrap gap-2 pb-4">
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
          <button className="btn btn-soft" disabled={pending} onClick={() => load(kind, before)}>
            {t('dash.loadMore')}
          </button>
        </div>
      )}
    </>
  );
};

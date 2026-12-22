'use client';

import clsx from 'clsx';
import { FC } from 'react';
import { CheckIcon } from '@/components/Icons';
import { useT } from '@/i18n/context';

export interface Wearable {
  slug: string;
  name: string;
}

// the chat marks that ship, at the density closest to the drawn size
export const badgeSrc = (slug: string, animated: boolean, size: number) =>
  `/badges/${slug}${animated ? '-animated' : ''}/${size <= 18 ? 1 : size <= 36 ? 2 : 4}x.webp`;

export const BadgeTile: FC<{
  slug: string;
  name: string;
  size: number;
  animated?: boolean;
  locked?: boolean;
  className?: string;
  label?: boolean;
}> = ({ slug, name, size, animated = false, locked = false, className, label = true }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img
    src={badgeSrc(slug, animated, size)}
    alt={label ? name : ''}
    title={name}
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={clsx(
      'shrink-0 transition-[filter,opacity]',
      locked && 'blur-[3px] opacity-70',
      className
    )}
  />
);

interface Props {
  badges: Wearable[];
  worn: string | null;
  onChoose: (slug: string | null) => void;
  pending: boolean;
  patron: boolean;
  animate: boolean;
  onAnimate: (on: boolean) => void;
  animatePending: boolean;
  moves: (slug: string) => boolean;
  label: string;
}

export const ChatBadgePicker: FC<Props> = ({
  badges,
  worn,
  onChoose,
  pending,
  patron,
  animate,
  onAnimate,
  animatePending,
  moves,
  label
}) => {
  const t = useT();
  const moving = patron && animate;

  return (
    <>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {[null, ...badges].map((badge) => {
          const wearing = worn === (badge?.slug ?? null);
          return (
            <button
              key={badge?.slug ?? 'none'}
              type="button"
              role="radio"
              aria-checked={wearing}
              disabled={pending}
              onClick={() => onChoose(badge?.slug ?? null)}
              className={clsx(
                'flex items-center gap-2.5 rounded-lg border py-1.5 pl-1.5 pr-3 transition-colors',
                wearing
                  ? 'border-mod bg-mod/10'
                  : 'border-[var(--line)] hover:border-[var(--line-strong)]'
              )}
            >
              {badge ? (
                <BadgeTile
                  slug={badge.slug}
                  name={badge.name}
                  size={32}
                  animated={moving && moves(badge.slug)}
                />
              ) : (
                <span className="h-8 w-8 rounded-md border border-dashed border-[var(--line-strong)]" />
              )}
              <span className="text-left">
                <span className="block text-ui font-semibold leading-tight">
                  {badge?.name ?? t('support.mine.none')}
                </span>
                <span
                  className={clsx(
                    'flex items-center gap-1 text-micro',
                    wearing ? 'text-mod font-bold' : 'text-primary-400'
                  )}
                >
                  {wearing && <CheckIcon size={11} />}
                  {wearing
                    ? t('support.mine.inChat')
                    : !badge
                      ? t('support.mine.takeOff')
                      : t('support.mine.wear')}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {patron && (
        <label className="mt-4 flex w-fit cursor-pointer items-center gap-2.5 text-ui text-primary-200">
          <input
            type="checkbox"
            checked={animate}
            disabled={animatePending}
            onChange={(event) => onAnimate(event.target.checked)}
            className="h-4 w-4 accent-[var(--mod)]"
          />
          {t('chatBadge.animated')}
        </label>
      )}
    </>
  );
};

'use client';

import clsx from 'clsx';
import { FC } from 'react';
import { CheckIcon } from '@/components/Icons';
import { useT } from '@/i18n/context';

export interface Wearable {
  slug: string;
  name: string;
  design?: boolean;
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
  const earned = badges.filter((badge) => !badge.design);
  const designs = badges.filter((badge) => badge.design);
  const groups = [
    { key: 'earned', title: t('chatBadge.earned'), items: [null, ...earned] },
    { key: 'designs', title: t('chatBadge.designs'), items: designs }
  ].filter((group) => group.items.length > 0);
  const titled = designs.length > 0 && earned.length > 0;

  const tile = (badge: Wearable | null) => {
    const wearing = worn === (badge?.slug ?? null);
    const name = badge?.name ?? t('support.mine.none');
    return (
      <button
        key={badge?.slug ?? 'none'}
        type="button"
        role="radio"
        aria-checked={wearing}
        aria-label={name}
        title={name}
        disabled={pending}
        onClick={() => onChoose(badge?.slug ?? null)}
        className={clsx('badge-pick', wearing && 'is-worn')}
      >
        {badge ? (
          <BadgeTile
            slug={badge.slug}
            name={badge.name}
            size={36}
            animated={moving && moves(badge.slug)}
            label={false}
          />
        ) : (
          <span className="badge-pick-none" />
        )}
        <span className="badge-pick-name">{name}</span>
        {wearing && (
          <span className="badge-pick-check" aria-hidden="true">
            <CheckIcon size={10} />
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-5" role="radiogroup" aria-label={label}>
      {groups.map((group) => (
        <div key={group.key}>
          {titled && (
            <p className="text-meta text-primary-400 mb-2">
              {group.title}{' '}
              <span className="tabular opacity-60">{group.items.filter(Boolean).length}</span>
            </p>
          )}
          <div className="badge-picks">{group.items.map(tile)}</div>
        </div>
      ))}
      {patron && (
        <label className="flex w-fit cursor-pointer items-center gap-3 text-ui text-primary-200">
          <button
            type="button"
            role="switch"
            aria-checked={animate}
            data-on={animate}
            disabled={animatePending}
            onClick={() => onAnimate(!animate)}
            className="toggle cursor-pointer disabled:opacity-60"
          >
            <span />
          </button>
          {t('chatBadge.animated')}
        </label>
      )}
    </div>
  );
};

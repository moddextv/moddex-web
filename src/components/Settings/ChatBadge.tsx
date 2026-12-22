'use client';

import { useT } from '@/i18n/context';
import { FC, useRef, useState } from 'react';
import { Image } from '@/components/UI/Image';
import { UserChatBadges, chatBadgeSrc } from '@/misc/badges';
import { setChatBadgeAnimate, setSelectedUserChatBadge } from '@/actions/settings';
import { useAction } from '@/hooks/useAction';
import clsx from 'clsx';

interface ChatBadgeComponentProps {
  userChatBadges: UserChatBadges;
  login: string;
}

export const ChatBadge: FC<ChatBadgeComponentProps> = ({ userChatBadges, login }) => {
  const t = useT();
  const [selected, setSelected] = useState(userChatBadges.selected);

  const rollback = useRef(selected);

  const save = useAction(setSelectedUserChatBadge, {
    onFailure: () => setSelected(rollback.current)
  });

  const [animate, setAnimate] = useState(userChatBadges.animate);
  const motion = useAction(setChatBadgeAnimate, { onFailure: () => setAnimate((on) => !on) });

  const loading = save.pending || motion.pending;

  const moving = userChatBadges.patron && animate;
  const srcOf = (badge: (typeof userChatBadges.available)[number]) =>
    (moving && userChatBadges.twins[badge.slug]?.[2]) || chatBadgeSrc(badge);

  const toggle = (on: boolean) => {
    setAnimate(on);
    void motion.run(on);
  };

  const choose = (name: string) => {
    if (name === selected || loading) return;

    rollback.current = selected;
    setSelected(name);

    void save.run(name);
  };

  const preview = userChatBadges.available.find(
    (badge) => badge.slug === selected && chatBadgeSrc(badge)
  );

  return (
    <>
      <fieldset disabled={loading}>
        <legend className="sr-only">{t('chatBadge.title')}</legend>
        <div className="flex flex-wrap gap-3">
          {userChatBadges.available.map((badge) => {
            const active = badge.slug === selected;

            return (
              <label key={badge.slug} className={clsx('option', active && 'is-active')}>
                <input
                  type="radio"
                  name="chat-badge"
                  value={badge.slug}
                  checked={active}
                  onChange={() => choose(badge.slug)}
                  className="sr-only"
                />

                {chatBadgeSrc(badge) ? (
                  <Image
                    src={srcOf(badge)}
                    alt={t('badges.alt', { name: badge.name })}
                    width={20}
                    height={20}
                    radius="sm"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-5 h-5 rounded-sm border border-primary-600"
                  />
                )}

                <span className={active ? 'text-base font-bold' : 'text-base text-primary-300'}>
                  {badge.slug === 'none' ? t('chatBadge.noBadge') : badge.name}
                </span>

                {active && (
                  <span className="text-meta text-mod ml-1">{t('chatBadge.selected')}</span>
                )}
              </label>
            );
          })}
        </div>

        {userChatBadges.patron && (
          <label className="mt-5 flex w-fit cursor-pointer items-center gap-2.5 text-base text-primary-200">
            <input
              type="checkbox"
              checked={animate}
              onChange={(event) => toggle(event.target.checked)}
              className="h-4 w-4 accent-[var(--mod)]"
            />
            {t('chatBadge.animated')}
          </label>
        )}
      </fieldset>

      <div className="mt-7 pt-6 border-t border-primary-700/70">
        <p className="text-meta text-primary-400 mb-3">{t('chatBadge.where')}</p>
        <p className="flex items-center gap-2.5 rounded-md bg-primary-900 px-4 py-3">
          {preview && (
            <Image
              key={srcOf(preview)}
              src={srcOf(preview)}
              alt={t('badges.alt', { name: preview.name })}
              width={18}
              height={18}
              radius="sm"
            />
          )}
          <span className="text-base text-primary-300 min-w-0 break-words">
            <span className="font-bold text-primary-100">{login}</span>:{' '}
            {t('chatBadge.sampleMessage')}
          </span>
        </p>
      </div>
    </>
  );
};

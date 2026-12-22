'use client';

import { useT } from '@/i18n/context';
import { FC, useRef, useState } from 'react';
import { BadgeTile, ChatBadgePicker, Wearable } from '@/components/ChatBadgePicker';
import { setChatBadgeAnimate, setSelectedUserChatBadge } from '@/actions/settings';
import { useAction } from '@/hooks/useAction';

interface Props {
  badges: Wearable[];
  selected: string | null;
  animate: boolean;
  patron: boolean;
  twins: string[];
  login: string;
}

export const ChatBadge: FC<Props> = ({ badges, selected, animate, patron, twins, login }) => {
  const t = useT();
  const [worn, setWorn] = useState(selected);
  const rollback = useRef(worn);
  const wear = useAction(setSelectedUserChatBadge, { onFailure: () => setWorn(rollback.current) });

  const [moving, setMoving] = useState(animate);
  const motion = useAction(setChatBadgeAnimate, { onFailure: () => setMoving((on) => !on) });

  const moves = (slug: string) => twins.includes(slug);
  const shown = badges.find((badge) => badge.slug === worn);

  const choose = (slug: string | null) => {
    if (slug === worn || wear.pending) return;
    rollback.current = worn;
    setWorn(slug);
    void wear.run(slug ?? 'none');
  };

  const toggle = (on: boolean) => {
    setMoving(on);
    void motion.run(on);
  };

  return (
    <>
      <ChatBadgePicker
        badges={badges}
        worn={worn}
        onChoose={choose}
        pending={wear.pending}
        patron={patron}
        animate={moving}
        onAnimate={toggle}
        animatePending={motion.pending}
        moves={moves}
        label={t('settings.badge.title')}
      />

      <div className="mt-7 pt-6 border-t border-primary-700/70">
        <p className="text-meta text-primary-400 mb-3">{t('chatBadge.where')}</p>
        <p className="flex items-center gap-2.5 rounded-md bg-primary-900 px-4 py-3">
          {shown && (
            <BadgeTile
              key={`${shown.slug}-${patron && moving}`}
              slug={shown.slug}
              name={shown.name}
              size={18}
              animated={patron && moving && moves(shown.slug)}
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

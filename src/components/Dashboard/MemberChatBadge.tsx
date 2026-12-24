'use client';

import { FC, useRef, useState } from 'react';

import { ChatBadgePicker, Wearable } from '@/components/ChatBadgePicker';
import { setMemberChatBadge, setMemberChatBadgeAnimate } from '@/actions/dashboard';
import { useAction } from '@/hooks/useAction';
import { useT } from '@/i18n/context';

export const MemberChatBadge: FC<{
  userId: string;
  badges: Wearable[];
  selected: string | null;
  animate: boolean;
  patron: boolean;
  twins: string[];
}> = ({ userId, badges, selected, animate, patron, twins }) => {
  const t = useT();
  const [worn, setWorn] = useState(selected);
  const rollback = useRef(worn);
  const wear = useAction(setMemberChatBadge, { onFailure: () => setWorn(rollback.current) });

  const [moving, setMoving] = useState(animate);
  const motion = useAction(setMemberChatBadgeAnimate, {
    onFailure: () => setMoving((on) => !on)
  });

  const choose = (slug: string | null) => {
    if (slug === worn || wear.pending) return;
    rollback.current = worn;
    setWorn(slug);
    void wear.run(userId, slug ?? 'none');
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
        onAnimate={(on) => {
          setMoving(on);
          void motion.run(userId, on);
        }}
        animatePending={motion.pending}
        moves={(slug) => twins.includes(slug)}
        label={t('dash.members.chatBadge')}
      />
      {wear.error && <p className="text-ui text-vip pt-3">{t('dash.members.chatBadgeFailed')}</p>}
    </>
  );
};

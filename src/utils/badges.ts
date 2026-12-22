import 'server-only';

import { ChatBadge } from '@/misc/badges';
import { getUserChatBadges } from '@/utils/api/moddex/me';

type Loaded = {
  available: ChatBadge[];
  selected: string | null;
  animate: boolean;
  patron: boolean;
};

const perRequest = new Map<string, Promise<Loaded>>();

const load = (userId: string) => {
  let pending = perRequest.get(userId);

  if (!pending) {
    pending = getUserChatBadges<ChatBadge[]>(userId)
      .then(({ available, selected, animate, patronUntil, patronVia }) => ({
        available,
        selected,
        animate: animate ?? true,
        patron:
          patronVia === 'admin' || Boolean(patronUntil && Date.parse(patronUntil) > Date.now())
      }))
      .finally(() => {
        perRequest.delete(userId);
      });

    perRequest.set(userId, pending);
  }

  return pending;
};

export const getAvailableUserChatBadges = async (userId: string = ''): Promise<ChatBadge[]> => {
  if (!userId) return [];

  return (await load(userId)).available;
};

export const getSelectedUserChatBadge = async (userId: string = ''): Promise<string> => {
  if (!userId) return '';

  return (await load(userId)).selected ?? '';
};

// only a patron is shown the animated twin, so only a patron is offered the choice
export const getChatBadgeMotion = async (userId: string = '') => {
  if (!userId) return { animate: true, patron: false };

  const { animate, patron } = await load(userId);

  return { animate, patron };
};

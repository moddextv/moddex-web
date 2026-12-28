import 'server-only';

import { logger } from '@/misc/Logger';
import { addModeratedPart, finishModeratedShare, startModeratedShare } from '@/utils/api/moddex/me';
import { fetchModeratedChannels } from '@/utils/api/twitchConnect';

const PART = 2000;
const walking = new Set<string>();

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const persist = async <T>(what: () => Promise<T>): Promise<T> => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await what();
    } catch (error) {
      if (attempt >= 6) throw error;
      await pause(1000 * 2 ** attempt);
    }
  }
};

const walk = async (accessToken: string, userId: string) => {
  const buffer: { id: string; login: string }[] = [];
  const flush = async () => {
    const part = buffer.splice(0, PART);
    if (part.length) await persist(() => addModeratedPart(userId, part));
  };

  try {
    await persist(() => startModeratedShare(userId));

    const { complete } = await fetchModeratedChannels(accessToken, userId, async (page) => {
      buffer.push(...page);
      while (buffer.length >= PART) await flush();
    });

    while (buffer.length) await flush();
    await persist(() => finishModeratedShare(userId, complete));
  } catch (error) {
    logger.warn(`moderated share for ${userId} stopped early`, error);
    await finishModeratedShare(userId, false).catch(() => undefined);
  }
};

// runs beside the request; the page polls the api for how far it got
export const shareModeratedInBackground = (accessToken: string, userId: string): void => {
  if (walking.has(userId)) return;

  walking.add(userId);
  void walk(accessToken, userId).finally(() => walking.delete(userId));
};

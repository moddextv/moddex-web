'use server';

import { auth } from '@/auth';
import { getUserProfile } from '@/utils/api/moddex/public';

export async function ownBadgeSlugs(): Promise<string[]> {
  const userId = (await auth())?.user?.id;
  if (!userId) return [];

  try {
    const user = await getUserProfile({ id: userId }, userId);
    return user.badges.map((badge) => badge.slug);
  } catch {
    return [];
  }
}

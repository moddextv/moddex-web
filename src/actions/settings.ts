'use server';

import { revalidatePath } from 'next/cache';
import {
  type ActivityPage,
  clearChannelConnection,
  clearUserSocial,
  getModeratedShare,
  createMyKey,
  getActivity,
  getMyKeys,
  hideChannelFor,
  type MyKeys,
  revokeMyKey,
  rotateMyKey,
  setUserChatBadge,
  setUserChatBadgeAnimate,
  setUserIgnored,
  unhideChannelFor
} from '@/utils/api/moddex/me';
import type { MintedKey } from '@/utils/api/moddex/admin';
import { requireUserId } from '@/utils/authz';
import { attempt } from '@/actions/attempt';
import type { ActionResult } from '@/actions/result';
import { NETWORKS, type Network } from '@/misc/networks';

// every export takes its user from requireUserId, never an argument

export async function moreActivity(cursor: string): Promise<ActionResult<ActivityPage>> {
  return attempt('moreActivity', async () => {
    if (typeof cursor !== 'string' || !/^\d{1,12}$/.test(cursor)) {
      throw new RangeError('the cursor must be an activity id');
    }

    return getActivity(await requireUserId(), cursor);
  });
}

export async function setIgnoredUser(ignoreUser: boolean): Promise<ActionResult> {
  return attempt('setIgnoredUser', async () => {
    const userId = await requireUserId();

    await setUserIgnored(userId, ignoreUser);
  });
}

export async function setSelectedUserChatBadge(newSelectedBadge: string): Promise<ActionResult> {
  return attempt('setSelectedUserChatBadge', async () => {
    const userId = await requireUserId();

    await setUserChatBadge(userId, newSelectedBadge);
  });
}

export async function setChatBadgeAnimate(animate: boolean): Promise<ActionResult> {
  return attempt('setChatBadgeAnimate', async () => {
    if (typeof animate !== 'boolean') throw new TypeError('animate must be a boolean');

    const userId = await requireUserId();

    await setUserChatBadgeAnimate(userId, animate);
  });
}

// one action for all networks, the list checked at runtime
export async function disconnect(network: Network): Promise<ActionResult> {
  return attempt('disconnect', async () => {
    if (!NETWORKS.includes(network)) {
      throw new RangeError(`unknown network: ${network}`);
    }

    const userId = await requireUserId();

    await clearUserSocial(userId, network);

    revalidatePath('/settings');
  });
}

const isTwitchId = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9]{1,20}$/.test(value);

// a channel hidden from the signed-in person's own profile; the channel's list is untouched
export async function hideChannel(channelId: string): Promise<ActionResult> {
  return attempt('hideChannel', async () => {
    if (!isTwitchId(channelId)) throw new RangeError('the channel id must be a twitch id');

    const userId = await requireUserId();

    await hideChannelFor(userId, channelId);

    revalidatePath('/settings');
  });
}

export async function unhideChannel(channelId: string): Promise<ActionResult> {
  return attempt('unhideChannel', async () => {
    if (!isTwitchId(channelId)) throw new RangeError('the channel id must be a twitch id');

    const userId = await requireUserId();

    await unhideChannelFor(userId, channelId);

    revalidatePath('/settings');
  });
}

// not disconnect('channel') — a grant with revoked_at and subscriptions behind it
export async function disconnectChannel(): Promise<ActionResult> {
  return attempt('disconnectChannel', async () => {
    const userId = await requireUserId();

    await clearChannelConnection(userId);

    revalidatePath('/settings');
  });
}

const keyId = (value: unknown): number => {
  if (!Number.isInteger(value) || Number(value) < 1) throw new RangeError('not a key id');

  return Number(value);
};

export async function listMyKeys(): Promise<ActionResult<MyKeys>> {
  return attempt('listMyKeys', async () => getMyKeys(await requireUserId()));
}

export async function mintMyKey(label: string): Promise<ActionResult<MintedKey>> {
  return attempt('mintMyKey', async () => createMyKey(await requireUserId(), String(label)));
}

export async function swapMyKey(id: number): Promise<ActionResult<MintedKey>> {
  return attempt('swapMyKey', async () => rotateMyKey(await requireUserId(), keyId(id)));
}

export async function killMyKey(id: number): Promise<ActionResult<{ revoked: boolean }>> {
  return attempt('killMyKey', async () => revokeMyKey(await requireUserId(), keyId(id)));
}

export async function moderatedShareState(): Promise<
  ActionResult<{ running: boolean; progress: number }>
> {
  return attempt('moderatedShareState', async () => {
    const share = await getModeratedShare(await requireUserId());
    return { running: Boolean(share.running), progress: Number(share.progress ?? 0) };
  });
}

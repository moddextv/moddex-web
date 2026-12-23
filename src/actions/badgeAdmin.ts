'use server';

import { attempt } from '@/actions/attempt';
import type { ActionResult } from '@/actions/result';
import {
  createAdminBadge,
  deleteAdminBadge,
  getAdminBadges,
  updateAdminBadge,
  uploadAdminBadgeFile,
  type AdminBadge,
  type BadgeChange
} from '@/utils/api/moddex/admin';
import { requirePermission } from '@/utils/authz';
import { permissions } from '@/utils/permissions';

const admin = () => requirePermission(permissions.admin);

const TYPES: Record<string, string> = {
  'icon.svg': 'image/svg+xml',
  'icon.png': 'image/png',
  '1x.webp': 'image/webp',
  '2x.webp': 'image/webp',
  '4x.webp': 'image/webp'
};

export async function listAdminBadges(): Promise<ActionResult<{ items: AdminBadge[] }>> {
  return attempt('listAdminBadges', async () => getAdminBadges((await admin()).userId));
}

export async function makeBadge(badge: {
  slug: string;
  name: string;
  priceCents: number | null;
  animated: boolean;
}): Promise<ActionResult<AdminBadge>> {
  return attempt('makeBadge', async () => createAdminBadge((await admin()).userId, badge));
}

export async function changeBadge(
  slug: string,
  change: BadgeChange
): Promise<ActionResult<AdminBadge>> {
  return attempt('changeBadge', async () => updateAdminBadge((await admin()).userId, slug, change));
}

export async function removeBadge(slug: string): Promise<ActionResult<{ deleted: boolean }>> {
  return attempt('removeBadge', async () => deleteAdminBadge((await admin()).userId, slug));
}

export async function uploadBadgeFile(
  form: FormData
): Promise<ActionResult<{ uploaded: string; bytes: number }>> {
  return attempt('uploadBadgeFile', async () => {
    const { userId } = await admin();
    const slug = String(form.get('slug') ?? '');
    const name = String(form.get('name') ?? '');
    const file = form.get('file');
    const type = TYPES[name];
    if (!type || !(file instanceof Blob)) throw new Error('not a badge file');

    return uploadAdminBadgeFile(userId, slug, name, type, new Uint8Array(await file.arrayBuffer()));
  });
}

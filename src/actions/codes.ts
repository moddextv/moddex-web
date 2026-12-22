'use server';

import { attempt } from '@/actions/attempt';
import type { ActionResult } from '@/actions/result';
import {
  createCodeBatch,
  createPatronGrant,
  disableCodeBatch,
  getCodeBatches,
  getPatronGrants,
  revokePatronGrant,
  type CodeBatch,
  type NewCodeBatch,
  type PatronGrant,
  getRedemptions,
  revokeRedemption,
  type Redemption
} from '@/utils/api/moddex/admin';
import { requirePermission } from '@/utils/authz';
import { permissions } from '@/utils/permissions';
import { getUser } from '@/utils/user';

const admin = () => requirePermission(permissions.admin);

export async function listCodeBatches(): Promise<ActionResult<{ items: CodeBatch[] }>> {
  return attempt('listCodeBatches', async () => {
    const { userId } = await admin();

    return getCodeBatches(userId);
  });
}

export async function makeCodeBatch(
  batch: NewCodeBatch
): Promise<ActionResult<{ id: number; codes: string[] }>> {
  return attempt('makeCodeBatch', async () => {
    const { userId } = await admin();

    return createCodeBatch(userId, batch);
  });
}

export async function stopCodeBatch(id: number): Promise<ActionResult<{ disabled: boolean }>> {
  return attempt('stopCodeBatch', async () => {
    const { userId } = await admin();

    return disableCodeBatch(userId, id);
  });
}

export async function listPatronGrants(): Promise<ActionResult<{ items: PatronGrant[] }>> {
  return attempt('listPatronGrants', async () => {
    const { userId } = await admin();

    return getPatronGrants(userId);
  });
}

export async function grantPatronTime(
  login: string,
  days: number,
  reason: string
): Promise<ActionResult<{ until: string } | { unknown: true }>> {
  return attempt('grantPatronTime', async () => {
    const { userId } = await admin();
    const clean = typeof login === 'string' ? login.trim().replace(/^@/, '').toLowerCase() : '';
    const { user } = clean ? await getUser(clean) : { user: null };

    if (!user) return { unknown: true as const };

    return createPatronGrant(userId, user.id, days, reason);
  });
}

export async function takeBackPatronGrant(id: number): Promise<ActionResult<{ revoked: boolean }>> {
  return attempt('takeBackPatronGrant', async () => {
    const { userId } = await admin();

    return revokePatronGrant(userId, id);
  });
}

export async function listRedemptions(
  batchId: number
): Promise<ActionResult<{ items: Redemption[] }>> {
  return attempt('listRedemptions', async () => {
    const { userId } = await admin();

    return getRedemptions(userId, batchId);
  });
}

export async function takeBackRedemption(
  batchId: number,
  who: string
): Promise<ActionResult<{ revoked: boolean }>> {
  return attempt('takeBackRedemption', async () => {
    const { userId } = await admin();

    return revokeRedemption(userId, batchId, who);
  });
}

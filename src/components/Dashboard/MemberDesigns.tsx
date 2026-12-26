'use client';

import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { FC, useState } from 'react';

import { BadgeTile } from '@/components/ChatBadgePicker';
import { CheckIcon } from '@/components/Icons';
import { ConfirmDialog } from '@/components/UI/ConfirmDialog';
import { setMemberDesign } from '@/actions/dashboard';
import { useT } from '@/i18n/context';

export interface DesignChoice {
  slug: string;
  name: string;
}

export const MemberDesigns: FC<{
  userId: string;
  login: string;
  designs: DesignChoice[];
  owned: { slug: string; paid: boolean }[];
}> = ({ userId, login, designs, owned: first }) => {
  const t = useT();
  const router = useRouter();
  const [saved, setSaved] = useState(first);
  const [draft, setDraft] = useState(() => new Set(first.map((one) => one.slug)));
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const nameOf = (slug: string) => designs.find((one) => one.slug === slug)?.name ?? slug;
  const has = (slug: string) => saved.some((one) => one.slug === slug);
  const adds = designs
    .filter((one) => draft.has(one.slug) && !has(one.slug))
    .map((one) => one.slug);
  const drops = saved.filter((one) => !draft.has(one.slug));
  const dirty = adds.length + drops.length > 0;

  const flip = (slug: string) => {
    const next = new Set(draft);
    if (next.has(slug)) next.delete(slug);
    else next.add(slug);
    setDraft(next);
  };

  const reset = () => setDraft(new Set(saved.map((one) => one.slug)));

  const save = async () => {
    setPending(true);
    setFailed(false);

    let now = saved;
    for (const [slug, on] of [
      ...adds.map((slug) => [slug, true] as const),
      ...drops.map((one) => [one.slug, false] as const)
    ]) {
      const result = await setMemberDesign(userId, slug, on);
      if (!result.ok) {
        setFailed(true);
        break;
      }
      now = on ? [...now, { slug, paid: false }] : now.filter((one) => one.slug !== slug);
    }

    setSaved(now);
    setDraft(new Set(now.map((one) => one.slug)));
    setPending(false);
    setAsking(false);
    router.refresh();
  };

  const paidDrops = drops.filter((one) => one.paid).map((one) => nameOf(one.slug));
  const body = [
    adds.length && t('dash.members.designsAdd', { designs: adds.map(nameOf).join(', ') }),
    drops.length &&
      t('dash.members.designsDrop', { designs: drops.map((one) => nameOf(one.slug)).join(', ') }),
    paidDrops.length && t('dash.members.designsDropPaid', { designs: paidDrops.join(', ') })
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex flex-col gap-4">
      <div className="badge-picks is-six">
        {designs.map((design) => {
          const on = draft.has(design.slug);
          const paid = saved.find((one) => one.slug === design.slug)?.paid;
          const name = paid ? `${design.name} · ${t('dash.members.designBought')}` : design.name;

          return (
            <button
              key={design.slug}
              type="button"
              aria-pressed={on}
              aria-label={name}
              title={name}
              disabled={pending}
              onClick={() => flip(design.slug)}
              className={clsx('badge-pick', on && 'is-worn')}
            >
              <BadgeTile slug={design.slug} name={design.name} size={36} label={false} />
              <span className="badge-pick-name">{design.name}</span>
              {on && (
                <span className="badge-pick-check" aria-hidden="true">
                  <CheckIcon size={10} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {(dirty || failed) && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {failed && <p className="text-ui text-vip mr-auto">{t('dash.members.designFailed')}</p>}
          {dirty && (
            <>
              <button className="btn btn-ghost" disabled={pending} onClick={reset}>
                {t('common.cancel')}
              </button>
              <button className="btn" disabled={pending} onClick={() => setAsking(true)}>
                {t('dash.members.designsSave')}
              </button>
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={asking}
        pending={pending}
        title={t('dash.members.designsConfirm', { login })}
        body={body}
        confirm={t('dash.members.designsSave')}
        cancel={t('common.cancel')}
        onConfirm={() => void save()}
        onCancel={() => setAsking(false)}
      />
    </div>
  );
};

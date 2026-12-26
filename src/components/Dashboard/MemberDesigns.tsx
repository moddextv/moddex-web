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
  const [owned, setOwned] = useState(first);
  const [busy, setBusy] = useState('');
  const [asked, setAsked] = useState<DesignChoice | null>(null);
  const [failed, setFailed] = useState(false);

  const ownOf = (slug: string) => owned.find((one) => one.slug === slug);
  const groups = [
    {
      key: 'owned',
      title: t('dash.members.designsOwned'),
      items: designs.filter((one) => ownOf(one.slug))
    },
    {
      key: 'open',
      title: t('dash.members.designAssign'),
      items: designs.filter((one) => !ownOf(one.slug))
    }
  ];

  const change = async (slug: string, on: boolean) => {
    setBusy(slug);
    setFailed(false);

    const result = await setMemberDesign(userId, slug, on);

    if (result.ok) {
      setOwned(on ? [...owned, { slug, paid: false }] : owned.filter((one) => one.slug !== slug));
      router.refresh();
    } else setFailed(true);

    setBusy('');
    setAsked(null);
  };

  const tile = (design: DesignChoice) => {
    const own = ownOf(design.slug);
    const name = own?.paid ? `${design.name} · ${t('dash.members.designBought')}` : design.name;

    return (
      <button
        key={design.slug}
        type="button"
        aria-pressed={Boolean(own)}
        aria-label={name}
        title={name}
        disabled={busy !== ''}
        onClick={() => (own ? setAsked(design) : void change(design.slug, true))}
        className={clsx('badge-pick', own && 'is-worn', busy === design.slug && 'opacity-50')}
      >
        <BadgeTile slug={design.slug} name={design.name} size={36} label={false} />
        <span className="badge-pick-name">{design.name}</span>
        {own && (
          <span className="badge-pick-check" aria-hidden="true">
            <CheckIcon size={10} />
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) =>
        group.items.length ? (
          <div key={group.key}>
            <p className="text-meta text-primary-400 mb-2">
              {group.title} <span className="tabular opacity-60">{group.items.length}</span>
            </p>
            <div className="badge-picks">{group.items.map(tile)}</div>
          </div>
        ) : null
      )}

      {failed && <p className="text-ui text-vip">{t('dash.members.designFailed')}</p>}

      <ConfirmDialog
        open={asked !== null}
        pending={busy !== ''}
        title={t('dash.members.designRemoveTitle', { design: asked?.name ?? '' })}
        body={t(
          asked && ownOf(asked.slug)?.paid
            ? 'dash.members.designRemovePaid'
            : 'dash.members.designRemoveBody',
          { login }
        )}
        confirm={t('dash.members.designRemove')}
        cancel={t('common.cancel')}
        onConfirm={() => asked && void change(asked.slug, false)}
        onCancel={() => setAsked(null)}
      />
    </div>
  );
};

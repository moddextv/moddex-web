'use client';

import { useRouter } from 'next/navigation';
import { FC, FormEvent, useState } from 'react';

import { Empty } from '@/components/Dashboard/kit';
import { Image } from '@/components/UI/Image';
import { setMemberDesign } from '@/actions/dashboard';
import { useT } from '@/i18n/context';

export interface DesignChoice {
  slug: string;
  name: string;
}

export const MemberDesigns: FC<{
  userId: string;
  designs: DesignChoice[];
  owned: { slug: string; paid: boolean }[];
}> = ({ userId, designs, owned: first }) => {
  const t = useT();
  const router = useRouter();
  const [owned, setOwned] = useState(first);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState('');
  const [failed, setFailed] = useState(false);

  const nameOf = (slug: string) => designs.find((one) => one.slug === slug)?.name ?? slug;
  const open = designs.filter((one) => !owned.some((own) => own.slug === one.slug));

  const change = async (slug: string, on: boolean) => {
    setBusy(slug);
    setFailed(false);

    const result = await setMemberDesign(userId, slug, on);

    if (result.ok) {
      setOwned(on ? [{ slug, paid: false }, ...owned] : owned.filter((one) => one.slug !== slug));
      if (on) setPick('');
      router.refresh();
    } else setFailed(true);

    setBusy('');
  };

  const assign = (event: FormEvent) => {
    event.preventDefault();
    if (pick) void change(pick, true);
  };

  return (
    <>
      {owned.length ? (
        <ul className="dash-list">
          {owned.map((own) => (
            <li key={own.slug} className="flex items-center gap-3">
              <Image
                src={`/badges/${own.slug}/icon.svg`}
                alt={t('badges.alt', { name: nameOf(own.slug) })}
                width={24}
                height={24}
                radius="sm"
              />
              <span className="flex flex-col min-w-0 flex-1">
                <span className="text-ui font-bold truncate">{nameOf(own.slug)}</span>
                <span className="text-micro text-primary-400">
                  {own.paid ? t('dash.members.designBought') : t('dash.members.designAssigned')}
                </span>
              </span>
              <button
                className="btn btn-ghost shrink-0"
                disabled={busy === own.slug}
                onClick={() => void change(own.slug, false)}
              >
                {t('dash.members.designRemove')}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{t('dash.members.designsNone')}</Empty>
      )}

      <form onSubmit={assign} className="flex flex-wrap items-center gap-2 pt-4">
        <span className="search search-md flex-1 min-w-48">
          <select
            value={pick}
            aria-label={t('dash.members.designPick')}
            onChange={(event) => setPick(event.target.value)}
            className="w-full bg-transparent"
          >
            <option value="">{t('dash.members.designPick')}</option>
            {open.map((one) => (
              <option key={one.slug} value={one.slug}>
                {one.name}
              </option>
            ))}
          </select>
        </span>
        <button className="btn" disabled={!pick || busy !== ''}>
          {t('dash.members.designAssign')}
        </button>
      </form>

      {failed && <p className="text-ui text-vip pt-3">{t('dash.members.designFailed')}</p>}
    </>
  );
};

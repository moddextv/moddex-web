'use client';

import { useRouter } from 'next/navigation';
import { FC, useState } from 'react';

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
  const [busy, setBusy] = useState('');
  const [failed, setFailed] = useState(false);

  const toggle = async (slug: string, on: boolean) => {
    setBusy(slug);
    setFailed(false);

    const result = await setMemberDesign(userId, slug, on);

    if (result.ok) {
      setOwned(on ? [...owned, { slug, paid: false }] : owned.filter((one) => one.slug !== slug));
      router.refresh();
    } else setFailed(true);

    setBusy('');
  };

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        {designs.map((design) => {
          const own = owned.find((one) => one.slug === design.slug);

          return (
            <label key={design.slug} className="badge-row">
              <Image
                src={`/badges/${design.slug}/icon.svg`}
                alt={t('badges.alt', { name: design.name })}
                width={20}
                height={20}
                radius="sm"
              />
              <span className="min-w-0 flex-1">
                <span
                  className={own ? 'text-ui font-bold block truncate' : 'text-ui block truncate'}
                >
                  {design.name}
                </span>
                {own?.paid ? (
                  <span className="text-micro text-primary-400 block truncate">
                    {t('dash.members.designBought')}
                  </span>
                ) : null}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(own)}
                aria-label={design.name}
                data-on={Boolean(own)}
                disabled={busy === design.slug}
                onClick={() => void toggle(design.slug, !own)}
                className="toggle cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span />
              </button>
            </label>
          );
        })}
      </div>
      {failed && <p className="text-ui text-vip pt-3">{t('dash.members.designFailed')}</p>}
    </>
  );
};

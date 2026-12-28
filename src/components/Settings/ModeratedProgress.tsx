'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/i18n/context';
import { moderatedShareState } from '@/actions/settings';

export const ModeratedProgress = ({ initial }: { initial: number }) => {
  const t = useT();
  const router = useRouter();
  const [count, setCount] = useState(initial);

  useEffect(() => {
    const timer = setInterval(async () => {
      const state = await moderatedShareState();
      if (!state.ok) return;
      setCount(state.data.progress);
      if (!state.data.running) {
        clearInterval(timer);
        router.refresh();
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [router]);

  return (
    <p className="text-ui text-primary-300 flex items-center gap-2" role="status">
      <span
        aria-hidden="true"
        className="inline-block size-3.5 rounded-full border-2 border-primary-500 border-t-transparent animate-spin"
      />
      {t('settings.moderated.reading', { n: t.number(count) })}
    </p>
  );
};

'use client';

import { FC, useEffect, useRef, useState } from 'react';

import { LiveFeed } from '@/components/Live/LiveFeed';
import { config } from '@/config';
import { useT } from '@/i18n/context';
import { LiveFilter, LivePage, liveQuery } from '@/utils/api/moddex/live';

// read in the browser, never in the server html, like the past roles
export const RecentChanges: FC<{ channelId?: string; userId?: string }> = ({
  channelId,
  userId
}) => {
  const t = useT();
  const anchor = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<LivePage | null>(null);
  const filter: LiveFilter = { channelId, userId, bots: 'include', limit: 10 };
  const query = liveQuery(filter);

  useEffect(() => {
    const node = anchor.current;
    if (!node) return;

    let cancelled = false;
    const load = () =>
      fetch(`${config.brand.apiUrl}/v1/live${query}`)
        .then((response) => (response.ok ? response.json() : null))
        .then((body: LivePage | null) => {
          if (!cancelled && body) setPage(body);
        })
        .catch(() => undefined);

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        void load();
      },
      { rootMargin: '200px' }
    );
    observer.observe(node);

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [query]);

  return (
    <div ref={anchor}>
      {page && page.items.length > 0 && (
        <section className="pb-6" aria-labelledby="recent-changes">
          <div className="flex items-center gap-3 mb-4">
            <span className="key-pulse" aria-hidden="true" />
            <h2 id="recent-changes" className="text-h2">
              {t('live.recentTitle')}
            </h2>
          </div>
          <LiveFeed
            initial={page}
            filter={filter}
            apiUrl={config.brand.apiUrl}
            compact
            fold={3}
            showFollowers={!channelId}
          />
        </section>
      )}
    </div>
  );
};

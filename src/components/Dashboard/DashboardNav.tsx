'use client';

import { useI18n } from '@/i18n/context';
import { FC, FormEvent, ReactNode, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import clsx from 'clsx';

const Glyph: FC<{ children: ReactNode }> = ({ children }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="dash-nav-icon"
  >
    {children}
  </svg>
);

const ICONS: Record<string, ReactNode> = {
  overview: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </>
  ),
  members: (
    <>
      <circle cx="9" cy="8" r="4" />
      <path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7" />
      <path d="M16 4.1a4 4 0 0 1 0 7.8M22 21c0-3-1.8-5.6-4.5-6.6" />
    </>
  ),
  badges: (
    <>
      <path d="M12 2l8 3.5v6c0 5-3.5 8.6-8 10.5-4.5-1.9-8-5.5-8-10.5v-6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </>
  ),
  api: <path d="M3 12h4l3-8 4 16 3-8h4" />,
  payments: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20M6 15h4" />
    </>
  ),
  patrons: <path d="M12 21s-8-4.9-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.1-8 11-8 11z" />,
  codes: (
    <>
      <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
      <path d="M14 6v12" strokeDasharray="2 2.5" />
    </>
  ),
  channels: (
    <>
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M8 3l4 4 4-4" />
    </>
  ),
  artists: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.9 0-1.3-1-1.6-1-2.7 0-.9.7-1.4 1.7-1.4H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z" />
      <path d="M7.5 12h.01M9.5 8h.01M14.5 8h.01" />
    </>
  ),
  jobs: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  keys: (
    <>
      <circle cx="8" cy="15" r="5" />
      <path d="M11.5 11.5L21 2M17 6l3 3M14.5 8.5l2.5 2.5" />
    </>
  ),
  audit: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h5" />
    </>
  )
};

const GROUPS = [
  ['overview'],
  ['members', 'badges', 'api'],
  ['payments', 'patrons', 'codes'],
  ['channels', 'artists', 'jobs', 'keys', 'audit']
];

const hrefOf = (id: string) => (id === 'overview' ? '/dashboard' : `/dashboard/${id}`);

export const DashboardNav: FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
  const pathname = usePathname();
  const { t, path } = useI18n();
  const groups = isAdmin ? GROUPS : GROUPS.slice(0, 1);
  const router = useRouter();
  const box = useRef<HTMLInputElement>(null);
  const links = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const row = links.current;
    const active = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !active || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);

  // slash jumps to the member lookup from anywhere in the dashboard
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== '/' || target.closest('input, textarea, select, [contenteditable]')) return;
      event.preventDefault();
      box.current?.focus();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const jump = (event: FormEvent) => {
    event.preventDefault();
    const login = box.current?.value.trim().replace(/^@/, '').toLowerCase();
    if (!login) return;
    box.current!.value = '';
    box.current!.blur();
    router.push(path(`/dashboard/members/${encodeURIComponent(login)}`));
  };

  return (
    <nav aria-label={t('dash.sections')} className="dash-nav enter">
      {isAdmin && (
        <form onSubmit={jump} className="dash-jump">
          <input
            ref={box}
            placeholder={t('dash.twitchLogin')}
            aria-label={t('dash.twitchLogin')}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd aria-hidden="true">/</kbd>
        </form>
      )}
      <div ref={links} className="dash-nav-links">
        {groups.map((group) => (
          <div key={group[0]} className="dash-nav-group">
            {group.map((id) => {
              const href = path(hrefOf(id));
              const active =
                id === 'overview'
                  ? pathname === href
                  : pathname === href || pathname.startsWith(`${href}/`);

              return (
                <Link
                  key={id}
                  href={href}
                  prefetch={false}
                  aria-current={active ? 'page' : undefined}
                  className={clsx('dash-nav-link', active && 'is-active')}
                >
                  <Glyph>{ICONS[id]}</Glyph>
                  {t(`dash.nav.${id}`)}
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </nav>
  );
};

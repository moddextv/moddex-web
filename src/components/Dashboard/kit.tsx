import { FC, ReactNode } from 'react';
import clsx from 'clsx';

import { Avatar } from '@/components/UI/Avatar';
import { windowed } from '@/components/Browse/BrowsePager';
import { LocaleLink } from '@/components/UI/LocaleLink';
import type { AdminPerson } from '@/utils/api/moddex/admin';

export type Tone = 'good' | 'warn' | 'bad' | 'quiet';

const toneText: Record<Tone, string> = {
  good: 'text-mod',
  warn: 'text-founder',
  bad: 'text-vip',
  quiet: 'text-primary-400'
};

export const PageHead: FC<{
  title: string;
  blurb?: string;
  count?: ReactNode;
  actions?: ReactNode;
}> = ({ title, blurb, count, actions }) => (
  <header className="enter flex flex-wrap items-end justify-between gap-4 pb-6">
    <div className="min-w-0">
      <h1 className="text-h1 flex items-baseline gap-3">
        {title}
        {count !== undefined && count !== null && (
          <span className="text-ui font-normal text-primary-400 tabular">{count}</span>
        )}
      </h1>
      {blurb && <p className="text-ui text-primary-400 pt-1 max-w-prose">{blurb}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </header>
);

export const Stat: FC<{
  label: string;
  value: ReactNode;
  note?: ReactNode;
  tone?: Tone;
  href?: string;
}> = ({ label, value, note, tone, href }) => {
  const body = (
    <>
      <span className="text-micro text-primary-400 block">{label}</span>
      <span
        className={clsx('text-h2 block pt-1 tabular', tone && tone !== 'quiet' && toneText[tone])}
      >
        {value}
      </span>
      {note && (
        <span className={clsx('text-micro block pt-1', toneText[tone ?? 'quiet'])}>{note}</span>
      )}
    </>
  );

  return href ? (
    <LocaleLink href={href} className="dash-stat is-link">
      {body}
    </LocaleLink>
  ) : (
    <div className="dash-stat">{body}</div>
  );
};

export const Stats: FC<{ children: ReactNode }> = ({ children }) => (
  <div className="enter dash-strip">{children}</div>
);

export const Card: FC<{
  title?: string;
  blurb?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}> = ({ title, blurb, action, children, className }) => (
  <section className={clsx('panel enter', className)}>
    {(title || action) && (
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4">
        <div className="min-w-0">
          {title && <h2 className="text-h3 font-bold">{title}</h2>}
          {blurb && <p className="text-ui text-primary-400 pt-0.5 max-w-prose">{blurb}</p>}
        </div>
        {action && <div className="dash-card-action">{action}</div>}
      </div>
    )}
    {children}
  </section>
);

export const Empty: FC<{ children: ReactNode }> = ({ children }) => (
  <p className="text-ui text-primary-400 py-6 text-center">{children}</p>
);

export const Pill: FC<{ tone?: Tone; children: ReactNode }> = ({ tone = 'quiet', children }) => (
  <span className={clsx('dash-pill', `is-${tone}`)}>{children}</span>
);

export const Person: FC<{ person: AdminPerson | null; fallback?: string; size?: number }> = ({
  person,
  fallback,
  size = 28
}) => {
  const name = person?.displayName ?? person?.login ?? fallback ?? person?.id ?? '?';
  const inner = (
    <>
      <Avatar src={person?.avatar} name={name} size={size} />
      <span className="flex flex-col min-w-0 leading-tight">
        <span className="text-ui font-bold truncate">{name}</span>
        {person?.login && person.login !== name.toLowerCase() && (
          <span className="text-micro text-primary-400 truncate">@{person.login}</span>
        )}
      </span>
    </>
  );

  return person?.login ? (
    <LocaleLink href={`/dashboard/members/${person.login}`} className="dash-person">
      {inner}
    </LocaleLink>
  ) : (
    <span className="dash-person">{inner}</span>
  );
};

export const Views: FC<{
  href: string;
  current: string;
  options: { key: string; label: string; count?: number }[];
}> = ({ href: base, current, options }) => (
  <div className="enter flex flex-wrap gap-2 pb-6">
    {options.map((option, index) => (
      <LocaleLink
        key={option.key}
        href={index === 0 ? base : `${base}?view=${option.key}`}
        className={clsx('option', current === option.key && 'is-active')}
        aria-pressed={current === option.key}
      >
        {option.label}
        {option.count !== undefined && (
          <span className="text-micro text-primary-400 tabular">{option.count}</span>
        )}
      </LocaleLink>
    ))}
  </div>
);

export const Pager: FC<{
  href: (page: number) => string;
  page: number;
  last: number;
  labels: { nav: string; previous: string; next: string };
}> = ({ href, page, last, labels }) => {
  if (last < 2) return null;
  const numbers = windowed(page, last);

  return (
    <nav className="flex items-center justify-center gap-2 flex-wrap pt-6" aria-label={labels.nav}>
      {page > 1 && (
        <LocaleLink href={href(page - 1)} rel="prev" className="btn btn-soft">
          {labels.previous}
        </LocaleLink>
      )}
      {numbers.map((number, index) => (
        <span key={number} className="flex items-center gap-2">
          {index > 0 && numbers[index - 1] !== number - 1 && (
            <span className="text-ui text-primary-400" aria-hidden="true">
              …
            </span>
          )}
          <LocaleLink
            href={href(number)}
            aria-current={number === page ? 'page' : undefined}
            className={clsx(
              'chip tabular',
              number === page && 'text-primary-100 font-bold pointer-events-none'
            )}
          >
            {number}
          </LocaleLink>
        </span>
      ))}
      {page < last && (
        <LocaleLink href={href(page + 1)} rel="next" className="btn btn-soft">
          {labels.next}
        </LocaleLink>
      )}
    </nav>
  );
};

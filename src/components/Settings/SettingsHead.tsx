import { FC } from 'react';

import { LocaleLink } from '@/components/UI/LocaleLink';
import type { Translator } from '@/i18n/translate';

const TABS = [
  { id: 'general', href: '/settings', label: 'settings.general' },
  { id: 'activity', href: '/settings/activity', label: 'pages.activity' },
  { id: 'keys', href: '/settings/keys', label: 'dash.nav.keys' }
] as const;

export const SettingsHead: FC<{ t: Translator; tab: (typeof TABS)[number]['id'] }> = ({
  t,
  tab
}) => (
  <header className="pt-12 pb-6">
    <h1 className="text-h1">{t('settings.heading')}</h1>
    <nav className="tabs mt-3" aria-label={t('settings.heading')}>
      {TABS.map(({ id, href, label }) => (
        <LocaleLink
          key={id}
          href={href}
          className="tab tab-mod"
          aria-current={id === tab ? 'page' : undefined}
        >
          {t(label)}
        </LocaleLink>
      ))}
    </nav>
  </header>
);

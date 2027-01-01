import type { FC } from 'react';

import { Card } from '@/components/Dashboard/kit';
import type { Translator } from '@/i18n/translate';
import type { RoleDay } from '@/utils/api/moddex/admin';

const ROLES = [
  ['mod', 'text-mod'],
  ['vip', 'text-vip'],
  ['founder', 'text-founder'],
  ['artist', 'text-artist']
] as const;

type Day = Required<Pick<RoleDay, 'day' | 'byRole'>> & RoleDay;

export const RoleDays: FC<{ days: Day[]; t: Translator }> = ({ days, t }) => (
  <Card title={t('dash.ov.daysTitle')} blurb={t('dash.ov.daysBlurb')}>
    <div className="overflow-x-auto">
      <table className="w-full text-ui tabular">
        <thead>
          <tr className="text-micro text-primary-400 text-left">
            <th className="font-normal pb-2 pr-4">{t('dash.ov.daysDay')}</th>
            {ROLES.map(([role, tone]) => (
              <th key={role} className={`font-normal pb-2 pr-4 text-right ${tone}`}>
                {t(`roles.short.${role}`)}
              </th>
            ))}
            <th className="font-normal pb-2 pr-4 text-right">{t('dash.ov.daysFresh')}</th>
            <th className="font-normal pb-2 text-right">{t('dash.ov.daysChat')}</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.day} className="border-t border-[var(--line-soft)]">
              <td className="py-2 pr-4 whitespace-nowrap">{t.weekday(`${day.day}T12:00:00Z`)}</td>
              {ROLES.map(([role]) => (
                <td key={role} className="py-2 pr-4 text-right whitespace-nowrap">
                  <span className="text-mod">+{t.number(day.byRole[role].added)}</span>{' '}
                  <span className="text-vip">−{t.number(day.byRole[role].removed)}</span>
                </td>
              ))}
              <td className="py-2 pr-4 text-right font-bold">{t.number(day.fresh ?? 0)}</td>
              <td className="py-2 text-right">{t.number(day.firehoseChannels)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </Card>
);

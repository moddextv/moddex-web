'use client';

import { FC, useState } from 'react';
import clsx from 'clsx';

import { CopyButton } from '@/components/UI/CopyButton';
import { useI18n } from '@/i18n/context';

// each bot's spelling of the channel, the mentioned name and a fetched url
const BOTS = {
  Nightbot: {
    channel: '$(channel)',
    name: '$(touser)',
    fetch: (url: string) => `$(urlfetch ${url})`
  },
  StreamElements: {
    channel: '${channel}',
    name: '${touser}',
    fetch: (url: string) => `\${customapi.${url}}`
  },
  Fossabot: {
    channel: '$(channel)',
    name: '$(touser)',
    fetch: (url: string) => `$(customapi ${url})`
  }
} as const;

type Bot = keyof typeof BOTS;

const COMMANDS = [
  {
    name: '!mods',
    says: 'home.chat.mods',
    on: 'channel',
    path: 'channels/{}/mods',
    text: '{s} has {n} mods'
  },
  {
    name: '!vips',
    says: 'home.chat.vips',
    on: 'channel',
    path: 'channels/{}/vips',
    text: '{s} has {n} VIPs'
  },
  {
    name: '!modof',
    says: 'home.chat.modof',
    on: 'name',
    path: 'users/{}/mods',
    text: '{s} moderates {n} channels'
  },
  {
    name: '!modrank',
    says: 'home.chat.modrank',
    on: 'name',
    path: 'users/{}/mods/rank',
    text: '{s} is #{n} on moddex by channels modded'
  }
] as const;

export const BotCommands: FC<{ apiUrl: string }> = ({ apiUrl }) => {
  const { t } = useI18n();
  const [bot, setBot] = useState<Bot>('Nightbot');
  const spell = BOTS[bot];

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4" role="group">
        {(Object.keys(BOTS) as Bot[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setBot(key)}
            aria-pressed={bot === key}
            className={clsx('option', bot === key && 'is-active')}
          >
            {key}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {COMMANDS.map((command) => {
          const subject = spell[command.on];
          const url = `${apiUrl}/v1/chat/${command.path.replace('{}', subject)}`;
          const line = command.text.replace('{s}', subject).replace('{n}', spell.fetch(url));

          return (
            <div
              key={command.name}
              className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
            >
              <span className="font-mono text-base font-bold text-primary-100 sm:w-24 shrink-0">
                {command.name}
              </span>
              <span className="text-ui text-primary-400 sm:w-56 shrink-0">{t(command.says)}</span>
              <code className="font-mono text-ui text-primary-200 break-all flex-1">{line}</code>
              <CopyButton label={t('home.chat.copy')} value={line} />
            </div>
          );
        })}
      </div>
    </>
  );
};

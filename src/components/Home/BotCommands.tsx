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
  const [active, setActive] = useState(0);
  const spell = BOTS[bot];
  const lineOf = (command: (typeof COMMANDS)[number]) => {
    const subject = spell[command.on];
    const url = `${apiUrl}/v1/chat/${command.path.replace('{}', subject)}`;
    return command.text.replace('{s}', subject).replace('{n}', spell.fetch(url));
  };
  const line = lineOf(COMMANDS[active]!);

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

      <div className="grid gap-2 grid-cols-2 lg:grid-cols-4 mb-3" role="group">
        {COMMANDS.map((command, index) => (
          <button
            key={command.name}
            type="button"
            onClick={() => setActive(index)}
            aria-pressed={active === index}
            className={clsx(
              'rounded-lg border px-3 py-2.5 text-left transition-colors',
              active === index
                ? 'border-[var(--line-strong)] bg-[var(--raised)]'
                : 'border-[var(--line)] hover:bg-[var(--raised)]'
            )}
          >
            <span className="block font-mono text-base font-bold text-primary-100">
              {command.name}
            </span>
            <span className="block text-ui text-primary-400">{t(command.says)}</span>
          </button>
        ))}
      </div>

      <div className="flex items-start gap-3 rounded-lg bg-[var(--raised)] px-4 py-3">
        <code className="font-mono text-ui text-primary-200 break-all flex-1 leading-relaxed">
          {line}
        </code>
        <CopyButton label={t('home.chat.copy')} value={line} />
      </div>
    </>
  );
};

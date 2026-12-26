'use client';

import { useI18n } from '@/i18n/context';
import { FC, useState } from 'react';
import { disconnectChannel } from '@/actions/settings';
import { ConfirmDialog } from '@/components/UI/ConfirmDialog';
import { TwitchIcon } from '@/components/Icons';
import { useAction } from '@/hooks/useAction';

interface ConnectChannelProps {
  initialConnected: boolean;
  everConnected: boolean;
}

export const ConnectChannel: FC<ConnectChannelProps> = ({ initialConnected, everConnected }) => {
  const { t } = useI18n();
  const [connected, setConnected] = useState(initialConnected);
  const [asked, setAsked] = useState(false);

  const disconnect = useAction(disconnectChannel, {
    onSuccess: () => setConnected(false)
  });

  const confirm = () => {
    setAsked(false);
    void disconnect.run();
  };

  if (!connected) {
    return (
      // eslint-disable-next-line @next/next/no-html-link-for-pages
      <a href="/api/connect/channel" className="btn btn-twitch-quiet btn-sm">
        <TwitchIcon size={14} />
        {everConnected ? t('settings.channel.again') : t('settings.channel.connect')}
      </a>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      <span className="flex items-center gap-2 text-ui text-mod">
        <span className="w-2 h-2 rounded-full bg-mod" aria-hidden="true" />
        {t('misc.connectedShort')}
      </span>
      <span className="flex items-center gap-3">
        <button
          type="button"
          className="btn btn-soft btn-sm"
          onClick={() => setAsked(true)}
          disabled={disconnect.pending}
        >
          {disconnect.pending ? t('settings.disconnecting') : t('settings.disconnect')}
        </button>
        {disconnect.error && (
          <span className="text-ui text-vip" role="alert">
            {disconnect.error}
          </span>
        )}

        <ConfirmDialog
          open={asked}
          pending={disconnect.pending}
          title={t('settings.channel.disconnectTitle')}
          body={t('settings.channel.disconnectBody')}
          confirm={t('settings.disconnect')}
          cancel={t('common.cancel')}
          onConfirm={confirm}
          onCancel={() => setAsked(false)}
        />
      </span>
    </div>
  );
};

'use client';

import { FC, useRef, useState, useTransition } from 'react';
import clsx from 'clsx';

import { ConfirmDialog } from '@/components/UI/ConfirmDialog';
import { CopyButton } from '@/components/UI/CopyButton';
import { killClientKey, listClientKeys, mintClientKey, swapClientKey } from '@/actions/dashboard';
import { useI18n } from '@/i18n/context';
import type { ClientKeyEntry } from '@/utils/api/moddex/admin';

const ENTER = 'Enter';
const USAGE = 'curl https://api.moddex.tv/v1/users/forsen \\\n  -H "Authorization: Bearer mdx_…"';

type Asked = { kind: 'revoke' | 'rotate'; key: ClientKeyEntry };

interface ClientKeysProps {
  keys: ClientKeyEntry[];
}

export const ClientKeys: FC<ClientKeysProps> = ({ keys: initial }) => {
  const { t } = useI18n();
  const [keys, setKeys] = useState(initial);
  const [label, setLabel] = useState('');
  const [minted, setMinted] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const [asked, setAsked] = useState<Asked | null>(null);
  const [pending, start] = useTransition();
  const secret = useRef<HTMLElement>(null);

  const reload = async () => {
    const result = await listClientKeys();

    if (result.ok) setKeys(result.data.items);
  };

  const create = () =>
    start(async () => {
      setProblem('');

      const result = await mintClientKey(label.trim());

      if (!result.ok) return setProblem(t('dash.keys.createFailed'));

      setMinted(result.data.key);
      setLabel('');
      await reload();
    });

  const revoke = (id: number) =>
    start(async () => {
      setProblem('');
      setAsked(null);

      const result = await killClientKey(id);

      if (!result.ok) return setProblem(t('dash.keys.revokeFailed'));

      await reload();
    });

  const rotate = (id: number) =>
    start(async () => {
      setProblem('');
      setAsked(null);

      const result = await swapClientKey(id);

      if (!result.ok) return setProblem(t('dash.keys.rotateFailed'));

      setMinted(result.data.key);
      await reload();
    });

  const confirm = () => {
    if (!asked) return;

    return asked.kind === 'revoke' ? revoke(asked.key.id) : rotate(asked.key.id);
  };

  const submitOnEnter = (event: { key: string }) => {
    if (event.key === ENTER && label.trim()) create();
  };

  // one click selects the whole key, because half a key looks like a whole one
  const selectAll = () => {
    if (!secret.current) return;

    const range = document.createRange();
    range.selectNodeContents(secret.current);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  };

  const fresh = (key: ClientKeyEntry) =>
    key.lastUsedAt !== null && Date.now() - Date.parse(key.lastUsedAt) < 86_400_000;

  return (
    <div className="flex flex-col gap-6">
      <div className="panel">
        <h2 className="text-h3 font-bold mb-4">{t('dash.keys.newTitle')}</h2>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <label className="search search-md w-full sm:flex-1">
            <input
              value={label}
              maxLength={80}
              onChange={(event) => setLabel(event.target.value)}
              onKeyDown={submitOnEnter}
              placeholder={t('dash.keys.label')}
              aria-label={t('dash.keys.label')}
              autoComplete="off"
            />
          </label>

          <button className="btn" disabled={pending || !label.trim()} onClick={create}>
            {t('dash.keys.create')}
          </button>
        </div>

        {problem ? <p className="text-ui text-donator mt-4">{problem}</p> : null}

        {minted ? (
          <div className="rounded-lg border border-mod/40 bg-mod/5 p-4 mt-5">
            <div className="flex items-start justify-between gap-3 mb-3">
              <p className="text-ui text-primary-100">{t('dash.keys.shownOnce')}</p>

              <button
                className="btn btn-ghost shrink-0 -mt-2 -mr-2"
                onClick={() => setMinted(null)}
              >
                {t('dash.keys.hide')}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <pre className="flex-1 min-w-0 overflow-x-auto rounded-md border border-primary-700/70 bg-primary-900/60 px-3 py-2">
                <code
                  ref={secret}
                  onClick={selectAll}
                  className="text-read tabular cursor-pointer select-all whitespace-nowrap"
                >
                  {minted}
                </code>
              </pre>

              <CopyButton value={minted} label={t('dash.keys.copy')} />
            </div>
          </div>
        ) : null}
      </div>

      <div className="panel">
        <h2 className="text-h3 font-bold mb-3">{t('dash.keys.heading')}</h2>
        {keys.length === 0 ? (
          <p className="text-ui text-primary-400 py-6 text-center">{t('dash.keys.none')}</p>
        ) : (
          <ul className="dash-list">
            {keys.map((key) => (
              <li key={key.id} className="flex flex-wrap items-center gap-3">
                <span
                  className={clsx('dash-dot', fresh(key) && 'is-public')}
                  title={fresh(key) ? t('dash.keys.used24') : undefined}
                  aria-hidden="true"
                />
                <span className="flex flex-col min-w-0 flex-1">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-ui font-bold truncate">{key.label}</span>
                    <code className="dash-code">{key.prefix}…</code>
                  </span>
                  <span className="text-micro text-primary-400">
                    {t('dash.keys.created', { date: t.date(key.createdAt) })}
                    {' · '}
                    {key.lastUsedAt
                      ? t('dash.keys.lastUsed', { when: t.ago(key.lastUsedAt) })
                      : t('dash.keys.neverUsed')}
                  </span>
                </span>

                <span className="flex items-center gap-1 shrink-0">
                  <button
                    className="btn btn-ghost !h-8"
                    disabled={pending}
                    onClick={() => setAsked({ kind: 'rotate', key })}
                  >
                    {t('dash.keys.rotate')}
                  </button>

                  <button
                    className="btn btn-ghost !h-8 text-vip"
                    disabled={pending}
                    onClick={() => setAsked({ kind: 'revoke', key })}
                  >
                    {t('dash.keys.revoke')}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="panel">
        <h2 className="text-h3 font-bold mb-3">{t('dash.keys.usageTitle')}</h2>
        <pre className="overflow-x-auto rounded-md border border-primary-700/70 bg-primary-900/60 px-4 py-3 text-ui tabular leading-relaxed">
          <code>{USAGE}</code>
        </pre>
      </div>

      <ConfirmDialog
        open={asked !== null}
        pending={pending}
        title={asked?.kind === 'rotate' ? t('dash.keys.rotateTitle') : t('dash.keys.revokeTitle')}
        body={
          asked?.kind === 'rotate'
            ? t('dash.keys.rotateBody', { label: asked.key.label })
            : t('dash.keys.revokeBody', { label: asked?.key.label ?? '' })
        }
        confirm={asked?.kind === 'rotate' ? t('dash.keys.rotate') : t('dash.keys.revoke')}
        cancel={t('common.cancel')}
        onConfirm={confirm}
        onCancel={() => setAsked(null)}
      />
    </div>
  );
};

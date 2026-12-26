'use client';

import { FC, useRef, useState, useTransition } from 'react';
import clsx from 'clsx';

import { Pill } from '@/components/Dashboard/kit';
import { LocaleLink } from '@/components/UI/LocaleLink';
import { Accordion } from '@/components/UI/Accordion';
import { ConfirmDialog } from '@/components/UI/ConfirmDialog';
import { CopyButton } from '@/components/UI/CopyButton';
import { useI18n } from '@/i18n/context';
import type { ActionResult } from '@/actions/result';
import type { ClientKeyEntry, MintedKey } from '@/utils/api/moddex/admin';

const ENTER = 'Enter';
const USAGE = 'curl https://api.moddex.tv/v1/users/forsen \\\n  -H "Authorization: Bearer mdx_…"';

type Asked = { kind: 'revoke' | 'rotate' | 'block'; key: ClientKeyEntry };

export interface KeyActions {
  list: () => Promise<ActionResult<{ items: ClientKeyEntry[]; canCreate?: boolean }>>;
  mint: (label: string, owner?: string) => Promise<ActionResult<MintedKey>>;
  swap: (id: number) => Promise<ActionResult<MintedKey>>;
  kill: (id: number) => Promise<ActionResult<unknown>>;
  // only an admin brings this one
  block?: (id: number, blocked: boolean) => Promise<ActionResult>;
}

interface ClientKeysProps {
  keys: ClientKeyEntry[];
  actions: KeyActions;
  mine?: { max: number; perMinute: number; canCreate: boolean };
}

export const ClientKeys: FC<ClientKeysProps> = ({ keys: initial, actions, mine }) => {
  const { t } = useI18n();
  const [keys, setKeys] = useState(initial);
  const [label, setLabel] = useState('');
  const [owner, setOwner] = useState('');
  const [open, setOpen] = useState(mine?.canCreate ?? true);
  const [minted, setMinted] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const [asked, setAsked] = useState<Asked | null>(null);
  const [pending, start] = useTransition();
  const secret = useRef<HTMLElement>(null);

  const reload = async () => {
    const result = await actions.list();

    if (!result.ok) return;

    setKeys(result.data.items);
    setOpen(result.data.canCreate ?? true);
  };

  const create = () =>
    start(async () => {
      setProblem('');

      const result = await actions.mint(label.trim(), owner.trim());

      if (!result.ok) {
        await reload();
        return setProblem(
          t(result.code === 'no such owner' ? 'dash.keys.noOwner' : 'dash.keys.createFailed')
        );
      }

      setMinted(result.data.key);
      setLabel('');
      setOwner('');
      await reload();
    });

  const revoke = (id: number) =>
    start(async () => {
      setProblem('');
      setAsked(null);

      const result = await actions.kill(id);

      if (!result.ok) return setProblem(t('dash.keys.revokeFailed'));

      await reload();
    });

  const rotate = (id: number) =>
    start(async () => {
      setProblem('');
      setAsked(null);

      const result = await actions.swap(id);

      if (!result.ok) return setProblem(t('dash.keys.rotateFailed'));

      setMinted(result.data.key);
      await reload();
    });

  const block = (id: number, blocked: boolean) =>
    start(async () => {
      setProblem('');
      setAsked(null);

      const result = await actions.block?.(id, blocked);

      if (!result?.ok) return setProblem(t('dash.keys.blockFailed'));

      await reload();
    });

  const confirm = () => {
    if (!asked) return;
    if (asked.kind === 'block') return block(asked.key.id, true);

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
    <div className="flex flex-col gap-4">
      <div className={clsx('panel-flush keys', !mine && 'is-admin')}>
        <div className="keys-head">
          {mine && (
            <p className="text-ui text-primary-300 w-full">
              {t(
                open
                  ? 'dash.keys.mine'
                  : keys.some((key) => key.blocked)
                    ? 'dash.keys.locked'
                    : 'dash.keys.full',
                { max: mine.max, perMinute: t.number(mine.perMinute) }
              )}
            </p>
          )}
          {open && (
            <div className="keys-new">
              <label className="search search-md flex-1">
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
              {!mine && (
                <label className="search search-md flex-1">
                  <input
                    value={owner}
                    maxLength={25}
                    onChange={(event) => setOwner(event.target.value)}
                    onKeyDown={submitOnEnter}
                    placeholder={t('dash.keys.owner')}
                    aria-label={t('dash.keys.owner')}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
              )}
              <button className="btn" disabled={pending || !label.trim()} onClick={create}>
                {t('dash.keys.create')}
              </button>
            </div>
          )}
        </div>

        {problem ? <p className="text-ui text-donator px-5 pb-4">{problem}</p> : null}

        {minted ? (
          <div className="keys-minted">
            <div className="flex items-center justify-between gap-3 mb-2">
              <p className="text-ui font-semibold text-mod">{t('dash.keys.shownOnce')}</p>
              <button className="btn btn-ghost btn-sm" onClick={() => setMinted(null)}>
                {t('dash.keys.hide')}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <pre className="flex-1 min-w-0 overflow-x-auto rounded-md bg-primary-900/80 px-3 py-2">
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

        {keys.length === 0 ? (
          <p className="keys-empty text-ui text-primary-400">{t('dash.keys.none')}</p>
        ) : (
          <ul>
            {keys.map((key) => (
              <li key={key.id} className="key-row">
                <span className={clsx('key-tile', fresh(key) && 'is-fresh')} aria-hidden="true">
                  {key.label.slice(0, 1).toUpperCase()}
                </span>
                <span className="flex flex-col min-w-0">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-base font-bold truncate">{key.label}</span>
                    {key.blocked && <Pill tone="bad">{t('dash.keys.blocked')}</Pill>}
                  </span>
                  <span className="flex flex-wrap gap-x-3 text-micro text-primary-400">
                    {key.owner && (
                      <LocaleLink href={`/user/${key.owner.login}`} className="hover:underline">
                        {key.owner.name}
                      </LocaleLink>
                    )}
                    <code className="font-mono">{key.prefix}…</code>
                  </span>
                  {key.hits !== undefined && (
                    <span className="flex flex-wrap gap-x-3 text-micro text-primary-300 tabular">
                      <span>{t('dash.keys.week', { hits: t.number(key.hits) })}</span>
                      {key.limited ? (
                        <span className="text-vip">
                          {t('dash.keys.refused', { limited: t.number(key.limited) })}
                        </span>
                      ) : null}
                    </span>
                  )}
                </span>
                <span className="key-meta">
                  <span
                    className={clsx(
                      'flex items-center gap-1.5',
                      fresh(key) ? 'text-mod' : 'text-primary-300'
                    )}
                    title={fresh(key) ? t('dash.keys.used24') : undefined}
                  >
                    {key.lastUsedAt
                      ? t('dash.keys.lastUsed', { when: t.ago(key.lastUsedAt) })
                      : t('dash.keys.neverUsed')}
                    {fresh(key) && <span className="key-pulse" aria-hidden="true" />}
                  </span>
                  <span className="text-primary-500">
                    {t('dash.keys.created', { date: t.date(key.createdAt) })}
                  </span>
                </span>
                <span className="key-actions">
                  {(mine || !key.selfMade) && (
                    <button
                      className="btn btn-soft btn-sm"
                      disabled={pending || (!!mine && key.blocked)}
                      onClick={() => setAsked({ kind: 'rotate', key })}
                    >
                      {t('dash.keys.rotate')}
                    </button>
                  )}
                  {actions.block && (
                    <button
                      className="btn btn-soft btn-sm"
                      disabled={pending}
                      onClick={() =>
                        key.blocked ? block(key.id, false) : setAsked({ kind: 'block', key })
                      }
                    >
                      {t(key.blocked ? 'dash.keys.unblock' : 'dash.keys.block')}
                    </button>
                  )}
                  <button
                    className="btn btn-ghost btn-sm text-vip"
                    disabled={pending || (!!mine && key.blocked)}
                    onClick={() => setAsked({ kind: 'revoke', key })}
                  >
                    {t('dash.keys.revoke')}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}

        <Accordion className="keys-usage" head={t('dash.keys.usageTitle')}>
          <pre className="overflow-x-auto rounded-md bg-primary-900/80 px-4 py-3 text-ui tabular leading-relaxed">
            <code>{USAGE}</code>
          </pre>
        </Accordion>
      </div>

      <ConfirmDialog
        open={asked !== null}
        pending={pending}
        title={t(`dash.keys.${asked?.kind ?? 'revoke'}Title`)}
        body={t(`dash.keys.${asked?.kind ?? 'revoke'}Body`, { label: asked?.key.label ?? '' })}
        confirm={t(`dash.keys.${asked?.kind ?? 'revoke'}`)}
        cancel={t('common.cancel')}
        onConfirm={confirm}
        onCancel={() => setAsked(null)}
      />
    </div>
  );
};

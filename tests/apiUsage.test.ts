import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { niceStep } from '@/components/Dashboard/UsageChart';
import { usageHref } from '@/components/Dashboard/usageLinks';
import en from '@/i18n/messages/en.json';
import { CHAT_CLIENTS } from '@/misc/chatClients';
import type { ApiUsage, UsageSeries } from '@/utils/api/moddex/admin';
import { changeOf, clientRows, endpointName, sourcesOf, usageView } from '@/utils/apiUsage';

const NOW = Date.parse('2026-12-26T15:00:00Z');
const series = (now: number[], before: number[] | null = null): UsageSeries => ({ now, before });
const client = (name: string, now: number[], more: Partial<ApiUsage['clients'][number]> = {}) => ({
  client: name,
  label: null,
  firstDay: '2026-11-01',
  lastDay: '2026-12-26',
  hits: series(now, [1, 1, 1]),
  limited: 0,
  errors: 0,
  ...more
});

const usage = (clients: ApiUsage['clients'], more: Partial<ApiUsage> = {}): ApiUsage => ({
  days: 7,
  countedSince: '2026-11-01',
  slots: ['2026-12-24T00:00:00Z', '2026-12-25T00:00:00Z', '2026-12-26T00:00:00Z'],
  before: ['2026-12-21T00:00:00Z', '2026-12-22T00:00:00Z', '2026-12-23T00:00:00Z'],
  total: {
    hits: series([10, 0, 10], [5, 5, 5]),
    notFound: series([0, 0, 0], [0, 0, 0]),
    limited: series([1, 0, 0], [0, 0, 0]),
    errors: series([0, 0, 1], [0, 0, 0]),
    timed: series([10, 0, 10], [5, 5, 5]),
    micros: series([20_000, 0, 40_000], [5_000, 5_000, 5_000])
  },
  addresses: null,
  endpoints: [],
  clients,
  ...more
});

describe('one row per product', () => {
  it('folds the bot and its overlay together and names both', () => {
    const [row] = clientRows(
      usage([client('pearsbott', [1, 2, 3]), client('pears.fyi', [10, 0, 0], { limited: 4 })]),
      NOW
    );

    expect(row).toMatchObject({
      key: 'pears',
      name: 'pears',
      sub: 'pearsbott, pears.fyi',
      kind: 'app',
      hits: 16,
      refused: 0.25
    });
    expect(sourcesOf('pears').sort()).toEqual(['pears.fyi', 'pearsbott']);
    expect(sourcesOf('curl')).toEqual(['curl']);
  });

  it.each([
    ['key:7', 'bot'],
    ['fossabot', 'bot'],
    ['flosschat.app', 'app'],
    ['robots.example', 'app'],
    ['chatterino', 'app'],
    ['python-requests', 'script'],
    ['localhost', 'script'],
    ['browser', 'script']
  ])('%s is a %s', (name, kind) => {
    expect(clientRows(usage([client(name, [1, 1, 1])]), NOW)[0]?.kind).toBe(kind);
  });

  it('says a client is new, or silent, but never on the day counting began', () => {
    const flags = (more: Partial<ApiUsage['clients'][number]>, since = '2026-11-01') => {
      const [row] = clientRows(
        usage([client('some.app', [1, 1, 1], more)], { countedSince: since }),
        NOW
      );
      return [row?.isNew, row?.silentDays];
    };

    expect(flags({})).toEqual([false, 0]);
    expect(flags({ firstDay: '2026-12-22' })).toEqual([true, 0]);
    expect(flags({ firstDay: '2026-12-22' }, '2026-12-22')).toEqual([false, 0]);
    expect(flags({ lastDay: '2026-12-17' })).toEqual([false, 9]);
  });

  it('keeps a product the owner has not listed off the public page', () => {
    expect(CHAT_CLIENTS.map((one) => one.key)).not.toContain('pears');
  });
});

describe('the figures', () => {
  it('leaves the running day out of a comparison, on both sides', () => {
    expect(changeOf(series([10, 10, 1], [5, 5, 50]))).toBe(1);
    expect(changeOf(series([10, 10, 1]))).toBeNull();
    expect(changeOf(series([10, 10, 1], [0, 0, 4]))).toBeNull();
  });

  it('answers rates per slot, and nothing where nobody asked', () => {
    const view = usageView(usage([client('curl', [1, 0, 1])]), NOW);

    expect(view.metrics.refused).toMatchObject({ value: 0.1, now: [0.1, null, 0.1] });
    expect(view.metrics.time).toMatchObject({ value: 3, now: [2, null, 4] });
    expect(view.metrics.reach).toMatchObject({ value: 1, now: [1, 0, 1] });
  });

  it('shows the peak of addresses once a single client is asked for', () => {
    const view = usageView(usage([], { addresses: series([3, 9, 2]) }), NOW);
    expect(view.metrics.reach.value).toBe(9);
  });
});

describe('the axis', () => {
  it.each([
    [14_000, true, 5_000],
    [4, true, 2],
    [1, true, 1],
    [0.11, false, 0.05]
  ])('%s steps by %s', (max, whole, step) => {
    expect(niceStep(max, whole)).toBeCloseTo(step);
  });
});

describe('links', () => {
  it('keep the client, and leave the default week out of the url', () => {
    expect(usageHref({ view: '7' })).toBe('/dashboard/api');
    expect(usageHref({ view: '30', client: 'key:7' })).toBe(
      '/dashboard/api?client=key%3A7&view=30'
    );
  });
});

const ROUTES = join(__dirname, '..', '..', 'moddex-api', 'src', 'routes', 'v1');

// only where the api is checked out beside this repo, which CI is not
describe.skipIf(!existsSync(ROUTES))('every public route has a name', () => {
  const walk = (dir: string, path = '/v1'): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory()
        ? ['admin', 'internal', 'me', 'stripe', 'files'].includes(entry.name)
          ? []
          : walk(join(dir, entry.name), `${path}/${entry.name.replace(/^\[(.+)]$/, ':$1')}`)
        : [path]
    );

  it.each(existsSync(ROUTES) ? walk(ROUTES) : [])('%s', (path) => {
    const name = endpointName(path);
    expect(name).not.toBeNull();
    expect(en.dash.api.e).toHaveProperty(name ?? '');
  });
});

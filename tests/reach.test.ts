import { describe, expect, it } from 'vitest';

import { CHAT_CLIENTS } from '@/misc/chatClients';
import { byProduct } from '@/utils/reach';

const read = (client: string, series: number[], peakAddresses = 1, lastDay = '2026-12-26') => ({
  client,
  hits: series.reduce((sum, hits) => sum + hits, 0),
  peakAddresses,
  lastDay,
  series
});

describe('one row per product', () => {
  it('folds the bot, its misread name and the overlay into one row', () => {
    const rows = byProduct([
      read('pearsbott https', [0, 30], 2),
      read('pears.fyi', [5, 10], 29, '2026-12-25'),
      read('pearsbott', [1, 1], 2)
    ]);

    expect(rows).toEqual([
      {
        key: 'product:pears',
        name: 'pears',
        hits: 47,
        peakAddresses: 29,
        lastDay: '2026-12-26',
        series: [6, 41],
        sources: [
          { name: 'pearsbott', hits: 32 },
          { name: 'pears.fyi', hits: 15 }
        ]
      }
    ]);
  });

  it('sorts by the merged number and leaves an unknown client alone', () => {
    const rows = byProduct([
      read('localhost', [60]),
      read('flosschat.app', [50]),
      read('gxufy.com', [20])
    ]);

    expect(rows.map((row) => [row.name, row.hits])).toEqual([
      ['FlossChat', 70],
      ['localhost', 60]
    ]);
  });

  it('keeps a product the owner has not listed off the public page', () => {
    expect(CHAT_CLIENTS.map((client) => client.key)).not.toContain('pears');
  });
});

import { clientNamed } from '@/misc/chatClients';
import type { ChatBadgeReadClient } from '@/utils/api/moddex/admin';

export interface ReachRow extends Omit<ChatBadgeReadClient, 'client'> {
  key: string;
  name: string;
  sources: { name: string; hits: number }[];
}

// older rows carry the scheme of the url in the agent's comment
const sourceOf = (client: string) => client.replace(/ https?$/, '');

// the peak is the largest source's, since two sources can share addresses
export const byProduct = (clients: ChatBadgeReadClient[]): ReachRow[] => {
  const rows = new Map<string, ReachRow>();

  for (const entry of clients) {
    const source = sourceOf(entry.client);
    const known = clientNamed(source);
    const key = known ? `product:${known.key}` : source;
    const row = rows.get(key);

    if (!row) {
      rows.set(key, {
        key,
        name: known?.name ?? source,
        hits: entry.hits,
        peakAddresses: entry.peakAddresses,
        lastDay: entry.lastDay,
        series: [...entry.series],
        sources: [{ name: source, hits: entry.hits }]
      });
      continue;
    }

    row.hits += entry.hits;
    row.peakAddresses = Math.max(row.peakAddresses, entry.peakAddresses);
    row.lastDay = entry.lastDay > row.lastDay ? entry.lastDay : row.lastDay;
    row.series = row.series.map((hits, index) => hits + (entry.series[index] ?? 0));

    const same = row.sources.find((one) => one.name === source);
    if (same) same.hits += entry.hits;
    else row.sources.push({ name: source, hits: entry.hits });
  }

  return [...rows.values()]
    .map((row) => ({ ...row, sources: row.sources.sort((a, b) => b.hits - a.hits) }))
    .sort((a, b) => b.hits - a.hits);
};

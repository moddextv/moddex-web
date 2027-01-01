import { describe, expect, it } from 'vitest';

import { LiveEvent, matches } from '@/utils/api/moddex/live';

const event = (over: Partial<LiveEvent> = {}, user = {}, channel = {}) =>
  ({
    id: 1,
    kind: 'granted',
    role: 'mod',
    user: { id: 'u', login: 'u', displayName: 'u', avatar: null, bot: false, ...user },
    channel: { id: 'c', login: 'c', displayName: 'c', avatar: null, followers: 500, ...channel },
    ...over
  }) as LiveEvent;

// the socket sends every event, so the page's own filter is the only one in the way
describe('matches', () => {
  it('passes everything without a filter', () => {
    expect(matches({}, event())).toBe(true);
  });

  it('applies role, kind, size, bots and one profile', () => {
    expect(matches({ role: 'vip' }, event())).toBe(false);
    expect(matches({ kind: 'removed' }, event())).toBe(false);
    expect(matches({ min: 1000 }, event())).toBe(false);
    expect(matches({ min: 1000 }, event({}, {}, { followers: null }))).toBe(false);
    expect(matches({ bots: 'exclude' }, event({}, { bot: true }))).toBe(false);
    expect(matches({ bots: 'include' }, event({}, { bot: true }))).toBe(true);
    expect(matches({ channelId: 'x' }, event())).toBe(false);
    expect(matches({ userId: 'u', role: 'mod', min: 100 }, event())).toBe(true);
  });
});

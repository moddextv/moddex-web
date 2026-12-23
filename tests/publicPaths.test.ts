import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCALIZED_SEGMENTS, ROUTE_SLUGS } from '../src/i18n/routes.mjs';

const PUBLIC = join(__dirname, '..', 'public');

describe('a page segment', () => {
  // the locale rewrites run before files, so a page named like a public folder swallows it
  it('never shares a name with anything in public/', () => {
    const files = new Set(readdirSync(PUBLIC).map((entry) => entry.replace(/\.[^.]+$/, '')));
    const segments = [
      ...LOCALIZED_SEGMENTS,
      ...Object.values(ROUTE_SLUGS).flatMap((slugs) => Object.values(slugs))
    ];

    expect(segments.filter((segment) => files.has(segment))).toEqual([]);
  });
});

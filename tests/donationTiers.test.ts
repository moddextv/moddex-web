import { describe, expect, it } from 'vitest';
import { tierFor, tiersFrom, unlockedBy } from '@/misc/donationTiers';
import type { BadgeCatalogueEntry } from '@/misc/badges';

const entry = (
  slug: string,
  order: number,
  variantOf: string | null = null,
  unlockCents: number | null = null
): BadgeCatalogueEntry => ({
  id: order,
  slug,
  name: slug.replace('-', ' '),
  chatName: null,
  order,
  wearable: true,
  variantOf,
  unlockCents,
  staticOf: null,
  priceCents: null,
  saleFrom: null,
  saleUntil: null,
  holders: null,
  images: {
    icon: { svg: `/badges/${slug}/icon.svg`, png: '' },
    chat: { 1: '', 2: `/badges/${slug}/2x.webp`, 4: '' }
  }
});

// the shape production answers, shuffled, with a badge that has nothing to do with donating
const CATALOGUE = [
  entry('supporter-rose', 43, 'supporter', 2500),
  entry('top-supporter', 30),
  entry('supporter', 40),
  entry('verified', 45),
  entry('supporter-sky', 41, 'supporter', 1000),
  entry('top-supporter-onyx', 31, 'top-supporter'),
  entry('supporter-violet', 42, 'supporter', 1000),
  entry('supporter-ember', 44, 'supporter', 2500),
  entry('top-supporter-platinum', 32, 'top-supporter')
];

const slugs = (cents: number) =>
  tierFor(tiersFrom(CATALOGUE, 500, null), cents)?.badges.map((badge) => badge.slug);

describe('the tiers are read off the catalogue, not written down twice', () => {
  it('offers the base amount and every threshold a variant row carries, then the top', () => {
    const tiers = tiersFrom(CATALOGUE, 500, 15_000);

    expect(tiers.map((tier) => [tier.key, tier.cents, tier.badges.length])).toEqual([
      ['500', 500, 1],
      ['1000', 1000, 3],
      ['2500', 2500, 5],
      ['top', 15_100, 8]
    ]);
  });

  it('prices the top one dollar over the highest total, never under the last tier', () => {
    expect(tiersFrom(CATALOGUE, 500, null).at(-1)!.cents).toBe(2600);
    expect(tiersFrom(CATALOGUE, 500, 800).at(-1)!.cents).toBe(2600);
  });

  it('adds a dollar, then rounds up to a whole one', () => {
    expect(tiersFrom(CATALOGUE, 500, 2550).at(-1)!.cents).toBe(2700);
    expect(tiersFrom(CATALOGUE, 500, 15_099).at(-1)!.cents).toBe(15_200);
    expect(tiersFrom(CATALOGUE, 500, 15_100).at(-1)!.cents).toBe(15_200);
  });

  it('subtracts what a signed-in donor already gave from the top price', () => {
    const mine = (totalCents: number, top = false) => ({ totalCents, top });

    expect(tiersFrom(CATALOGUE, 500, 4000, mine(2550)).at(-1)!.cents).toBe(1600);
    expect(tiersFrom(CATALOGUE, 500, 4000, mine(0)).at(-1)!.cents).toBe(4100);
    expect(tiersFrom(CATALOGUE, 500, 4000, mine(3990)).at(-1)!.cents).toBe(200);
    expect(tiersFrom(CATALOGUE, 500, 4000, mine(4000)).at(-1)!.cents).toBe(100);
    expect(tiersFrom(CATALOGUE, 500, 4000, mine(4000, true)).at(-1)!.held).toBe(true);
    expect(tiersFrom(CATALOGUE, 500, 4000, mine(2550)).at(-1)!.held).toBe(false);
  });

  it('counts what was already given toward what an amount unlocks', () => {
    const tiers = tiersFrom(CATALOGUE, 500, 4000, { totalCents: 2000, top: false });

    expect(unlockedBy(tiers, 0, 0)).toBeNull();
    expect(unlockedBy(tiers, 0, 2000)).toEqual(tierFor(tiers, 2000));
    expect(unlockedBy(tiers, 500, 2000)).toEqual(tierFor(tiers, 2500));
    expect(unlockedBy(tiers, tiers.at(-1)!.cents, 2000)?.key).toBe('top');
    expect(unlockedBy(tiers, tiers.at(-1)!.cents - 1, 2000)?.key).not.toBe('top');
  });

  it('shows the crown to whoever holds it, whatever amount they look at', () => {
    const tiers = tiersFrom(CATALOGUE, 500, 4000, { totalCents: 5000, top: true });

    expect(unlockedBy(tiers, 0, 5000)?.key).toBe('top');
    expect(unlockedBy(tiers, 500, 5000)?.key).toBe('top');
  });

  it('puts the crown first in the top pack, and nothing unrelated in any of them', () => {
    const top = tiersFrom(CATALOGUE, 500, null)
      .at(-1)!
      .badges.map((badge) => badge.slug);

    expect(top.slice(0, 3)).toEqual([
      'top-supporter',
      'top-supporter-onyx',
      'top-supporter-platinum'
    ]);
    expect(top).not.toContain('verified');
  });

  it('gives a custom amount the highest tier it reaches, and none below the first', () => {
    expect(slugs(499)).toBeUndefined();
    expect(slugs(500)).toEqual(['supporter']);
    expect(slugs(999)).toEqual(['supporter']);
    expect(slugs(1000)).toEqual(['supporter', 'supporter-sky', 'supporter-violet']);
    expect(slugs(100_000)).toHaveLength(5);
  });

  it('still offers amounts when the catalogue could not be read', () => {
    const tiers = tiersFrom([], 500, null);

    expect(tiers.map((tier) => tier.key)).toEqual(['500', 'top']);
    expect(tiers.every((tier) => tier.badges.length === 0)).toBe(true);
  });
});

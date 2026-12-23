import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { fromApi } = await import('@/utils/api/moddex/public');

const images = {
  icon: 'https://moddex.tv/badges/jade-animated/icon.svg',
  1: 'https://moddex.tv/badges/jade-animated/1x.webp',
  2: 'https://moddex.tv/badges/jade-animated/2x.webp',
  4: 'https://moddex.tv/badges/jade-animated/4x.webp'
};

describe('the catalogue as the api now serves it', () => {
  it('reads a twin back as the entry the pages know', () => {
    const entry = fromApi({
      slug: 'jade-animated',
      name: 'jade',
      group: 'jade',
      order: 121,
      animated: true,
      wearable: true,
      images,
      holders: 3
    });

    expect(entry).toMatchObject({
      staticOf: 'jade',
      variantOf: null,
      priceCents: null,
      holders: 3,
      images: { icon: { svg: images.icon }, chat: { 1: images[1], 2: images[2], 4: images[4] } }
    });
  });

  it('carries price, sale and unlock through', () => {
    const entry = fromApi({
      slug: 'jade',
      name: 'jade',
      group: 'jade',
      order: 121,
      animated: false,
      wearable: true,
      images,
      price: 399,
      sale: { from: null, until: '2027-01-01T00:00:00.000Z' },
      holders: 14,
      visibility: 'private'
    });

    expect(entry).toMatchObject({
      staticOf: null,
      priceCents: 399,
      saleUntil: '2027-01-01T00:00:00.000Z',
      visibility: 'private'
    });
    expect(
      fromApi({
        ...entry,
        group: 'supporter-sky',
        slug: 'supporter-sky',
        images,
        holders: 1,
        order: 41,
        animated: false,
        variantOf: 'supporter',
        unlock: 500
      } as never)
    ).toMatchObject({ variantOf: 'supporter', unlockCents: 500 });
  });
});

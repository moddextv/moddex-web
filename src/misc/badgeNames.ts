const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

export const badgeNames = (
  catalogue: { slug: string; name: string }[],
  t: (key: string) => string
): Record<string, string> => {
  const names: Record<string, string> = {};
  for (const entry of catalogue) {
    const key = `support.names.${entry.slug}`;
    const value = t(key);
    names[entry.slug] = value === key ? capital(entry.name) : value;
  }
  return names;
};

// shop designs are priced or created from order 100 up, everything else was earned
export const wearableList = (
  available: { slug: string }[],
  catalogue: { slug: string; order: number | null; priceCents: number | null }[],
  names: Record<string, string>
) => {
  // "green" only says something beside the other colours
  const colours = available.some((badge) => badge.slug.startsWith('supporter-'));
  return available.map((badge) => {
    const entry = catalogue.find((one) => one.slug === badge.slug);
    return {
      slug: badge.slug,
      name:
        badge.slug === 'supporter' && !colours ? 'Supporter' : (names[badge.slug] ?? badge.slug),
      design: Boolean(entry && (entry.priceCents !== null || (entry.order ?? 0) >= 100))
    };
  });
};

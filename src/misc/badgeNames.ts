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

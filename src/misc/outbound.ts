// every link that leaves the site says where it came from
export const outbound = (url: string): string => {
  const target = new URL(url);
  target.searchParams.set('utm_source', 'moddex.tv');
  return target.href;
};

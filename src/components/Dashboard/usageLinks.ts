export const SPANS = ['1', '7', '30', '90'] as const;
export type Span = (typeof SPANS)[number];

export const usageHref = (to: { view: Span; client?: string; endpoint?: string }): string => {
  const params = new URLSearchParams();
  if (to.client) params.set('client', to.client);
  if (to.endpoint) params.set('endpoint', to.endpoint);
  if (to.view !== '7') params.set('view', to.view);
  const query = params.toString();

  return `/dashboard/api${query ? `?${query}` : ''}`;
};

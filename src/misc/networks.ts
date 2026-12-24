// networks user_socials accepts; not in the action file, exports must be async
export const NETWORKS = ['discord'] as const;

export type Network = (typeof NETWORKS)[number];

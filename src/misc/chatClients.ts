// where moddex badges show; reads are the client keys /v1/admin/chat-badges/reads reports
export const CLIENT_KINDS = ['client', 'overlay', 'tool', 'extension'] as const;
export type ClientKind = (typeof CLIENT_KINDS)[number];

export interface ChatClient {
  key: string;
  name: string;
  kind: ClientKind;
  url?: string;
  live: boolean;
  reads: string[];
}

export const CHAT_CLIENTS: ChatClient[] = [
  {
    key: 'jilchat',
    name: 'JilChat',
    kind: 'client',
    url: 'https://jiltv.app',
    live: true,
    reads: ['jilchat-badgeimporter', 'jiltv.app']
  },
  {
    key: 'cyex',
    name: 'cyex',
    kind: 'client',
    url: 'https://cyex.tv',
    live: true,
    reads: ['cyex-deck', 'cyex.tv']
  },
  {
    key: 'flosschat',
    name: 'FlossChat',
    kind: 'overlay',
    url: 'https://flosschat.app',
    live: true,
    reads: ['flosschat.app', 'gxufy.com']
  },
  { key: 'bchat', name: 'bChat', kind: 'overlay', live: false, reads: ['bchat-4uz.pages.dev'] },
  {
    key: 'vanity',
    name: 'Vanity Tester',
    kind: 'tool',
    url: 'https://vanity.chat',
    live: true,
    reads: ['vanity tester', 'vanity.chat', 'vanity.zonian.dev']
  },
  { key: 'ffz', name: 'FrankerFaceZ', kind: 'extension', live: false, reads: [] }
];

// named in /dashboard/reach only, never on /badges
const UNLISTED = [{ key: 'pears', name: 'pears', reads: ['pears.fyi', 'pearsbott'] }];

export const clientNamed = (read: string): { key: string; name: string } | undefined =>
  [...CHAT_CLIENTS, ...UNLISTED].find((client) => client.reads.includes(read));

// where moddex badges show; reads are the client names /v1/admin/usage reports
export const CLIENT_KINDS = ['client', 'extension', 'overlay', 'tool'] as const;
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
    key: 'solrino',
    name: 'Solrino',
    kind: 'client',
    url: 'https://solrino.solrino-badge-server.workers.dev',
    live: true,
    reads: ['solrino', 'solrino.solrino-badge-server.workers.dev']
  },
  {
    key: 'satorino',
    name: 'Satorino',
    kind: 'client',
    url: 'https://satorino.satos.cc',
    live: false,
    reads: ['satorino', 'satorino.satos.cc']
  },
  {
    key: 'flosschat',
    name: 'FlossChat',
    kind: 'overlay',
    url: 'https://flosschat.app',
    live: true,
    reads: ['flosschat.app', 'gxufy.com']
  },
  {
    key: 'bchat',
    name: 'bChat',
    kind: 'overlay',
    url: 'https://bchat.itsbr0dyy.dev',
    live: false,
    reads: ['bchat-4uz.pages.dev', 'bchat.itsbr0dyy.dev']
  },
  {
    key: 'vanity',
    name: 'Vanity Tester',
    kind: 'tool',
    url: 'https://vanity.chat',
    live: true,
    reads: ['vanity tester', 'vanity.chat', 'vanity.zonian.dev']
  },
  {
    key: 'badgehq',
    name: 'BadgeHQ',
    kind: 'extension',
    url: 'https://badgehq.xyz',
    live: true,
    reads: ['badgehq.xyz']
  },
  {
    key: 'ffz',
    name: 'FrankerFaceZ',
    kind: 'extension',
    url: 'https://www.frankerfacez.com',
    live: false,
    reads: []
  }
];

// named in /dashboard/api only, never on /badges
export const UNLISTED = [{ key: 'pears', name: 'pears', reads: ['pears.fyi', 'pearsbott'] }];

export const clientNamed = (read: string): { key: string; name: string } | undefined =>
  [...CHAT_CLIENTS, ...UNLISTED].find((client) => client.reads.includes(read));

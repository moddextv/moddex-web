// where moddex badges show; reads are the client keys /v1/admin/chat-badges/reads reports
export type ClientKind = 'client' | 'overlay' | 'extension' | 'tool' | 'community';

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
    key: 'flosschat',
    name: 'FlossChat',
    kind: 'overlay',
    url: 'https://flosschat.app',
    live: true,
    reads: ['flosschat.app', 'gxufy.com']
  },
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
    kind: 'extension',
    url: 'https://cyex.tv',
    live: true,
    reads: ['cyex-deck', 'cyex.tv']
  },
  {
    key: 'vanity',
    name: 'Vanity Tester',
    kind: 'tool',
    url: 'https://vanity.zonian.dev',
    live: true,
    reads: ['vanity tester', 'vanity.zonian.dev']
  },
  {
    key: 'discord',
    name: 'Discord',
    kind: 'community',
    url: 'https://discord.gg/qhJEfAwRJ9',
    live: true,
    reads: []
  },
  { key: 'bchat', name: 'bChat', kind: 'overlay', live: false, reads: ['bchat-4uz.pages.dev'] },
  { key: 'ffz', name: 'FrankerFaceZ', kind: 'extension', live: false, reads: [] }
];

export const clientNamed = (read: string): ChatClient | undefined =>
  CHAT_CLIENTS.find((client) => client.reads.includes(read));

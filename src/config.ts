export const config = {
  brand: {
    name: 'moddex',
    domain: 'moddex.tv',
    url: 'https://moddex.tv',
    statusUrl: 'https://status.moddex.tv',
    apiUrl: 'https://api.moddex.tv',
    wsUrl: 'wss://ws.moddex.tv',
    docsUrl: 'https://api.moddex.tv/docs',
    githubUrl: 'https://github.com/moddextv',
    authorUrl: 'https://maersux.dev',
    discordUrl: 'https://discord.gg/qhJEfAwRJ9',
    email: 'marcel@doubt.ch'
  },

  i18n: {
    defaultLocale: 'en',

    // key is the url segment, tag the bcp-47 form, flag a separate choice
    locales: {
      en: { name: 'English', tag: 'en-US', flag: 'gb' },
      de: { name: 'Deutsch', tag: 'de-DE', flag: 'de' },
      fr: { name: 'Français', tag: 'fr-FR', flag: 'fr' },
      es: { name: 'Español', tag: 'es-ES', flag: 'es' },
      zh: { name: '繁體中文', tag: 'zh-TW', flag: 'tw' }
    }
  } as const,

  stripe: {
    donation: {
      default: 5
    }
  }
};

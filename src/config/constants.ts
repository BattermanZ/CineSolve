export const CONFIG = {
  NOTION: {
    DATABASE_ID: process.env.NOTION_DATABASE_ID || '',
    API_KEY: process.env.NOTION_API_KEY || '',
  },
  LISTMONK: {
    API_URL: process.env.LISTMONK_API_URL || '',
    USERNAME: process.env.LISTMONK_USERNAME || '',
    PASSWORD: process.env.LISTMONK_PASSWORD || '',
  },
  APP: {
    NEWSLETTER_FREQUENCY_DAYS: 14,
  },
} as const; 
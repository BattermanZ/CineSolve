import path from 'path';
import dotenv from 'dotenv';

// Load environment variables from root .env file
dotenv.config({ path: path.join(process.cwd(), '..', '.env') });

export const CONFIG = {
  NOTION: {
    DATABASE_ID: process.env.NOTION_DATABASE_ID || '',
    API_KEY: process.env.NOTION_API_KEY || '',
  },
  LISTMONK: {
    API_URL: process.env.LISTMONK_API_URL || '',
    API_USER: process.env.LISTMONK_API_USER || '',
    API_KEY: process.env.LISTMONK_API_KEY || '',
    LIST_ID: Number(process.env.LISTMONK_LIST_ID) || 0,
    FROM_EMAIL: process.env.LISTMONK_FROM_EMAIL || '',
  },
  APP: {
    NEWSLETTER_FREQUENCY_DAYS: 14,
  },
} as const; 
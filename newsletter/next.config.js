const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NOTION_DATABASE_ID: process.env.NOTION_DATABASE_ID,
    NOTION_API_KEY: process.env.NOTION_API_KEY,
    LISTMONK_API_URL: process.env.LISTMONK_API_URL,
    LISTMONK_API_USER: process.env.LISTMONK_API_USER,
    LISTMONK_API_KEY: process.env.LISTMONK_API_KEY,
    LISTMONK_LIST_ID: process.env.LISTMONK_LIST_ID,
    LISTMONK_FROM_EMAIL: process.env.LISTMONK_FROM_EMAIL,
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Don't attempt to load node-specific modules on the client side
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
      };
    }
    return config;
  },
}

module.exports = nextConfig 
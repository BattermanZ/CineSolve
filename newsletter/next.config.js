/** @type {import('next').NextConfig} */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const nextConfig = {
  reactStrictMode: true,
  typescript: {
    ignoreBuildErrors: process.env.NEXT_SKIP_TYPE_CHECK === '1',
  },
  eslint: {
    ignoreDuringBuilds: process.env.NEXT_SKIP_LINT === '1',
  },
  output: 'standalone',
  outputFileTracingRoot: __dirname,
  env: {
    NEXT_PUBLIC_CINESOLVE_WATCH_URL: process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL,
    NEXT_PUBLIC_NEWSLETTER_API_KEY: process.env.NEXT_PUBLIC_NEWSLETTER_API_KEY,
    NOTION_DATABASE_ID: process.env.NOTION_DATABASE_ID,
    NOTION_API_KEY: process.env.NOTION_API_KEY,
    LISTMONK_API_URL: process.env.LISTMONK_API_URL,
    LISTMONK_API_USER: process.env.LISTMONK_API_USER,
    LISTMONK_API_KEY: process.env.LISTMONK_API_KEY,
    LISTMONK_LIST_ID: process.env.LISTMONK_LIST_ID,
    LISTMONK_FROM_EMAIL: process.env.LISTMONK_FROM_EMAIL
  }
};

module.exports = nextConfig; 

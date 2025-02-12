/** @type {import('next').NextConfig} */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const nextConfig = {
  typescript: {
    ignoreBuildErrors: process.env.NEXT_SKIP_TYPE_CHECK === '1',
  },
  eslint: {
    ignoreDuringBuilds: process.env.NEXT_SKIP_LINT === '1',
  },
  output: 'standalone',
  reactStrictMode: true,
  // Ensure we're not using HTTPS for localhost
  assetPrefix: process.env.NODE_ENV === 'production' 
    ? undefined 
    : 'http://localhost:2356',
  // Allow loading resources from localhost without HTTPS
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
        ],
      },
    ];
  },
  env: {
    MOVIE_OF_NIGHT_API_HOST: process.env.MOVIE_OF_NIGHT_API_HOST,
    MOVIE_OF_NIGHT_API_KEY: process.env.MOVIE_OF_NIGHT_API_KEY,
    NEWSLETTER_API_KEY: process.env.NEWSLETTER_API_KEY,
    PORT: process.env.PORT,
    SETUP_TOKEN: process.env.SETUP_TOKEN
  }
};

module.exports = nextConfig; 
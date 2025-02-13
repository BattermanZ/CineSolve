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
  // Configure asset prefix based on environment
  assetPrefix: process.env.NODE_ENV === 'production' 
    ? process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL 
    : undefined,
  // Allow loading resources from configured domains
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
  // Add base path configuration
  basePath: '',
  // Configure trailing slash
  trailingSlash: false,
  // Configure images
  images: {
    domains: ['*'],
  },
  env: {
    MOVIE_OF_NIGHT_API_HOST: process.env.MOVIE_OF_NIGHT_API_HOST || 'streaming-availability.p.rapidapi.com',
    MOVIE_OF_NIGHT_API_KEY: process.env.MOVIE_OF_NIGHT_API_KEY || 'dummy-key-for-build',
    NEWSLETTER_API_KEY: process.env.NEWSLETTER_API_KEY || 'dummy-key-for-build',
    PORT: process.env.PORT || '2356',
    SETUP_TOKEN: process.env.SETUP_TOKEN || 'dummy-token-for-build'
  }
};

module.exports = nextConfig; 
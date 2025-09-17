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
  outputFileTracingRoot: __dirname,
  reactStrictMode: true,
  poweredByHeader: false,
  
  // Security headers
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()'
          },
          {
            key: 'Server',
            value: ''
          }
        ]
      },
      {
        source: '/.well-known/security.txt',
        headers: [
          {
            key: 'Content-Type',
            value: 'text/plain'
          }
        ]
      }
    ];
  },
  
  // Configure images
  images: {
    domains: [
      'streaming-availability.p.rapidapi.com',
      'images.listmonk.io',
      'notion.so'
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      }
    ],
    minimumCacheTTL: 3600,
  },
  
  // Public runtime config (safe to expose)
  publicRuntimeConfig: {
    movieApiHost: process.env.MOVIE_OF_NIGHT_API_HOST,
  },
  
  // Server-only runtime config (not exposed to browser)
  serverRuntimeConfig: {
    movieApiKey: process.env.MOVIE_OF_NIGHT_API_KEY,
    newsletterApiKey: process.env.NEWSLETTER_API_KEY,
    setupToken: process.env.SETUP_TOKEN
  }
};

module.exports = nextConfig; 

/** @type {import('next').NextConfig} */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const nextConfig = {
  typescript: {
    ignoreBuildErrors: process.env.NEXT_SKIP_TYPE_CHECK === '1',
  },
  output: 'standalone',
  outputFileTracingRoot: __dirname,
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ['@prisma/adapter-libsql', '@libsql/client'],
  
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
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.movieofthenight.com',
      },
      {
        protocol: 'https',
        hostname: 'media.movieofthenight.com',
      },
      {
        protocol: 'https',
        hostname: 'www.movieofthenight.com',
      }
    ],
    minimumCacheTTL: 3600,
  }
};

module.exports = nextConfig; 

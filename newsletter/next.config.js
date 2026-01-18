/** @type {import('next').NextConfig} */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const nextConfig = {
  reactStrictMode: true,
  typescript: {
    ignoreBuildErrors: process.env.NEXT_SKIP_TYPE_CHECK === '1',
  },
  output: 'standalone',
  outputFileTracingRoot: __dirname,
};

module.exports = nextConfig; 

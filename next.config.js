/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack: (config) => {
    config.externals = [...config.externals, '@react-email/components'];
    return config;
  },
  images: {
    domains: ['www.notion.so'], // Add other domains as needed
  },
};

module.exports = nextConfig; 
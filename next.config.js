/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['image.tmdb.org'],
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Don't attempt to load node-specific modules on the client side
      config.resolve.fallback = {
        fs: false,
        path: false
      };
    }
    return config;
  }
}

module.exports = nextConfig 
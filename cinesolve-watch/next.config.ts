import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    // Explicitly load environment variables from root .env
    MOVIE_OF_NIGHT_API_HOST: process.env.MOVIE_OF_NIGHT_API_HOST,
    MOVIE_OF_NIGHT_API_KEY: process.env.MOVIE_OF_NIGHT_API_KEY,
  },
};

export default nextConfig;

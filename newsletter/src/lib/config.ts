// Configuration management
const getEnvVar = (key: string, required = true): string => {
  const value = process.env[key];
  if (required && !value) {
    throw new Error(`Environment variable ${key} is required`);
  }
  return value || '';
};

// Public URL for client-side use
export const PUBLIC_URL = getEnvVar('NEXT_PUBLIC_CINESOLVE_WATCH_URL');

// Server-side only variables
export const CINESOLVE_WATCH_URL = getEnvVar('CINESOLVE_WATCH_URL', true);
export const NEWSLETTER_API_KEY = getEnvVar('NEWSLETTER_API_KEY', true);

// Feature flags and other configuration
export const CONFIG = {
  maxNewslettersPerPage: 10,
  defaultLocale: 'en',
  apiTimeout: 10000, // 10 seconds
} as const; 
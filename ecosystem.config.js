module.exports = {
  apps: [
    {
      name: 'newsletter',
      cwd: '/app/newsletter',
      script: 'server.js',
      env: {
        NODE_ENV: 'production',
        PORT: 2355,
        HOSTNAME: '0.0.0.0',
        NEXT_PUBLIC_CINESOLVE_WATCH_URL: process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL,
        CINESOLVE_WATCH_URL: process.env.CINESOLVE_WATCH_URL,
        NEWSLETTER_API_KEY: process.env.NEWSLETTER_API_KEY
      }
    },
    {
      name: 'cinesolve-watch',
      cwd: '/app/cinesolve-watch',
      script: 'server.js',
      env: {
        NODE_ENV: 'production',
        PORT: 2356,
        HOSTNAME: '0.0.0.0',
        NEXT_PUBLIC_CINESOLVE_WATCH_URL: process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL,
        NEWSLETTER_API_KEY: process.env.NEWSLETTER_API_KEY,
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
        TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY
      }
    }
  ]
}; 
module.exports = {
  apps: [
    {
      name: 'newsletter',
      cwd: '/app/newsletter',
      script: '.next/standalone/newsletter/server.js',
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
      script: '.next/standalone/cinesolve-watch/server.js',
      env: {
        NODE_ENV: 'production',
        PORT: 2356,
        HOSTNAME: '0.0.0.0',
        NEXT_PUBLIC_CINESOLVE_WATCH_URL: process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL,
        NEWSLETTER_API_KEY: process.env.NEWSLETTER_API_KEY
      }
    }
  ]
}; 

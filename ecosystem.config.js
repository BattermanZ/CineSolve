module.exports = {
  apps: [
    {
      name: 'newsletter',
      cwd: '/app/newsletter',
      script: 'server.js',
      env: {
        NODE_ENV: 'production',
        PORT: 2355
      }
    },
    {
      name: 'cinesolve-watch',
      cwd: '/app/cinesolve-watch',
      script: 'server.js',
      env: {
        NODE_ENV: 'production',
        PORT: 2356
      }
    }
  ]
}; 
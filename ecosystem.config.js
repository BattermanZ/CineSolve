module.exports = {
  apps: [
    {
      name: 'newsletter',
      cwd: '/app/newsletter',
      script: 'dist/index.js',
      env: {
        NODE_ENV: 'production',
        PORT: 2355
      }
    },
    {
      name: 'cinesolve-watch',
      cwd: '/app/cinesolve-watch',
      script: 'node_modules/next/dist/bin/next',
      args: 'start',
      env: {
        NODE_ENV: 'production',
        PORT: 2356
      }
    }
  ]
}; 
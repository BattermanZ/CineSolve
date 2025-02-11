module.exports = {
  apps: [
    {
      name: 'newsletter',
      script: '/app/server.js',
      env: {
        NODE_ENV: 'production',
        PORT: 2355,
        HOSTNAME: '0.0.0.0'
      }
    },
    {
      name: 'cinesolve-watch',
      script: '/app/server.js',
      env: {
        NODE_ENV: 'production',
        PORT: 2356,
        HOSTNAME: '0.0.0.0'
      }
    }
  ]
}; 
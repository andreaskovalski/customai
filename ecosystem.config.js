const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

module.exports = {
  apps: [
    {
      name: 'customai-web',
      cwd: __dirname,
      script: npmCommand,
      args: 'run start',
      env: {
        NODE_ENV: 'production'
      },
      autorestart: true,
      watch: false,
      max_restarts: 10
    },
    {
      name: 'customai-bot',
      cwd: __dirname,
      script: npmCommand,
      args: 'run start:bot',
      env: {
        NODE_ENV: 'production'
      },
      autorestart: true,
      watch: false,
      max_restarts: 10
    }
  ]
};

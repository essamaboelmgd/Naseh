// pm2 process file. Run from the repository root: pm2 start ecosystem.config.cjs
// Settings come from server/.env (see server/.env.example), never from this file.
module.exports = {
  apps: [
    {
      name: 'naseh-web-push',
      cwd: '.',
      script: 'npm',
      args: 'run push:worker -w @naseh/server',
      interpreter: 'none',
      autorestart: true,
      env: { NODE_ENV: 'production' },
      time: true,
    },
    {
      name: 'naseh-api',
      cwd: './server',
      script: 'dist/main.js',
      node_args: '--env-file-if-exists=.env',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '512M',
      env: { NODE_ENV: 'production' },
      time: true,
    },
    {
      name: 'naseh-networth-snapshot',
      cwd: '.',
      script: 'npm',
      args: 'run networth:snapshot -w @naseh/server',
      interpreter: 'none',
      cron_restart: '10 0 * * *',
      autorestart: false,
      env: { NODE_ENV: 'production' },
      time: true,
    },
    {
      name: 'naseh-telegram-daily',
      cwd: '.',
      script: 'npm',
      args: 'run telegram:daily -w @naseh/server',
      interpreter: 'none',
      autorestart: true,
      env: { NODE_ENV: 'production' },
      time: true,
    },
  ],
};

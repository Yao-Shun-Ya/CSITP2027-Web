// pm2 进程定义（仅服务器使用；本地验证不挂 pm2）。
//
// instances 必须保持 1：SQLite 在 WAL 下只有一个写者，
// 多实例会出现写冲突与「database is locked」。内存限流也依赖单进程。
// 流量增长时的扩容路径是换 PostgreSQL，不是加实例。
module.exports = {
  apps: [
    {
      name: 'csitp2027-web',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3000',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      restart_delay: 4000,
      max_memory_restart: '512M',
      watch: false,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      out_file: 'logs/pm2-out.log',
      error_file: 'logs/pm2-error.log',
      env: {
        NODE_ENV: 'production',
        PORT: '3000',
      },
    },
  ],
};

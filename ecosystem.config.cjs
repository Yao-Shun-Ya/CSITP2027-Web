// pm2 进程定义（仅服务器使用；本地验证不挂 pm2）。
//
// instances 必须保持 1：SQLite 在 WAL 下只有一个写者，
// 多实例会出现写冲突与「database is locked」。内存限流也依赖单进程。
// 流量增长时的扩容路径是换 PostgreSQL，不是加实例。
//
// 监听地址（E-6）：生产只在 Caddy 后面（Caddyfile 反代 127.0.0.1:3000），
// 因此显式绑定 127.0.0.1，不监听所有网卡。局域网预览如需直连，请手动改为
// `-H 0.0.0.0`（并自行承担暴露风险），见 docs/DEPLOY.md。
//
// APP_RELEASE（E-3）：/api/health 用它标识「当前进程跑的是哪个 release」。
// deploy.sh 在 `pm2 start` 时通过环境变量传入；直接手动启动时退回本文件所在目录
// （Node 对软链取 realpath，所以经 current/ecosystem.config.cjs 加载时就是真实 release 路径）。
module.exports = {
  apps: [
    {
      name: 'csitp2027-web',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -H 127.0.0.1 -p 3000',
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
      // 注意：out_file / error_file 相对 cwd（即 release）解析；PM2 7.1.4 实测会在
      // releases/<ts>/logs/ 下自动建目录并写日志（不是固定 /opt/csitp2027/logs）。
      // 日志随 current 切换换目录，旧日志随旧 release 一起清理。logrotate 请匹配
      // /opt/csitp2027/releases/*/logs/pm2-*.log；若需长期留存，改为绝对路径
      // （如 /var/log/csitp2027/pm2-out.log）并预先建目录与授权（见 docs/DEPLOY.md）。
      out_file: 'logs/pm2-out.log',
      error_file: 'logs/pm2-error.log',
      env: {
        NODE_ENV: 'production',
        PORT: '3000',
        APP_RELEASE: process.env.APP_RELEASE || __dirname,
      },
    },
  ],
};

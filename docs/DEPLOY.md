# 部署手册

> 目标：把 `D:\CSITP2027\09_Web` 搬上服务器并跑起来。
> 本地**不挂 pm2**，本地只做验证；验证步骤见 `docs/LOCAL_VERIFY.md`。

---

## 一、服务器前置条件

| 项 | 要求 | 备注 |
|---|---|---|
| 系统 | Linux（x86_64） | 脚本按 bash 写；Windows 服务器需自行改写 |
| Node | ≥ 24.19 | `node --version` |
| pnpm | ≥ 11.7 | `corepack enable && corepack prepare pnpm@11.7.0 --activate` |
| Caddy | ≥ 2 | 自动 HTTPS |
| pm2 | ≥ 6 | `npm i -g pm2` |
| 端口 | 80 / 443 对公网开放 | Caddy 签证书需要 |
| 磁盘 | ≥ 10 GB | 发布包 + 素材 + 数据库备份 |

---

## 二、目录约定

```
/opt/csitp2027/
├── releases/<时间戳>/      # 每次发布一个独立目录（由 deploy.sh 创建）
├── current -> releases/…   # 软链，指向当前线上版本
└── shared/
    └── .env.local          # 环境变量，跨发布复用，不入库
```

数据库默认路径 `data/csitp2027.db`（相对 `current`）。**发布目录会被清理，但数据库不能丢**——所以必须把 `DATABASE_PATH` 指向 `shared` 之外的固定绝对路径，例如 `/var/lib/csitp2027/csitp2027.db`。

---

## 三、环境变量

在 `/opt/csitp2027/shared/.env.local` 写：

```bash
# 必填 —— 用下面两条命令各生成一个
#   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
SESSION_SECRET=<64 位 hex>
IP_SALT=<64 位 hex>

# 管理员口令。推荐存哈希而不是明文：
#   node -e "require('crypto').scrypt('你的口令','salt',64,{N:16384,r:8,p:1},(e,k)=>console.log('scrypt\$16384\$8\$1\$'+Buffer.from('salt').toString('hex')+'\$'+k.toString('hex')))"
ADMIN_PASSWORD_HASH=<scrypt$N$r$p$saltHex$hashHex>

# 站点地址：影响 sitemap / OG / canonical，必须与实际域名一致
NEXT_PUBLIC_SITE_URL=https://example.com

# 数据库：绝对路径，且不要放在 releases 里
DATABASE_PATH=/var/lib/csitp2027/csitp2027.db
DB_BACKUP_DIR=/var/lib/csitp2027/backups

PORT=3000
EVENT_RETENTION_DAYS=90
```

> **`SESSION_SECRET` 必须 ≥ 32 字符**，否则 `isSessionConfigured()` 返回 false，登录直接报「SESSION_SECRET 未配置」。
> **`NEXT_PUBLIC_SITE_URL` 写错会让 sitemap 与 OG 图全部指向错误域名**，且这个值在构建期被内联，改了必须重新构建。

---

## 四、首次部署

```bash
# 1. 准备目录
sudo mkdir -p /opt/csitp2027/{releases,shared} /var/lib/csitp2027/backups
sudo chown -R "$USER" /opt/csitp2027 /var/lib/csitp2027

# 2. 写环境变量（见第三节）
vim /opt/csitp2027/shared/.env.local

# 3. 克隆仓库到任意位置，仓库本身只是 deploy.sh 的来源
git clone <仓库地址> /opt/csitp2027/src
cd /opt/csitp2027/src

# 4. 部署
chmod +x deploy.sh
./deploy.sh

# 5. 配置 Caddy（把 example.com 换成真实域名）
sudo cp Caddyfile /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy

# 6. 开机自启
pm2 save
pm2 startup    # 按提示执行它输出的那条 sudo 命令
```

---

## 五、日常运维

### 发布

```bash
cd /opt/csitp2027/src
git pull
./deploy.sh
```

`deploy.sh` 做的事：拉 `origin/main` → 解到新发布目录 → `pnpm install --frozen-lockfile` → `pnpm build` → 切软链 → `pnpm db:migrate`（迁移前自动备份）→ `pm2 reload` → 健康检查；检查失败自动回滚。

### 回滚

```bash
./deploy.sh --rollback
```

回滚只改软链并重载进程，**不动数据库**。数据库迁移只向前，所以若回滚跨越了一次破坏性迁移，需要另行从备份恢复（见第七节）。

### 数据库备份

```bash
cd /opt/csitp2027/current
pnpm db:backup     # 手动
```

加 cron（每天 02:00 + 每次发布前由 deploy.sh 隐式触发）：

```cron
0 2 * * * cd /opt/csitp2027/current && /usr/bin/pnpm db:backup >> /var/log/csitp2027/backup.log 2>&1
30 3 * * * cd /opt/csitp2027/current && /usr/bin/pnpm db:prune  >> /var/log/csitp2027/prune.log  2>&1
```

`db:prune` 清理超过 `EVENT_RETENTION_DAYS` 的原始事件；`daily_stats` 永久保留。

> **SQLite 在 WAL 模式下不能直接 `cp` `.db`**：`-wal` / `-shm` 不一起拷会丢数据。必须用 `pnpm db:backup`（内部走 `db.backup()` 在线热备）。

### 恢复

```bash
cd /opt/csitp2027/current
pnpm db:restore -- /var/lib/csitp2027/backups/csitp2027-<时间戳>.db --yes
```

恢复前会先校验 `PRAGMA integrity_check`，并自动备份当前库。

### 日志

```bash
pm2 logs csitp2027-web --lines 200
pm2 flush                      # 清空
```

日志文件在 `logs/pm2-out.log` 与 `logs/pm2-error.log`。配 logrotate 避免撑爆磁盘。

---

## 六、监控与告警

| 手段 | 触发条件 | 动作 |
|---|---|---|
| Caddy 主动探活 | 每 30 秒探 `/api/health`，失败则不再转发 | 需人工介入 |
| pm2 `max_memory_restart` | 内存超 512M | 自动重启 |
| pm2 `max_restarts` | 15 分钟内重启超 10 次 | 停止重启，需人工介入 |
| 外部拨测 | `/api/health` 返回非 200 | 接入 UptimeRobot 免费档 |
| 磁盘水位 | 使用率 > 85% | 脚本告警 |

健康检查响应体：

```json
{ "status": "ok", "db": "ok", "migrations": 3, "uptimeSeconds": 3600, "version": "0.1.0" }
```

`status` 为 `degraded`（DB 不可用）时返回 **503**。

> 本项目**不做实验/算力监控**：站点与 GPU 任务无关，把算力状态塞进站点只会制造无关告警。

---

## 七、故障处置速查

| 症状 | 先查 | 处置 |
|---|---|---|
| 登录死循环 | `SESSION_SECRET` 是否 ≥32 字符；是否走 HTTPS | Secure Cookie 在 HTTP 下不发送，必须 HTTPS |
| `database is locked` | 是否误改成多实例 | `ecosystem.config.cjs` 的 `instances` 必须是 1 |
| 页面 500 | `pm2 logs` | 若伴随迁移失败，先 `db:restore` 再回滚代码 |
| 埋点不计数 | `/api/track` 是否被反代缓存 | 该端点返回 `Cache-Control: no-store` |
| SSE 在线数不动 | 反代是否缓冲 | 确认 Caddy 里 `@sse` 段生效 |
| 静态资源 404 | `public/` 是否随发布上传 | `public/` 在仓库内，确认 `git archive` 包含 |
| 字体回退 | 构建期能否访问 Google Fonts | 见 `docs/LOCAL_VERIFY.md` 的字体说明 |

---

## 八、不可改的约束

1. **pm2 `instances: 1`**。SQLite 单写者，多实例必然写冲突。扩容路径是换 PostgreSQL，不是加实例。
2. **生产必须 HTTPS**。否则 Secure Cookie 不发送，管理员永远登录不上。
3. **`public/figures/` 与 `public/data/` 的文件名不能改**。`content/figures.json` 与 `content/datasets.json` 按路径引用它们，改名会让图表与数据表全部 404；`pnpm assets:check` 会报错。
4. **数据库迁移只向前**。回滚代码不等于回滚数据。
5. **不要用 `git push --force` 到 main**。`deploy.sh` 从 `origin/main` 取内容，force push 会让线上与历史发布对不上。

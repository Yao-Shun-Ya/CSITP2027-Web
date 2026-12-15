# 部署手册

> 目标：把 `D:\CSITP2027\09_Web` 搬上服务器并跑起来。
> 本地运行**不挂 pm2**（`pnpm start` 直接起）；验证步骤见 `docs/LOCAL_VERIFY.md`。2026-12-15 的 PM2 发布/回滚预演是一次性、隔离的临时演练（临时端口/临时目录/私有 `PM2_HOME`），不改变本地运行方式，也不在项目依赖里加 pm2。
>
> 版本口径：2026-12-15。本轮按 E-3/E-4/E-6/E-8/E-9/E-10/E-11 修过发布、回滚、恢复、监听、XFF、健康检查、CSP 与缓存。
>
> **预演状态（2026-12-15）**：已用**真实 PM2 7.1.4 + 真实 Next 16.2.3** 在 Windows 隔离环境完成「首次发布 → 切到新 release → 手动回滚 → 健康失败自动回滚 → 迁移失败 → 清理」预演（临时端口 3101、私有 `PM2_HOME`、临时库；未碰 3000 上的生产实例），并据此修复了 `deploy.sh` 的两处回滚/清理缺陷（见第十节 10.1 与 `_review_20261214/ops-r5/REPORT.md`）。**仍未在 Linux 服务器实跑**：`git fetch/archive`、`pnpm install/build`、真实软链、`pm2 startup/save` 重启恢复、Caddy/TLS 与真实库仍是首跑项，见 10.2。

---

## 一、服务器前置条件

| 项 | 要求 | 备注 |
|---|---|---|
| 系统 | Linux（x86_64） | 脚本按 bash 写；Windows 服务器需自行改写 |
| Node | ≥ 24.19 | `node --version`；`deploy.sh` 的健康检查也依赖 `node` 与 `curl` |
| pnpm | ≥ 11.7 | `corepack enable && corepack prepare pnpm@11.7.0 --activate` |
| Caddy | ≥ 2 | 自动 HTTPS |
| pm2 | ≥ 6（本轮按 7.1.4 源码核对语义） | `npm i -g pm2` |
| 端口 | **80 / 443 对公网开放；3000 只监听 127.0.0.1** | Caddy 反代 `127.0.0.1:3000`；安全组/防火墙不要放行 3000 |
| 磁盘 | ≥ 10 GB | 发布包 + 素材 + 数据库备份 |

> **不要把 3000 暴露到公网**：`ecosystem.config.cjs` 与 `package.json` 的 `start` 都已显式 `-H 127.0.0.1 -p 3000`。
> 局域网预览需要直连时，**显式**改成 `-H 0.0.0.0`（例如 `pnpm exec next start -H 0.0.0.0 -p 3000`，或临时改 `ecosystem.config.cjs` 的 `args`），并确认只在可信内网、且**不要**设 `TRUST_PROXY=1`（直连没有可信代理，`X-Forwarded-For` 可被伪造）；预览完改回 `127.0.0.1`。

---

## 二、目录约定

```
/opt/csitp2027/
├── releases/<时间戳>/          # 每次发布一个独立目录（由 deploy.sh 创建）
├── releases/<时间戳>.failed/   # 发布失败并被自动回滚后保留的现场（不参与清理/回滚选择）
├── current -> releases/…       # 软链，指向当前线上版本
└── shared/
    └── .env.local              # 环境变量，跨发布复用，不入库
/var/lib/csitp2027/
├── csitp2027.db                # 数据库（绝对路径，必须不在 releases/ 下）
├── csitp2027.db.broken-<ts>    # 恢复时移走的坏库/旧库（连同 -wal/-shm；取证用，确认无用后手删）
└── backups/                    # 备份（绝对路径，必须不在 releases/ 下）
/var/log/csitp2027/             # cron 备份/清理日志（首次部署先 mkdir）
```

数据库默认路径 `data/csitp2027.db`（相对 `current`）。**发布目录会被清理，但数据库不能丢**——所以必须把 `DATABASE_PATH` 指向 `releases` 之外的固定绝对路径，例如 `/var/lib/csitp2027/csitp2027.db`。
`deploy.sh` 现在会**预检** `shared/.env.local`：`DATABASE_PATH` 与 `DB_BACKUP_DIR` 不是绝对路径、或落在 `releases/` / `current/` 下时**直接拒绝发布**——相对路径会让每个 release 各自新建空库，旧数据留在旧 release 里、最迟第 6 次发布被清理。

---

## 三、环境变量

在 `/opt/csitp2027/shared/.env.local` 写：

```bash
# 必填 —— 用下面两条命令各生成一个
#   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
SESSION_SECRET=<64 位 hex>
IP_SALT=<64 位 hex>

# 管理员口令。推荐存哈希而不是明文：
#   node -e "require('crypto').scrypt('你的口令','salt',64,{N:16384,r:8,p:1},(e,k)=>console.log('scrypt$16384$8$1$'+Buffer.from('salt').toString('hex')+'$'+k.toString('hex')))"
ADMIN_PASSWORD_HASH=<scrypt$N$r$p$saltHex$hashHex>

# 站点地址：影响 sitemap / OG / canonical，必须与实际域名一致
NEXT_PUBLIC_SITE_URL=https://example.com

# 数据库与备份：必须是绝对路径，且不要放在 releases/ 下（deploy.sh 会拒绝相对路径）
DATABASE_PATH=/var/lib/csitp2027/csitp2027.db
DB_BACKUP_DIR=/var/lib/csitp2027/backups

# 反代信任边界（E-6）：生产在 Caddy 后必须设为 1
TRUST_PROXY=1

PORT=3000
EVENT_RETENTION_DAYS=90
```

> **`SESSION_SECRET` 必须 ≥ 32 字符**，否则 `isSessionConfigured()` 返回 false，登录直接报「SESSION_SECRET 未配置」。
> **`NEXT_PUBLIC_SITE_URL` 写错会让 sitemap 与 OG 图全部指向错误域名**，且这个值在构建期被内联，改了必须重新构建。
> **`TRUST_PROXY=1` 的含义与前提**：只有请求确实经过 Caddy（且 3000 已绑 `127.0.0.1`）时，才信任 `X-Forwarded-For` 的最后一段作为客户端 IP（Caddy 会把实际对端地址追加到列表末尾）。不设或设为 `0` 时，应用**完全忽略** `X-Forwarded-For`/`X-Real-IP`，所有直连来源共用一个限流桶（本地开发/直连应保持不设）。生产忘记设的后果：所有访客共用 presence 10 次/分钟、track 60 次/分钟、登录 5 次/15 分钟的桶——不会被打穿，但正常用户会互相挤占；`deploy.sh` 会对此打印警告。
> **`APP_RELEASE`** 不需要手写：`deploy.sh` 在 `pm2 start` 时注入；`ecosystem.config.cjs` 也会兜底为 release 真实路径。`/api/health` 的 `release` 字段来自它，`deploy.sh` 的健康检查会比对它是否等于当前 release。

---

## 四、首次部署

```bash
# 1. 准备目录（注意：/var/log/csitp2027 也要建，否则备份 cron 重定向失败、备份不会执行）
sudo mkdir -p /opt/csitp2027/{releases,shared} /var/lib/csitp2027/backups /var/log/csitp2027
sudo chown -R "$USER" /opt/csitp2027 /var/lib/csitp2027 /var/log/csitp2027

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

部署后自检（三件事都要过）：

```bash
# 1) 3000 只监听回环，不监听所有网卡
ss -ltnp | grep ':3000'            # 期望 127.0.0.1:3000，不是 0.0.0.0:3000 / [::]:3000
# 2) 从服务器外访问 3000 必须超时/拒绝（用另一台机器或安全组验证）
# 3) 健康检查带 release 且 dbWritable=true
curl -fsS http://127.0.0.1:3000/api/health
# 4) 登录页 200
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/login
```

---

## 五、日常运维

### 发布

```bash
cd /opt/csitp2027/src
git pull
./deploy.sh
```

`deploy.sh` 做的事：

1. 预检 `shared/.env.local`（`DATABASE_PATH`/`DB_BACKUP_DIR` 绝对路径且不在 `releases/` 下；`TRUST_PROXY` 未设时告警）；
2. 拉 `origin/main` → 解到新发布目录 → `pnpm install --frozen-lockfile` → `pnpm build`；
3. 记录切换前 `current` 的真实指向（用于失败回滚）→ 切 `current` 软链；
4. `pnpm db:migrate`（迁移前自动备份；**迁移失败则把失败目录改名为 `<release>.failed` 保留现场并中止**：有上一个 release 就恢复软链，首次发布则移除悬空 `current`；此时进程未重启，仍跑旧版）；
5. **`pm2 delete` + `APP_RELEASE=<release> pm2 start current/ecosystem.config.cjs`**（原因见下方「PM2 语义」）；
6. 健康检查轮询最多 60 秒：必须 HTTP 200 且响应体 `status=ok`、`db=ok`、`dbWritable=true`、`release` 精确等于本次 release；通过后 `pm2 save`；
7. 失败则把失败发布改名 `<release>.failed` 保留现场，自动切回上一个 release 并重启 + 再做健康检查；回滚后仍失败会打印人工介入提示；**本次发布以退出码 1 结束**；
8. 清理旧发布（只保留最近 `KEEP_RELEASES=5` 个**成功**发布；`*.failed` 既不计入保留数量、也不被清理、也不会被 `--rollback` 选中——2026-12-15 预演中修复，见 10.1）。

> **PM2 语义（为什么不是 `pm2 reload` / `pm2 startOrReload`）**——按 pm2 7.1.4 源码核对：
> - `pm2 reload <name>` 按进程表里已保存的执行路径与 cwd 重启，不重读 ecosystem；`--update-env` 只刷新环境变量。切了 `current` 软链后新 release 不会生效。
> - `pm2 startOrReload <ecosystem>`（以及 `pm2 start <ecosystem>` 对已存在应用）走 `lib/API.js` 的 `_startJson()` → `_operate()` → `Utility.extendExtraConfig()`：把新 ecosystem 里的 `cwd`、`args` 等字段合并进 `pm2_env`，但 `lib/God/ForkMode.js` 真正用来 spawn 的是 `pm2_env.pm_cwd` 与 `pm2_env.pm_exec_path`；这两个字段只在「应用不存在 → `startApps()` → `Common.resolveAppAttributes()` → `prepareAppConf()`」时计算。所以对已存在的进程，`startOrReload` 仍会跑旧 release 的 `next` 与旧 cwd，回滚同理无效。
> - 因此脚本先 `pm2 delete` 再 `pm2 start current/ecosystem.config.cjs`，让 PM2 重新解析 `cwd: __dirname`（Node 对软链取 realpath → 新 release）与 `pm_exec_path`。代价是 delete→start 之间有几秒重启窗口（fork 模式 reload 本来也不是零停机）。
> - **实测（2026-12-15，真实 PM2 7.1.4 + Next 16.2.3，隔离端口 3101，见 10.1）**：
>   - 切 `current` 后**不 delete**，直接 `APP_RELEASE=<B> pm2 start current/ecosystem.config.cjs --update-env`：PM2 只重启进程（`restart_time` +1，PID 变化），`pm_cwd` / `pm_exec_path` **仍是 A**；`/api/health` 的 `version`（运行时从 `process.cwd()/content` 读取）仍是 A，但 `release` 已变成 B（env 被合并进旧进程）。即**旧进程的 `release` 字段会“说谎”**：如果只靠 `release` 比对，`startOrReload`/`start` 路径甚至可能「假通过」。
>   - 用脚本的 `pm2 delete` + `APP_RELEASE=<B> pm2 start current/ecosystem.config.cjs --update-env`：`pm_cwd`、`pm_exec_path`、`release` 与从 cwd 读取的 `version` 全部切到 B，旧 PID 消失，仅 `127.0.0.1:3101` 一个监听。
>   - 结论：E-3 的语义与脚本做法经实测成立；`delete` + `start` 是切换 release 的**必需步骤**，不是可选项。排查「发布后仍是旧版」时不要只看 `release`，要看 `pm2 jlist` 的 `pm_cwd`（以及页面/`version` 这类随 cwd 变化的内容）。
> - 健康检查比对 `release` 能防「旧进程 env 未更新」，但**不能单独防「env 更新而 cwd 未切」**（见上）；`pm2 delete` + `start` 保证 cwd 会重算，`release` 比对是第二道校验，`pm_cwd`/页面内容是最终复核依据。

### 回滚

```bash
./deploy.sh --rollback
```

选择规则：在 `releases/<数字时间戳>/` 里**显式排除 `*.failed`**，再取**时间戳严格早于当前 release** 的最近一个；切软链 → `pm2 delete` + `pm2 start` 旧 release → 健康检查比对旧 `release` → 成功后 `pm2 save`。不会「回滚」到比当前更新的目录：发布失败并自动回滚后，`releases/` 里可能还留着比当前新的历史版本或 `.failed` 现场，按时间戳向后取才是真正的回滚。若当前已是最早的 release，会提示「没有更早的可回滚发布」。首次发布失败（没有上一个 release）时会移除悬空的 `current` 软链。

> **2026-12-15 预演发现并修复的缺陷**：原实现只按「时间戳早于当前」过滤，而 glob `[0-9]*/` 同时匹配 `<ts>.failed/`。当「发布失败（自动回滚）→ 修复后再成功发布」后，`.failed` 会夹在当前 release 与上一个可用 release 之间，`--rollback` 会**误把失败的 `.failed` 当成上一版**（预演中实测：回滚到 `.failed` 后健康检查失败、退出码 1，且 `current` 被留在 `.failed` 上）。现在 `rollback()` 显式跳过 `*.failed`；清理也只统计/删除成功发布。迁移失败的目录同样改名 `.failed`，不会以普通时间戳目录混进回滚候选。

回滚**不动数据库**。数据库迁移只向前，所以若回滚跨越了一次破坏性迁移，需要另行从备份恢复（见第五节「恢复」）。

### 数据库备份

```bash
cd /opt/csitp2027/current
pnpm db:backup     # 手动
```

加 cron（每天 02:00 备份、03:30 清理；**先确保 `/var/log/csitp2027` 存在**）：

```bash
mkdir -p /var/log/csitp2027
```

```cron
0 2 * * * cd /opt/csitp2027/current && /usr/bin/pnpm db:backup >> /var/log/csitp2027/backup.log 2>&1
30 3 * * * cd /opt/csitp2027/current && /usr/bin/pnpm db:prune  >> /var/log/csitp2027/prune.log  2>&1
```

`db:prune` 清理超过 `EVENT_RETENTION_DAYS` 的原始事件；`daily_stats` 永久保留。

> **SQLite 在 WAL 模式下不能直接 `cp` `.db`**：`-wal` / `-shm` 不一起拷会丢数据。必须用 `pnpm db:backup`（内部走 `db.backup()` 在线热备）。
> 另：旧版文档说「每次发布前由 deploy.sh 隐式触发备份」不准确——`deploy.sh` 只在 `db:migrate` 有 pending 迁移时备份；无迁移的发布不会产生备份。需要每次发布都备份时，在发布前手动跑一次 `pnpm db:backup` 或依赖每日 cron。

### 恢复

**恢复必须离线**：先停服务，再恢复，最后启动并冒烟。`restore-db.ts` 会检测 pm2 里 `csitp2027-web` 是否 `online`，在线时拒绝执行（除非显式 `--allow-online`，不推荐）。

```bash
# 1) 停服务（强制离线；脚本也会检查 pm2 在线状态并拒绝）
pm2 stop csitp2027-web

# 2) 确认备份文件存在（并记下路径）
ls -lh /var/lib/csitp2027/backups/

# 3) 恢复（--file 必填；`--` 用于把参数传给 pnpm 脚本）
cd /opt/csitp2027/current
pnpm db:restore -- --file /var/lib/csitp2027/backups/csitp2027-<时间戳>.db --yes

# 4) 启动并冒烟
APP_RELEASE=/opt/csitp2027/current pm2 start /opt/csitp2027/current/ecosystem.config.cjs --update-env
curl -fsS http://127.0.0.1:3000/api/health
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/login
```

`restore-db.ts` 的行为（E-4）：

1. **参数校验**：只认 `--file <backup.db>`（或 `--file=<path>`）、`--yes`、`--allow-online`、`--help`；旧文档写法 `pnpm db:restore -- <backup> --yes` 会提示改用 `--file`，不会静默做错事。
2. **先校验备份**：只读打开备份并跑 `PRAGMA integrity_check`；备份损坏/为空/不是 SQLite 文件时直接中止，**不会覆盖当前库**。
3. **安全备份当前库（失败不阻塞）**：尝试 `db.backup()`；若当前库已损坏打不开，或备份目录不可写，会打印警告并跳过安全备份，继续恢复（坏库场景下恢复仍能进行）。
4. **旧库连同 WAL/SHM 一起移走**：旧库改名为 `csitp2027.db.broken-<ts>`（安全备份成功时为 `.replaced-<ts>`），`-wal`、`-shm` 一起改名到同后缀——**绝不能把旧 WAL 留在新库旁边**，否则 SQLite 会把旧 WAL 帧重放到恢复后的库上；改名而不是删除，保留取证/人工修复的可能。确认恢复无误后再手动清理这些文件。
5. **原子替换**：备份先复制到同目录临时文件 + `fsync`，再 `rename` 到目标路径；随后清理目标旁的 `-wal`/`-shm`（正常应不存在），并对恢复后的库再跑一次 `integrity_check`。
6. **不自动启动服务**：恢复完成后按上方第 4 步启动并冒烟；首次启动后 SQLite 会自行创建新的 `-wal`/`-shm`。

> 演练建议（上线前/每季度）：用临时 `DATABASE_PATH` 做 `backup → 破坏/删除 → restore → 校验行数`，不要拿生产库练手。当前仓库未内置 `db:drill` 脚本，可按上述步骤在临时目录手工演练。

### 日志

```bash
pm2 logs csitp2027-web --lines 200
pm2 flush                      # 清空
```

日志文件在 `logs/pm2-out.log` 与 `logs/pm2-error.log`。配 logrotate 避免撑爆磁盘（例如 `/etc/logrotate.d/csitp2027` 对 `logs/pm2-*.log` 做 `daily rotate 14 compress`）。

---

## 六、监控与告警

| 手段 | 触发条件 | 动作 |
|---|---|---|
| Caddy 主动探活 | 每 30 秒探 `/api/health`，非 2xx 视为不健康、不再转发 | 需人工介入 |
| pm2 `max_memory_restart` | 内存超 512M | 自动重启 |
| pm2 `max_restarts` | 连续快速崩溃重启超 10 次（按不稳定重启计数） | 停止自动重启，需人工介入 |
| 外部拨测 | `/api/health` 返回非 200 | 接入 UptimeRobot 免费档 |
| 磁盘水位 | 使用率 > 85% | 脚本告警 |
| 备份年龄 | 最近备份超过 26 小时 | 人工/脚本告警（cron 是否真的执行过） |

健康检查响应体（200，`status=ok` 时必须同时满足 `db=ok` 且 `dbWritable=true`）：

```json
{
  "status": "ok",
  "db": "ok",
  "dbWritable": true,
  "checks": { "read": true, "integrity": true, "writeLock": true, "writeFile": true },
  "migrations": 3,
  "uptimeSeconds": 3600,
  "version": "0.1.0",
  "release": "/opt/csitp2027/releases/20261215-030000"
}
```

`status` 为 `degraded` 时返回 **503**。`/api/health` 不只做 SELECT（E-8）：

- `checks.read`：`SELECT 1` 与 `schema_migrations` 可读；
- `checks.integrity`：`PRAGMA quick_check(1)` 通过（库结构/页未损坏）；
- `checks.writeLock`：用独立短超时连接执行 `BEGIN IMMEDIATE` → `ROLLBACK`（只验证能拿到写锁，不写任何行；`SQLITE_BUSY`/`SQLITE_LOCKED` 说明有别的写者在写，仍算可写）；
- `checks.writeFile`：在数据库同目录写临时文件 + `fsync` + 删除（磁盘满、目录只读、无权限会失败）；
- 以上任一项失败 → 503，并在 stderr 打一行 `[health] degraded: ...` 供 pm2 日志检索。

**不引起写入膨胀**：正常探活（Caddy 每 30 秒 + 外部拨测）不向业务库写任何行、不产生 WAL 帧，只在数据库目录短暂创建并删除一个探针文件；探针用独立连接与 250ms 超时，不占业务连接的 `busy_timeout`，也不会因正常写入而误报。

> `release` 是发布版本凭据（来自 `APP_RELEASE`）；`version` 是 `content/site.json` 的站点版本（长期为 `0.1.0`），不能用来区分 release。
>
> 本项目**不做实验/算力监控**：站点与 GPU 任务无关，把算力状态塞进站点只会制造无关告警。

---

## 七、故障处置速查

| 症状 | 先查 | 处置 |
|---|---|---|
| 登录死循环 | `SESSION_SECRET` 是否 ≥32 字符；是否走 HTTPS | Secure Cookie 在 HTTP 下不发送，必须 HTTPS |
| `database is locked` | 是否误改成多实例 | `ecosystem.config.cjs` 的 `instances` 必须是 1 |
| 页面 500 | `pm2 logs` | 若伴随迁移失败，先按「恢复」离线恢复备份，再 `./deploy.sh --rollback` 回滚代码 |
| 发布后还是旧版 / 回滚无效 | `curl /api/health` 的 `release`；`pm2 jlist` 的 `pm2_env.pm_cwd` | 确认用 `pm2 delete` + `pm2 start current/ecosystem.config.cjs`；不要用 `pm2 reload <name>` 切换 release |
| 发布健康检查失败 | 响应体 `checks` 哪项为 false；`pm2 logs` | 自动回滚应已生效；失败现场在 `/opt/csitp2027/releases/<ts>.failed/`；修复后重新发布 |
| `--rollback` 回滚后仍失败 / `current` 指向 `.failed` | `readlink -f current`、`ls -1dt /opt/csitp2027/releases/` | 2026-12-15 已修：`--rollback` 显式跳过 `*.failed`。若在旧脚本上遇到：手动把 `current` 切回上一个成功 release，再 `pm2 delete csitp2027-web` + `APP_RELEASE=<旧 release> pm2 start current/ecosystem.config.cjs --update-env`，健康通过后 `pm2 save` |
| `.failed` 现场被清理 / 健康旧 release 被删 | `ls -1dt /opt/csitp2027/releases/` | 2026-12-15 已修：`*.failed` 不计入 `KEEP_RELEASES`、不参与清理。旧脚本的 `[0-9]*/` 会把 `.failed` 算进保留数，可能删掉它或挤掉一个健康版本 |
| 日志找不到 / logrotate 不生效 | `pm2 jlist` 的 `pm2_env.pm_out_log_path` | `out_file`/`error_file` 相对 cwd 解析 → 实测在 `releases/<ts>/logs/pm2-*.log`，随发布换目录、旧日志随旧 release 清理；logrotate 需匹配 `releases/*/logs/pm2-*.log`，长期留存请改 `out_file` 为绝对路径并预建目录/授权 |
| 恢复脚本提示应用在线 | `pm2 jlist` | `pm2 stop csitp2027-web` 后再跑；不要用 `--allow-online` 硬上 |
| 恢复后数据仍是旧的/报 malformed | 恢复时是否停服务；旧 `-wal`/`-shm` 是否还在库旁边 | 停服务 → 从备份重跑恢复；脚本会把旧库与 WAL/SHM 一起移到 `.broken-<ts>` |
| 埋点不计数 | `/api/track` 是否被反代缓存；是否 413 | 该端点返回 `Cache-Control: no-store`；请求体上限 8 KB |
| SSE 在线数不动 | 反代是否缓冲 | 确认 Caddy 里 `@sse` 段生效 |
| 静态资源 404 | `public/` 是否随发布上传 | `public/` 在仓库内，确认 `git archive` 包含 |
| 字体回退 | 构建期能否访问 Google Fonts | 见 `docs/LOCAL_VERIFY.md` 的字体说明 |
| 页面脚本被 CSP 拦 / 主题失效 | 响应头 `Content-Security-Policy` 是否带 nonce；`x-nonce` 是否传到 layout | 见第九节；不要把 nonce 策略改回静态 `unsafe-inline` 了事 |
| 换图后访客仍看到旧图 | 响应头 `Cache-Control` / Caddy 是否还给 `/figures/*` 打 `immutable` | 见第九节：`/figures/*` 应为 7 天 + ETag，`manifest.json` 为 `no-cache` |

---

## 八、不可改的约束

1. **pm2 `instances: 1`**。SQLite 单写者，多实例必然写冲突。扩容路径是换 PostgreSQL，不是加实例。
2. **生产必须 HTTPS**。否则 Secure Cookie 不发送，管理员永远登录不上。
3. **`public/figures/` 与 `public/data/` 的文件名不能改**。`content/figures.json` 与 `content/datasets.json` 按路径引用它们，改名会让图表与数据表全部 404；`pnpm assets:check` 会报错。因此这些素材用「7 天 + ETag 重新验证」而不是 `immutable`（见第九节）。
4. **数据库迁移只向前**。回滚代码不等于回滚数据。
5. **不要用 `git push --force` 到 main**。`deploy.sh` 从 `origin/main` 取内容，force push 会让线上与历史发布对不上。
6. **3000 只绑 `127.0.0.1`、且生产只在 Caddy 后设 `TRUST_PROXY=1`**。两者必须同时成立：只绑回环但没设 `TRUST_PROXY=1` → 全站共用限流桶；设了 `TRUST_PROXY=1` 却把 3000 暴露公网 → 直连可伪造 `X-Forwarded-For` 绕过限流。
7. **CSP nonce 必须由 `proxy.ts` 逐请求下发**。页面 CSP 不在 `next.config.ts` 里；新增手写内联脚本必须带 `nonce`（见第九节）。

---

## 九、安全与缓存口径（E-10 / E-11）

### 9.1 CSP（E-10）

- **页面 CSP 由 `proxy.ts` 逐请求生成**，生产策略：

  ```text
  default-src 'self'; script-src 'self' 'nonce-<随机>'; style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:;
  frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'
  ```

  生产**没有** `'unsafe-inline'` 与 `'unsafe-eval'`；`next dev`（Turbopack）在 `script-src` 额外保留 `'unsafe-eval'`。
- **为什么生产没有 `'strict-dynamic'`**（与 Next 文档示例的差异，已实测）：按 CSP3 规范，`'strict-dynamic'` 会放行**任何非 parser-inserted 脚本**，包括 `document.createElement('script')` 注入的内联脚本——实测在带 nonce 的页面上该脚本会执行且不产生 violation；Next 生产 chunk 全部来自同源 `/_next/static/*`，由 `'self'` 放行即可（首屏水合、客户端路由、主题切换、对话框均已实测正常）。去掉后动态插入的内联脚本同样被拦；若将来引入 CDN/第三方脚本需要动态加载，再评估加回或单列来源。
- **为什么在 proxy**：Next 只从**请求头** `Content-Security-Policy` 提取 nonce，再给自己注入的 RSC/flight 内联脚本与构建脚本补 `nonce`（`next/dist/server/app-render` 的 `getScriptNonceFromHeader()`）；`next.config.ts` 的 `headers()` 只能写响应头，不能给 Next 脚本补 nonce，所以 CSP 从 `next.config.ts` 移到了 `proxy.ts`。
- **根 layout**：`app/layout.tsx` 通过 `headers().get('x-nonce')` 取 nonce，`THEME_INIT` 与 3 个 JSON-LD `<script>` 都带同一 nonce。**新增手写内联 `<script>` 必须同样带 nonce**，否则会被 nonce 策略拦截（主题初始化被拦会闪白/暗色失效）。
- **JSON-LD 数据块**：`news/[slug]`、`team`、`Breadcrumbs` 的 `application/ld+json` 是数据块（不执行），Chromium 实测不会因缺 nonce 触发 CSP 拦截，因此保持原样；`layout.tsx` 里的 3 个则按统一口径带 nonce。
- **不参与 nonce 的路径**：`/api/*`、`/_next/*`、`/figures/*`（素材，`/figures` 页面本身参与）、`/papers/*`、`/data/*`、带扩展名的静态/元数据路由（`sitemap.xml`、`robots.txt`、`manifest.webmanifest`、`favicon.ico`、`apple-icon.png`、`icon.svg` 等）。这些响应不带 CSP。
- **限制/后续**：`frame-ancestors` 不能靠 meta 下发，未来若引入 CDN/边缘缓存 HTML，需要保留每请求 nonce 或改用 hash；当前 HTML 本来就是 `private, no-store`（读 locale cookie），没有额外缓存损失。浏览器兼容：CSP2 及以上；旧浏览器忽略 nonce 时会把 `'self'` 当唯一脚本源（站点自身脚本仍可跑，只是内联主题脚本不执行，水合后由 `ThemeToggle` 的 effect 兜底）。

- **`next dev` 实测（2026-12-15，隔离副本 `next dev -p 3011` + Edge 159 CDP，见任务 B）**：CSP 本身**不坏开发体验**——`script-src 'self' 'nonce-…' 'unsafe-eval'`；`/`、`/figures`、`/login` 直接加载与客户端路由均 **0 条 CSP violation**；HMR websocket（`ws://127.0.0.1:3011/_next/webpack-hmr`）正常连接、无 `connect-src` 拦截、`[HMR] connected`；`eval` 放行、动态插入的无 nonce 内联脚本仍被拦；主题切换（system→dark）、暗色刷新保持、导览对话框、客户端路由、登录口令显隐均正常。**但有一个 dev-only 控制台报错**：React 开发构建在 hydration 时对 layout 的 4 个带 nonce 内联脚本（`THEME_INIT` + 3 个 JSON-LD）报 `A tree hydrated but some attributes ...`——浏览器在 hydration 前隐藏 `nonce` 属性（DOM 读回 `nonce=""`，服务端 HTML 实际带有效 nonce），客户端 props 是真实 nonce；生产构建控制台无此报错、0 条 CSP violation，功能不受影响。**可选最小修法（已在临时副本验证，仓库 `proxy.ts` 未改）**：dev 分支不生成 nonce / 不下发 `x-nonce`，`script-src` 用 `'self' 'unsafe-inline' 'unsafe-eval'`（生产分支保持 `'self' 'nonce-…'` 不变）；验证后 home 的 hydration 报错消失（动态内联脚本在 dev 下不再被拦，只影响开发期）。若想保留 dev 的 nonce 拦截，则需改 `app/layout.tsx`：把 `THEME_INIT` 改为同源静态脚本（如 `/theme-init.js`，由 `'self'` 放行）、3 个 JSON-LD 数据块去掉 nonce（或给这 4 个 `<script>` 加 `suppressHydrationWarning`）。详见 `_review_20261214/ops-r5/REPORT.md` 任务 B。

**验证（本地/预发）**：`node _review_20261214\audit-eng\csp-test.mjs`（或任意 CDP/Playwright 注入）应看到 `eval('1')` 与动态内联 `<script>`/`onclick` 均被拦、`securitypolicyviolation` 有记录；同时手测：切暗色 → 刷新后仍为暗色、控制台 0 条 CSP violation、`/`、`/figures`、`/login`、`/admin` 正常、对话框/表单可用。dev 下的 nonce hydration 报错与修法见上一段（`_review_20261214/ops-r5/dev-csp-test.mjs` 可复跑）。

### 9.2 缓存（E-11）

| 路径 | `Cache-Control` | 说明 |
|---|---|---|
| `/_next/static/*` | `public, max-age=31536000, immutable` | 构建产物，文件名带内容哈希；Caddy 也保持 `immutable` |
| `/figures/*`（图片/PDF 等） | `public, max-age=604800` | 7 天 + `Last-Modified` 重新验证（实测 Next 只认 `If-Modified-Since`，`If-None-Match` 仍 200）；文件名不带内容哈希，**不能 immutable** |
| `/figures/manifest.json` | `no-cache` | 清单每次重新验证（未变可 304） |
| `/data/*` | `public, max-age=604800` | 同 `/figures/*` |
| `/data/manifest.json` | `no-cache` | 同 `/figures/manifest.json` |
| `/papers/*` | `public, max-age=86400` + `X-Robots-Tag: noindex` | 论文 PDF |
| `/api/og` | `public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800` | 同参数 URL 1 小时浏览器缓存 / 24 小时共享缓存；按 IP 令牌桶限流（突发 60、持续 1 次/秒），超限 429 + `Retry-After`；不设 ETag（避免 OG 样式升级后旧图长期 304） |
| HTML 页面 | `private, no-cache, no-store, max-age=0, must-revalidate` | 读 locale 等 cookie，动态渲染，**不缓存**；确认没有被打上 `immutable` |
| 其它 `/api/*` | 各路由自带（track/presence/health 为 `no-store`） | Caddy 不额外缓存 `/api/*` |

`next.config.ts` 里 `/figures/manifest.json`、`/data/manifest.json` 的规则排在泛匹配之后：Next 的 headers 按配置顺序应用、后者覆盖前者（`resolve-routes.js` 的 `handleRoute` 对同名 key 直接赋值）。**`Caddyfile` 必须与上表一致**：`/_next/static/*` 才 `immutable`；`/figures/*`、`/data/*` 为 7 天；两个 `manifest.json` 为 `no-cache`。若 Caddy 仍给 `/figures/*` 打 `immutable`，Caddy 的响应头会与 Next 的 7 天头**叠加**（Caddy 在反代前设置、`copyHeader` 再 `Add` 上游头），浏览器/中间缓存仍可能按一年处理——所以不要把 `/figures/*`、`/data/*` 放回 `@immutable`。

**验证**：

```bash
curl -sI http://127.0.0.1:3000/figures/main/fig01_four_reversals.png | grep -i -E 'HTTP/|cache-control|etag|last-modified'
# 期望：200 + public, max-age=604800 + ETag/Last-Modified
curl -sI http://127.0.0.1:3000/figures/manifest.json | grep -i -E 'HTTP/|cache-control|etag'
# 期望：200 + no-cache + ETag
curl -sI 'http://127.0.0.1:3000/api/og?title=x' | grep -i -E 'HTTP/|cache-control'
# 期望：200 + public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800
curl -sI http://127.0.0.1:3000/ | grep -i -E 'HTTP/|cache-control'
# 期望：private, no-cache, no-store, max-age=0, must-revalidate（不能出现 immutable）
```

---

## 十、上线预演清单

### 10.1 2026-12-15 本地真实 PM2 预演结果（Windows 隔离环境，已做）

环境：Windows 11 + Git Bash；临时安装 PM2 **7.1.4** 到 `%TEMP%\pm2-r5`（未写入项目依赖）；私有 `PM2_HOME`；真实 **Next 16.2.3**（复用当前 `.next` 构建 + 真实 Next 进程）；临时端口 **3101**、临时库；**全程未触碰 3000 上的生产实例**。`_review_20261214/ops-r5/deploy-r5.sh` 由真实 `deploy.sh` 自动生成（仅替换根目录/端口/app 名、`ln`→junction、迁移命令等价形式，并把 `git fetch/archive/install/build` 换成复制预构建内容），其余流程逐字保留：切链、`pm2 delete` + `APP_RELEASE=… pm2 start current/ecosystem.config.cjs`、健康检查、自动回滚、`.failed` 改名、清理。证据在 `_review_20261214/ops-r5/logs/`，完整报告 `_review_20261214/ops-r5/REPORT.md`。

| 场景 | 命令 | 结果 | 真 PM2 / 真 Next |
|---|---|---|---|
| A 首次发布 | `R5_STAGE=…/A deploy-r5.sh` | 退出 0；`/api/health` 200：`release=T_A`、`version=0.1.0-r5-A`、`dbWritable=true`；`pm_cwd=T_A`；仅 `127.0.0.1:3101` 监听 | 是 / 是 |
| B0 负对照（不 delete） | 切 `current→control-B` 后 `APP_RELEASE=… pm2 start current/ecosystem.config.cjs --update-env` | PM2 重启（`restart_time` 1）但 `pm_cwd` 仍 `T_A`、`version` 仍 A；`release` 却变成 control-B → 只靠 `release` 会“假通过” | 是 / 是 |
| B 发布 B | `R5_STAGE=…/B deploy-r5.sh` | 退出 0；`release=T_B`、`version=0.1.0-r5-B`、`pm_cwd/pm_exec_path=T_B`；旧 PID 消失 | 是 / 是 |
| C 手动回滚 | `deploy-r5.sh --rollback` | 退出 0；回到 `T_A`（`release=T_A`、`version=A`、`pm_cwd=T_A`） | 是 / 是 |
| D 健康失败自动回滚 | 发布坏 release（200 但 `release=stale-release-r5`） | 60s 超时后自动回滚 `T_A`，退出 1；坏目录保留为 `T_D.failed`；`current=T_A`；健康恢复 | 是 / 是（坏进程跑在独立 `bad-runtime`，见下） |
| E 最早 release 再回滚 | `deploy-r5.sh --rollback` | 退出 1：「没有比当前 release 更早的可回滚发布」；未选中更新的 `T_B`/`.failed` | 是 / — |
| F 再发好版本 | `R5_STAGE=…/E deploy-r5.sh` | 退出 0；`release=version=E` 的 `T_E` | 是 / 是 |
| G 回滚跨过 `.failed` | `deploy-r5.sh --rollback`（当前 `T_E`，中间夹 `T_D.failed`） | **修复后**：跳过 `T_D.failed` 回到 `T_B`，退出 0。**修复前**同场景实测选中 `T_D.failed` → 60s 后失败、退出 1、`current` 停在 `.failed` | 是 / 是 |
| M 迁移失败 | 临时改坏 `shared/.env.local` 的 `DATABASE_PATH` 后发布 | 退出 1；失败目录变 `T_M.failed`；`current` 恢复 `T_B`；旧进程未重启（PID 不变、健康仍 B）；`--rollback` 不把它当候选 | 是 / 是（迁移用等价 node 命令） |
| N 清理 | 5 个假旧发布 + 2 个 `.failed` 后成功发布 | 退出 0；只保留 5 个成功发布；2 个 `.failed` 均保留且不计入保留数 | 是 / 是 |

**实测顺带发现（已修/已记录）**：
- `.failed` 被 `[0-9]*/` 匹配：`--rollback` 误选、清理误删/挤占 → 已修 `deploy.sh`（`rollback()` 显式跳过；清理 `grep -v '\.failed/$'`）；迁移失败目录也改名 `.failed`，首次发布迁移失败移除悬空 `current`。
- PM2 的 `out_file`/`error_file` 相对 cwd 解析 → 日志实际在 `releases/<ts>/logs/pm2-*.log`（不是固定 `/opt/csitp2027/logs`）；logrotate 与长期留存见第七节。
- Windows 下运行中进程 cwd 在 release 内会阻止 `mv release release.failed`（`Device or resource busy`；Linux 无此限制）；演练 D 因此让坏进程跑在独立 `bad-runtime` 以验证改名/保留逻辑。
- 演练复制 `.next` 时，Turbopack 的外部包别名（`.next/node_modules/better-sqlite3-<hash>`，junction 到 pnpm store）被破坏会导致健康检查 `db:error`；正式发布在 release 内 `pnpm build` 不受影响，演练中重建了该 junction。
- 并发发布无锁：两个 `deploy.sh` 同时跑会互相切 `current`；运维上请串行（后续可加锁）。

### 10.2 Linux 服务器首跑仍需确认（本地未覆盖）

1. 真实 `git fetch/archive` + `pnpm install --frozen-lockfile` + `pnpm build`（演练复用已有 `.next`，未跑安装/构建）；`pnpm db:migrate` 演练用等价 node 命令（pnpm 在 junction `node_modules` 上会触发重装）。
2. Linux 真软链 `ln -sfn` / `readlink -f`（演练用 NTFS junction + Node helper；MSYS 的 `ln -s` 会退化为复制）。
3. `pm2 save` + `pm2 startup` 重启后 resurrect（演练只用私有 `PM2_HOME`，未重启机器、未装 systemd）。
4. `releases/*/logs/` 的 logrotate、目录权限、磁盘占用；是否改为绝对日志路径。
5. Caddy/TLS、3000 只绑回环且外部不可达、`TRUST_PROXY=1` 与 XFF 分桶、缓存头、`/api/og` 限流。
6. 真实 `shared/.env.local`、首次 `db:migrate`、备份 cron、`db:restore` 离线演练（`pm2 stop` → 恢复 → 启动冒烟）。
7. 首次发布（无 `previous`）的迁移失败/健康失败分支：无 previous 时移除 `current` 已按代码走查，未单独实跑；首次上线前先备份。
8. 服务器时区/时钟与目录名 `YYYYMMDD-HHMMSS`；同一秒重复发布会报错退出（预期）。
9. 首跑后把原清单 1–5 在服务器上再走一遍（首次发布、改文案再发、回滚、健康失败自动回滚、DB 恢复），并核对 `pm2 jlist` 的 `pm_cwd`。

### 10.3 浏览器 / CSP / 缓存 / 图标（服务器与预发复核）

- 生产实测 CSP：`eval`/动态内联脚本/`onclick` 被拦、主题切换与暗色刷新、对话框、客户端路由正常、控制台 0 条 CSP violation（前几轮已测；本轮 2026-12-15 复测生产 `/`、`/login`、`/figures`：无 JS 控制台报错、0 violation、无 hydration 报错；仅 Edge 对既有 `Permissions-Policy: interest-cohort` 头的 warning，与 CSP 无关）。
- `next dev`：见 9.1 的 2026-12-15 实测——CSP 可用、HMR/WS 正常；仅有 React dev 的 nonce hydration 控制台报错与 `scroll-behavior: smooth` 提示，最小修法见 9.1。
- `curl -sI` 核对第九节缓存头；Caddy 下再核对一遍（确认没有 `immutable` 叠加）。
- 图标与占位文件：`/favicon.ico`（`app/favicon.ico`，16/32 两帧）、`/apple-icon.png`（`app/apple-icon.png`，180×180）、`/icon.svg` 均 200；`/papers/.gitkeep` 应为 404（占位文件已删；Next 对启动时缓存过的 `public/` 下 `.gitkeep` 会返回 500，需重建/重启后复验）。

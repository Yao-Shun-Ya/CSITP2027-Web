// Node 24 的 `--test <目录>` 不再展开目录，tests/ 会被当成单个入口解析；
// 目录里放一个 index.js 让 Module._findPath 命中，测试模块再由这里统一注册。
import './migrations.test.ts';
import './session.test.ts';
import './auth.test.ts';
import './rate-limit.test.ts';
import './content-repo.test.ts';
import './content-service.test.ts';
import './guestbook-repo.test.ts';
import './analytics-repo.test.ts';
import './presence-repo.test.ts';
import './safe-next.test.ts';
import './check-actions.test.ts';
import './quality-guards.test.ts';
import './verify-match.test.ts';

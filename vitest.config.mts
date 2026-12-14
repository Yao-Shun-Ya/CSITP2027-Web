// 组件层测试配置。
//
// 为什么另起 vitest 而不是沿用 `node --test`：
// Node 24 只能剥 .ts 的类型，**不能编译 .tsx 的 JSX**，也无法提供 DOM；
// 要渲染 React 组件就必须有 JSX 转换 + jsdom。
// 服务端测试（tests/*.test.ts）仍由 `pnpm test:server`（node --test）跑，两套 runner 互不交叉：
// 这里只收 tests/components/**，避免 node:test 用例被 vitest 二次执行。
//
// 用 .mts 而不是 .ts：package.json 没有 "type": "module"，.ts 会被 Vite 当成 CJS 加载，
// 带 import 的配置文件会触发「ESM syntax in a file loaded as CommonJS」警告；.mts 明确是 ESM。
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // tsconfig 的 `@/*` 路径别名不会被 vite 读取，这里手写等价映射。
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/components/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
    // 不留全局状态：每个用例后还原 stub 与 spy。
    unstubGlobals: true,
    restoreMocks: true,
  },
});

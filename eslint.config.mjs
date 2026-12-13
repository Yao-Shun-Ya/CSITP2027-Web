import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

/**
 * eslint-config-next@16 只导出 flat config，用 FlatCompat 包一层会在格式化错误时
 * 撞上循环引用（TypeError: Converting circular structure to JSON）。直接展开数组。
 */
const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'public/**',
      'scripts/**',
      'next-env.d.ts',
      // 审查证据目录：CDP 截图脚本，不是站点源码，不参与 lint。
      '_review_20261214/**',
    ],
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
    },
  },
  {
    // 动效库唯一入口：motion/react。禁止 framer-motion 造成双份打包。
    files: ['**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'framer-motion',
              message: '使用 motion/react（项目唯一动效入口），禁止 framer-motion。',
            },
          ],
          patterns: [
            {
              group: ['framer-motion/*'],
              message: '使用 motion/react（项目唯一动效入口），禁止 framer-motion。',
            },
          ],
        },
      ],
    },
  },
  {
    // 表现层禁止裸色值：颜色只允许来自 app/globals.css 的语义 token。
    // 同时在这里禁掉 dangerouslySetInnerHTML —— 这条原先用 react/no-danger 表达，
    // 但那要求插件与规则注册在同一个配置对象里；项目用的是 pnpm 严格 node_modules，
    // 顶层拿不到 eslint-plugin-react，写成无 files 的对象会让 .cjs 文件（ecosystem.config.cjs）
    // 解析配置时直接抛 "could not find plugin react"。用内置的 no-restricted-syntax 表达同一约束。
    files: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "Literal[value=/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]",
          message:
            '禁止裸十六进制色值。请使用 app/globals.css 中的语义 token（bg-surface / text-fg / border-line 等）。',
        },
        {
          selector: "Literal[value=/^rgba?\\(/]",
          message:
            '禁止裸 rgb()/rgba() 色值。请使用 app/globals.css 中的语义 token。',
        },
        {
          selector: "TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}\\b/]",
          message: '禁止在模板字符串中写入裸十六进制色值，请使用语义 token。',
        },
        {
          selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
          message:
            '禁止 dangerouslySetInnerHTML：Markdown 必须经 rehype-sanitize 渲染，正文不得注入原始 HTML。',
        },
      ],
    },
  },
  {
    // 数据访问只在 repositories/ 与 db-core 内允许 db.exec
    files: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'db',
          property: 'exec',
          message: 'db.exec 仅允许在 lib/server/repositories 与 lib/server/db-core 中使用。',
        },
      ],
    },
  },
];

export default config;

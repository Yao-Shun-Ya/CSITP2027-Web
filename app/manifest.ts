/* eslint-disable no-restricted-syntax */
/**
 * Web App Manifest 规范要求 theme_color / background_color 是字面色值字符串，
 * 它被浏览器 UI（状态栏、启动屏）直接消费，读不到 CSS 变量，语义 token 在这个 API 上无法生效。
 * 因此本文件是全项目唯一允许字面色值的地方，其余表现层一律走 app/globals.css 的 token。
 * 取值与 globals.css 暗色主题一致：启动屏必须与暗色首屏无缝衔接。
 */
import type { MetadataRoute } from 'next';

const SHORT_NAME = '契约化审计与决策对齐';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '医学影像人工智能临床准入前契约化审计与决策对齐训练研究',
    short_name: SHORT_NAME,
    description:
      '当一个评测数字被写进论文、或用于临床决策时，它的分母、对照、操作点和输出契约是否可复现、可审计？',
    start_url: '/',
    display: 'standalone',
    theme_color: '#050a14',
    background_color: '#050a14',
    lang: 'zh-CN',
    // public/icons/ 下没有 PNG：留空数组，避免浏览器请求不存在的图标而拿到 404。
    icons: [],
  };
}

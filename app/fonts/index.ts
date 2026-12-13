// 字体声明的唯一出口：变量名必须与 app/globals.css 的 @theme 保持一致
// （--font-noto-sans / --font-noto-serif / --font-jetbrains-mono），
// 这样 Tailwind 的 font-sans / font-serif / font-mono 才能拿到真实字族。
//
// 中文字体在 Google 侧按 unicode-range 分成上百片，preload 只会抢首屏带宽而拿不到整字集，
// 因此 preload 一律关闭，交给浏览器按需取片；display: swap 保证文字不会因为等字体而不可见。
import { JetBrains_Mono, Noto_Sans_SC, Noto_Serif_SC } from 'next/font/google';

const sans = Noto_Sans_SC({
  variable: '--font-noto-sans',
  display: 'swap',
  subsets: ['latin'],
  preload: false,
});

const serif = Noto_Serif_SC({
  variable: '--font-noto-serif',
  display: 'swap',
  subsets: ['latin'],
  preload: false,
});

const mono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  display: 'swap',
  subsets: ['latin'],
  preload: false,
});

/** 挂到 <html className> 上；CSS 变量由此注入到 :root。 */
export const fontVariables: string = `${sans.variable} ${serif.variable} ${mono.variable}`;

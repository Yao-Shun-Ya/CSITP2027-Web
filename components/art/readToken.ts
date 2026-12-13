// Canvas / WebGL 不认 CSS 变量，只能在运行时把语义 token 解析成颜色字符串。
// 结果按 <html> 的 class 缓存：主题切换时 class 变化，缓存随之失效重算。

let cacheKey = '';
const cache = new Map<string, string>();

export function readToken(name: string): string {
  const key = document.documentElement.className;
  if (key !== cacheKey) {
    cacheKey = key;
    cache.clear();
  }

  const cached = cache.get(name);
  if (cached !== undefined) {
    return cached;
  }

  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  cache.set(name, value);

  return value;
}

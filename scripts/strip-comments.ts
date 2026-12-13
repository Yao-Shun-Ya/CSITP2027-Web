// 把 TS/TSX 里的注释剥掉再取字符：
// 注释永远不会渲染，把注释里的中文纳入字体子集等于白白撑大字体，
// 更糟的是——任何人写一句新的中文注释，`pnpm check:fonts` 就会红，
// 而修它需要 Python + fonttools + 本地字体文件，这会变成维护陷阱。
// 用 TypeScript 自己的 printer 去注释，比手写正则安全（不会把 https:// 当注释）。
import ts from 'typescript';

export function stripComments(fileName: string, source: string): string {
  const result = ts.transpileModule(source, {
    fileName,
    compilerOptions: {
      jsx: ts.JsxEmit.Preserve,
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
      removeComments: true,
    },
    reportDiagnostics: false,
  });
  return result.outputText;
}

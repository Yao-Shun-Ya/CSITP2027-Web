/**
 * 登录表单的状态类型与初始值。
 *
 * ⚠️ 必须放在**普通模块**里，不能放在 `'use server'` 文件里：
 * Next 只允许 `'use server'` 文件导出 async 函数，导出对象常量会让整个
 * action 模块在运行时抛
 *   `A "use server" file can only export async functions, found object.`
 * 表现是 POST /login 直接 500 —— 管理员根本登录不了。
 * 这类错误 `tsc` / `eslint` / `build` 都抓不到，只有真的调用 action 才会暴露。
 */
export interface LoginFormState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  retryAfterSeconds?: number;
}

export const LOGIN_INITIAL_STATE: LoginFormState = { status: 'idle' };

/**
 * 留言表单的状态类型与初始值。
 *
 * ⚠️ 与 `auth-state.ts` 同一个坑：`'use server'` 文件只能导出 async 函数，
 * 导出对象常量会让整个 action 模块在运行时抛错，POST /guestbook 直接 500 ——
 * 访客留言根本提交不进来。类型与初始值放在普通模块里。
 */
export interface GuestbookFormState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: Partial<Record<'displayName' | 'affiliation' | 'message', string>>;
  retryAfterSeconds?: number;
}

export const GUESTBOOK_INITIAL_STATE: GuestbookFormState = { status: 'idle' };

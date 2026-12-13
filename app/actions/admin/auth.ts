'use server';

import { redirect } from 'next/navigation';
import { cookies, headers } from 'next/headers';
import { getRequestMeta } from '@/lib/server/request';
import { login, logout } from '@/lib/server/services/auth-service';
import { SESSION_COOKIE } from '@/lib/shared/constants';

export interface LoginFormState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  retryAfterSeconds?: number;
}

export const LOGIN_INITIAL_STATE: LoginFormState = { status: 'idle' };

export async function loginAction(_previous: LoginFormState, formData: FormData): Promise<LoginFormState> {
  try {
    const password = formData.get('password');
    if (typeof password !== 'string' || password.length === 0) {
      return { status: 'error', message: '请输入口令' };
    }

    const result = await login(password, getRequestMeta(await headers()));
    if (!result.ok) {
      if (result.error.code === 'RATE_LIMITED') {
        const matched = /(\d+)/.exec(result.error.message);

        return {
          status: 'error',
          message: result.error.message,
          retryAfterSeconds: matched === null ? undefined : Number(matched[1]),
        };
      }

      return { status: 'error', message: result.error.message };
    }

    const store = await cookies();
    store.set(SESSION_COOKIE, result.data.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: result.data.maxAge,
    });

    return { status: 'success' };
  } catch {
    return { status: 'error', message: '登录失败，请稍后重试' };
  }
}

/**
 * redirect 会抛一个 Next 专用的控制流错误，必须在 try/catch 之外调用，
 * 否则会被当成登录失败吞掉。
 */
export async function logoutAction(): Promise<never> {
  try {
    await logout(await cookies());
  } catch {
    // 会话清理失败也要让管理员离开后台。
  }

  redirect('/login');
}

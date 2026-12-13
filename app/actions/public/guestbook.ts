'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { getRequestMeta } from '@/lib/server/request';
import { submitEntry } from '@/lib/server/services/guestbook-service';

export interface GuestbookFormState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: Partial<Record<'displayName' | 'affiliation' | 'message', string>>;
  retryAfterSeconds?: number;
}

export const GUESTBOOK_INITIAL_STATE: GuestbookFormState = { status: 'idle' };

/**
 * Server Action 统一不 throw：生产环境里抛出的异常会被 React 掩码成 digest，
 * 访客只看到一串哈希，排查不到也读不懂。
 */
export async function submitGuestbook(
  _previous: GuestbookFormState,
  formData: FormData,
): Promise<GuestbookFormState> {
  try {
    const meta = getRequestMeta(await headers());

    const result = submitEntry(
      {
        displayName: formData.get('displayName'),
        affiliation: formData.get('affiliation'),
        message: formData.get('message'),
        website: formData.get('website'),
      },
      meta,
    );

    if (!result.ok) {
      if (result.error.code === 'RATE_LIMITED') {
        const matched = /(\d+)/.exec(result.error.message);

        return {
          status: 'error',
          message: result.error.message,
          retryAfterSeconds: matched === null ? undefined : Number(matched[1]),
        };
      }

      return {
        status: 'error',
        message: result.error.message,
        fieldErrors: { message: result.error.message },
      };
    }

    revalidatePath('/guestbook');

    return { status: 'success', message: '留言已提交，审核通过后会显示在墙上。' };
  } catch {
    return { status: 'error', message: '提交失败，请稍后重试。' };
  }
}

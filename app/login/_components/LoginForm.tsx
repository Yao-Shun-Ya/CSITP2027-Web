'use client';

import { useActionState, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, LoaderCircle, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LOGIN_INITIAL_STATE, loginAction, type LoginFormState } from '@/app/actions/admin/auth';

export interface LoginFormLabels {
  title: string;
  subtitle: string;
  password: string;
  submit: string;
  submitting: string;
  rateLimited: string;
  invalid: string;
  passwordHint: string;
  showPassword: string;
  hidePassword: string;
  backHome: string;
  successRedirect: string;
}

export interface LoginFormProps {
  next: string;
  labels: LoginFormLabels;
}

/**
 * 管理员登录表单。
 *
 * 这一页只有一次输入机会给人留下"这站靠谱"的印象，所以三件事都要露出来：
 * 1. 真正的 h1（不是卡片标题充当标题），文档大纲从 h1 开始；
 * 2. 失败与成功都进 aria-live：失败 role="alert"，成功 role="status" 并说明"正在跳转"；
 * 3. 口令可显隐（很多人在公共电脑上不敢用"看不见的输入"），并且始终有回首页的出口。
 */
export function LoginForm({ next, labels }: LoginFormProps): ReactNode {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<LoginFormState, FormData>(
    loginAction,
    LOGIN_INITIAL_STATE,
  );
  const [revealed, setRevealed] = useState(false);
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const passwordId = useId();
  const errorId = useId();
  const hintId = useId();

  const success = state.status === 'success';

  useEffect(() => {
    if (success) {
      router.replace(next);
      router.refresh();
    }
  }, [success, next, router]);

  const message =
    state.status !== 'error'
      ? null
      : state.retryAfterSeconds === undefined
        ? labels.invalid
        : labels.rateLimited;

  useEffect(() => {
    if (message !== null) {
      // 失败后把焦点送回口令框：键盘用户不必再 Tab 回输入位置。
      passwordRef.current?.focus();
    }
  }, [message]);

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <div className="flex items-center gap-2">
          <ShieldCheck aria-hidden="true" className="size-5 text-brand" />
          <h1 className="font-serif text-lg leading-[1.3] font-semibold text-fg">{labels.title}</h1>
        </div>
        <CardDescription>{labels.subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <form action={formAction} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor={passwordId}>{labels.password}</Label>
            <div className="relative">
              <Input
                id={passwordId}
                ref={passwordRef}
                name="password"
                type={revealed ? 'text' : 'password'}
                autoComplete="current-password"
                required
                autoFocus
                aria-describedby={`${hintId} ${errorId}`}
                aria-invalid={message === null ? undefined : true}
                disabled={pending || success}
                className="pr-12"
              />
              <button
                type="button"
                onClick={() => {
                  setRevealed((value) => !value);
                }}
                aria-pressed={revealed}
                aria-label={revealed ? labels.hidePassword : labels.showPassword}
                className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-md text-fg-subtle transition-colors duration-fast hover:text-fg focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none"
              >
                {revealed ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <p id={hintId} className="text-xs text-fg-subtle">
              {labels.passwordHint}
            </p>
          </div>

          <Button type="submit" variant="primary" disabled={pending || success}>
            {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
            {pending ? labels.submitting : labels.submit}
          </Button>

          {/* 两条 live region 各司其职：错误要立刻打断朗读，成功只是告知。 */}
          <p id={errorId} role="alert" aria-live="assertive" className="min-h-5 text-sm text-danger">
            {message}
          </p>
          <p role="status" aria-live="polite" className="min-h-5 text-sm text-ok">
            {success ? labels.successRedirect : null}
          </p>
        </form>

        <div className="border-t border-line pt-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-brand underline-offset-4 transition-colors duration-fast hover:text-fg hover:underline"
          >
            {labels.backHome}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
LoginForm.displayName = 'LoginForm';

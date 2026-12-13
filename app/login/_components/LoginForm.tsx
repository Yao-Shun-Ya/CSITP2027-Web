'use client';

import { useActionState, useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LOGIN_INITIAL_STATE, loginAction, type LoginFormState } from '@/app/actions/admin/auth';

export interface LoginFormProps {
  next: string;
  labels: {
    title: string;
    subtitle: string;
    password: string;
    submit: string;
    rateLimited: string;
    invalid: string;
  };
}

export function LoginForm({ next, labels }: LoginFormProps): ReactNode {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<LoginFormState, FormData>(
    loginAction,
    LOGIN_INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === 'success') {
      router.replace(next);
      router.refresh();
    }
  }, [state, next, router]);

  const message =
    state.status !== 'error'
      ? null
      : state.retryAfterSeconds === undefined
        ? state.message ?? labels.invalid
        : labels.rateLimited;

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <div className="flex items-center gap-2">
          <ShieldCheck aria-hidden="true" className="size-5 text-brand" />
          <CardTitle>{labels.title}</CardTitle>
        </div>
        <CardDescription>{labels.subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="login-password">{labels.password}</Label>
            <Input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              autoFocus
              aria-describedby="login-error"
            />
          </div>

          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
            {labels.submit}
          </Button>

          <p id="login-error" role="alert" aria-live="polite" className="min-h-5 text-sm text-danger">
            {message}
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
LoginForm.displayName = 'LoginForm';

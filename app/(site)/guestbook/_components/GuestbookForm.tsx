'use client';

import { useActionState, useState, type ReactNode } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { GUESTBOOK_AFFILIATION_MAX, GUESTBOOK_MESSAGE_MAX, GUESTBOOK_NAME_MAX } from '@/lib/shared/constants';
import { GUESTBOOK_INITIAL_STATE, submitGuestbook, type GuestbookFormState } from '@/app/actions/public/guestbook';

export interface GuestbookFormProps {
  labels: {
    title: string;
    description: string;
    name: string;
    affiliation: string;
    message: string;
    submit: string;
    submitting: string;
    namePlaceholder: string;
    affiliationPlaceholder: string;
    messagePlaceholder: string;
    required: string;
    optional: string;
  };
}

export function GuestbookForm({ labels }: GuestbookFormProps): ReactNode {
  const [state, formAction, pending] = useActionState<GuestbookFormState, FormData>(
    submitGuestbook,
    GUESTBOOK_INITIAL_STATE,
  );
  const [messageLength, setMessageLength] = useState(0);

  // 成功后清空表单：useActionState 不会自动重置 DOM，
  // 换 key 让 React 重建表单比在 effect 里手动 reset + setState 更干净。
  const formKey = state.status === 'success' ? 'submitted' : 'editing';

  const overLimit = messageLength >= GUESTBOOK_MESSAGE_MAX;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{labels.title}</CardTitle>
        <CardDescription>{labels.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form key={formKey} action={formAction} className="flex flex-col gap-5" noValidate>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="guestbook-name">
                {labels.name}
                <span className="ml-1 text-danger" aria-hidden="true">
                  *
                </span>
              </Label>
              <Input
                id="guestbook-name"
                name="displayName"
                required
                maxLength={GUESTBOOK_NAME_MAX}
                placeholder={labels.namePlaceholder}
                aria-describedby="guestbook-name-hint"
                aria-invalid={state.fieldErrors?.displayName === undefined ? undefined : true}
              />
              <p id="guestbook-name-hint" className="text-xs text-fg-subtle">
                {labels.required}，{GUESTBOOK_NAME_MAX} 字以内
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="guestbook-affiliation">{labels.affiliation}</Label>
              <Input
                id="guestbook-affiliation"
                name="affiliation"
                maxLength={GUESTBOOK_AFFILIATION_MAX}
                placeholder={labels.affiliationPlaceholder}
                aria-describedby="guestbook-affiliation-hint"
              />
              <p id="guestbook-affiliation-hint" className="text-xs text-fg-subtle">
                {labels.optional}，{GUESTBOOK_AFFILIATION_MAX} 字以内
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="guestbook-message">
              {labels.message}
              <span className="ml-1 text-danger" aria-hidden="true">
                *
              </span>
            </Label>
            <Textarea
              id="guestbook-message"
              name="message"
              required
              maxLength={GUESTBOOK_MESSAGE_MAX}
              placeholder={labels.messagePlaceholder}
              aria-describedby="guestbook-message-hint"
              aria-invalid={state.fieldErrors?.message === undefined ? undefined : true}
              onChange={(event) => {
                setMessageLength(event.currentTarget.value.length);
              }}
              countSlot={(count) => (
                <span className={overLimit ? 'text-danger' : undefined}>
                  {count} / {GUESTBOOK_MESSAGE_MAX}
                </span>
              )}
            />
            <p id="guestbook-message-hint" className="text-xs text-fg-subtle">
              提交后进入审核队列，通过后才会显示在留言墙上。
            </p>
          </div>

          {/* 蜜罐：真实访客看不到，填了就是机器人。 */}
          <div aria-hidden="true" className="hidden">
            <label htmlFor="guestbook-website">Website</label>
            <input id="guestbook-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" variant="primary" disabled={pending || overLimit}>
              {pending ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  {labels.submitting}
                </>
              ) : (
                labels.submit
              )}
            </Button>

            <div aria-live="polite" className="text-sm">
              {state.status === 'success' ? (
                <span className="flex items-center gap-1.5 text-ok">
                  <Check className="size-4" aria-hidden="true" />
                  {state.message}
                </span>
              ) : null}
              {state.status === 'error' ? <span className="text-danger">{state.message}</span> : null}
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
GuestbookForm.displayName = 'GuestbookForm';

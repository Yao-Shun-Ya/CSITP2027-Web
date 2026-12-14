'use client';

import { useActionState, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { GUESTBOOK_AFFILIATION_MAX, GUESTBOOK_MESSAGE_MAX, GUESTBOOK_NAME_MAX } from '@/lib/shared/constants';
import { submitGuestbook } from '@/app/actions/public/guestbook';
import { GUESTBOOK_INITIAL_STATE, type GuestbookFormState } from '@/app/actions/public/guestbook-state';

type FieldName = 'displayName' | 'affiliation' | 'message';
type FieldErrors = Partial<Record<FieldName, string>>;
type FormAction = (payload: FormData) => void;

const FIELD_ID: Record<FieldName, string> = {
  displayName: 'guestbook-name',
  affiliation: 'guestbook-affiliation',
  message: 'guestbook-message',
};

const HINT_ID: Record<FieldName, string> = {
  displayName: 'guestbook-name-hint',
  affiliation: 'guestbook-affiliation-hint',
  message: 'guestbook-message-hint',
};

const ERROR_ID: Record<FieldName, string> = {
  displayName: 'guestbook-name-error',
  affiliation: 'guestbook-affiliation-error',
  message: 'guestbook-message-error',
};

const FIELD_ORDER: readonly FieldName[] = ['displayName', 'affiliation', 'message'];

export interface GuestbookFormLabels {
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
  /** 形如 `必填，最多 {max} 个字符`。 */
  nameHint: string;
  /** 形如 `选填，最多 {max} 个字符`。 */
  affiliationHint: string;
  messageHint: string;
  success: string;
  errorRateLimited: string;
  errorGeneric: string;
  errorName: string;
  errorAffiliation: string;
  errorMessage: string;
  /** 形如 `{count} / {max} 字符`。 */
  counter: string;
  /** 形如 `还可输入 {remaining} 字符`。 */
  counterRemaining: string;
  /** 形如 `已达上限 {max} 字符`。 */
  counterAtLimit: string;
  limitAnnouncement: string;
}

export interface GuestbookFormProps {
  labels: GuestbookFormLabels;
}

function fill(template: string, values: Record<string, number>): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replace(`{${key}}`, String(value)),
    template,
  );
}

/**
 * 表单字段层。
 *
 * 拆成两层的原因是「提交成功要清空输入与错误」：这一层带 key，成功后整层重挂载，
 * 本地状态自然归零；竞态、stale 值、effect 里 setState 的级联渲染全都不存在。
 */
function GuestbookFields({
  labels,
  formAction,
  pending,
}: {
  labels: GuestbookFormLabels;
  formAction: FormAction;
  pending: boolean;
}): ReactNode {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [messageLength, setMessageLength] = useState(0);

  const clearError = (field: FieldName): void => {
    setErrors((current) => {
      if (current[field] === undefined) {
        return current;
      }
      const next = { ...current };
      delete next[field];

      return next;
    });
  };

  const validate = (data: FormData): FieldErrors => {
    const next: FieldErrors = {};
    const name = String(data.get('displayName') ?? '').trim();
    const affiliation = String(data.get('affiliation') ?? '').trim();
    const message = String(data.get('message') ?? '').trim();

    if (name.length === 0 || name.length > GUESTBOOK_NAME_MAX) {
      next.displayName = labels.errorName;
    }
    if (affiliation.length > GUESTBOOK_AFFILIATION_MAX) {
      next.affiliation = labels.errorAffiliation;
    }
    if (message.length === 0 || message.length > GUESTBOOK_MESSAGE_MAX) {
      next.message = labels.errorMessage;
    }

    return next;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    // 提交中按钮用 aria-disabled（保持可聚焦），这里再守一道，防止回车/连点重复提交。
    if (pending) {
      return;
    }
    const data = new FormData(event.currentTarget);
    const next = validate(data);

    setErrors(next);

    const firstInvalid = FIELD_ORDER.find((field) => next[field] !== undefined);
    if (firstInvalid !== undefined) {
      document.getElementById(FIELD_ID[firstInvalid])?.focus();
      return;
    }

    formAction(data);
  };

  const describedBy = (field: FieldName): string => {
    const base = field === 'message' ? `${HINT_ID.message} guestbook-message-count` : HINT_ID[field];

    return errors[field] === undefined ? base : `${base} ${ERROR_ID[field]}`;
  };

  const atLimit = messageLength >= GUESTBOOK_MESSAGE_MAX;
  const remaining = Math.max(0, GUESTBOOK_MESSAGE_MAX - messageLength);
  const countText = fill(labels.counter, { count: messageLength, max: GUESTBOOK_MESSAGE_MAX });
  const counterText =
    atLimit
      ? fill(labels.counterAtLimit, { max: GUESTBOOK_MESSAGE_MAX })
      : messageLength === 0
        ? countText
        : `${countText} · ${fill(labels.counterRemaining, { remaining })}`;

  return (
    <form onSubmit={handleSubmit} aria-busy={pending || undefined} className="flex flex-col gap-5" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={FIELD_ID.displayName}>
            {labels.name}
            <span className="ml-1 text-danger" aria-hidden="true">
              *
            </span>
          </Label>
          <Input
            id={FIELD_ID.displayName}
            name="displayName"
            required
            maxLength={GUESTBOOK_NAME_MAX}
            placeholder={labels.namePlaceholder}
            aria-describedby={describedBy('displayName')}
            aria-invalid={errors.displayName === undefined ? undefined : true}
            onChange={() => {
              clearError('displayName');
            }}
          />
          <p id={HINT_ID.displayName} className="text-xs text-fg-subtle">
            {fill(labels.nameHint, { max: GUESTBOOK_NAME_MAX })}
          </p>
          {errors.displayName === undefined ? null : (
            <p id={ERROR_ID.displayName} className="text-xs text-danger">
              {errors.displayName}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor={FIELD_ID.affiliation}>{labels.affiliation}</Label>
          <Input
            id={FIELD_ID.affiliation}
            name="affiliation"
            maxLength={GUESTBOOK_AFFILIATION_MAX}
            placeholder={labels.affiliationPlaceholder}
            aria-describedby={describedBy('affiliation')}
            aria-invalid={errors.affiliation === undefined ? undefined : true}
            onChange={() => {
              clearError('affiliation');
            }}
          />
          <p id={HINT_ID.affiliation} className="text-xs text-fg-subtle">
            {fill(labels.affiliationHint, { max: GUESTBOOK_AFFILIATION_MAX })}
          </p>
          {errors.affiliation === undefined ? null : (
            <p id={ERROR_ID.affiliation} className="text-xs text-danger">
              {errors.affiliation}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={FIELD_ID.message}>
          {labels.message}
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
        </Label>
        <Textarea
          id={FIELD_ID.message}
          name="message"
          required
          maxLength={GUESTBOOK_MESSAGE_MAX}
          placeholder={labels.messagePlaceholder}
          aria-describedby={describedBy('message')}
          aria-invalid={errors.message === undefined ? undefined : true}
          onChange={(event) => {
            setMessageLength(event.currentTarget.value.length);
            clearError('message');
          }}
        />
        <p id={HINT_ID.message} className="text-xs text-fg-subtle">
          {labels.messageHint}
        </p>
        {/* 计数常驻并被 aria-describedby 引用：聚焦输入框时读屏能读到当前字数。 */}
        <p id="guestbook-message-count" className="text-xs text-fg-muted tabular">
          {counterText}
        </p>
        {/* 到达上限时额外播报一次；不把 aria-live 挂在逐键变化的计数上，避免刷屏。 */}
        <p role="status" aria-live="polite" className="sr-only">
          {atLimit ? labels.limitAnnouncement : ''}
        </p>
        {errors.message === undefined ? null : (
          <p id={ERROR_ID.message} className="text-xs text-danger">
            {errors.message}
          </p>
        )}
      </div>

      {/* 蜜罐：对读屏隐藏、不进 Tab 序、自动填充关掉。真实访客碰不到，机器人会填。 */}
      <div hidden aria-hidden="true">
        <label htmlFor="guestbook-website">Website</label>
        <input id="guestbook-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {/*
         * 不用原生 disabled：焦点在按钮上时一旦 disabled，浏览器会把焦点丢到 BODY，
         * 提交结束（尤其服务端报错）后下一次 Tab 会直接跳过整个表单。
         * aria-disabled + aria-busy 保留可聚焦语义，点击/回车由 aria-disabled:pointer-events-none
         * 与 handleSubmit 里的 pending 守卫拦住。
         */}
        <Button type="submit" variant="primary" aria-disabled={pending || undefined} aria-busy={pending || undefined}>
          {pending ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              {labels.submitting}
            </>
          ) : (
            labels.submit
          )}
        </Button>
      </div>
    </form>
  );
}

/**
 * 留言表单。
 *
 * 三件事必须同时成立，缺一条这个表单就只是"看起来能用"：
 * 1. 每个控件都有显式标签（htmlFor/id），错误用 aria-describedby + aria-invalid 挂回输入框；
 * 2. 字数上限有实时反馈——可见的计数 + 读屏能读到的计数描述，不靠变红传达；
 * 3. 提交结果进 aria-live 区播报，成功走 role="status"，失败走 role="alert"，成功后再补一次焦点。
 *
 * 前端先做一遍与服务端同口径的校验，是为了让错误提示是本地语言，而不是服务端返回的英文 zod 文案；
 * 服务端仍然是唯一的真相来源，绕过前端提交同样会被拦下。
 */
export function GuestbookForm({ labels }: GuestbookFormProps): ReactNode {
  const [resetToken, setResetToken] = useState(0);

  /**
   * 包一层是为了拿到「第几次成功」：连写两条时，第二遍同样要清空输入。
   * 服务端动作本身不改（可能在别处复用），计数只存在于这个表单里。
   */
  const submit = useCallback(
    async (previous: GuestbookFormState, data: FormData): Promise<GuestbookFormState> => {
      const next = await submitGuestbook(previous, data);
      if (next.status === 'success') {
        setResetToken((value) => value + 1);
      }

      return next;
    },
    [],
  );

  const [state, formAction, pending] = useActionState<GuestbookFormState, FormData>(
    submit,
    GUESTBOOK_INITIAL_STATE,
  );
  const statusRef = useRef<HTMLDivElement | null>(null);

  const success = state.status === 'success';
  const failed = state.status === 'error';
  const formError = failed ? (state.retryAfterSeconds === undefined ? labels.errorGeneric : labels.errorRateLimited) : null;

  useEffect(() => {
    if (state.status === 'success' || state.status === 'error') {
      /*
       * 播报之外再把焦点送到状态区（成功/失败都送）：
       * - 成功时焦点不能停在已消失/重置的提交按钮上；
       * - 失败时状态区在表单之前，下一次 Tab 会从第一个字段重新开始，而不是跳到表单之后。
       */
      statusRef.current?.focus();
    }
  }, [state]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{labels.title}</CardTitle>
        <CardDescription>{labels.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {/* live region 常驻：内容后到时才播报，不能等到有消息了才挂上去。 */}
        <div ref={statusRef} tabIndex={-1} className="flex flex-col gap-1">
          <p role="status" aria-live="polite" className="text-sm">
            {success ? (
              <span className="flex items-center gap-1.5 text-ok">
                <Check className="size-4" aria-hidden="true" />
                {labels.success}
              </span>
            ) : null}
          </p>
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        </div>

        <GuestbookFields
          key={resetToken}
          labels={labels}
          formAction={formAction}
          pending={pending}
        />
      </CardContent>
    </Card>
  );
}
GuestbookForm.displayName = 'GuestbookForm';

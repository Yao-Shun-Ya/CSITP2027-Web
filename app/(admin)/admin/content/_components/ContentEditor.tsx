'use client';

import {
  useId,
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { saveContentAction } from '@/app/actions/admin/content';
import {
  CONTENT_KINDS,
  CONTENT_SLUG_MAX,
  CONTENT_SUMMARY_MAX,
  CONTENT_TITLE_MAX,
} from '@/lib/shared/constants';
import type { Content, ContentKind } from '@/lib/shared/types';

/** 与 `saveDraft` 的 zod 上限一致（`lib/server/services/content-service.ts`）。 */
const BODY_MAX = 200_000;

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

export interface ContentEditorLabels {
  /** 表单的读屏名称：新建表单与行内编辑表单同时存在时靠它区分。 */
  formLabelCreate: string;
  formLabelEdit: string;
  /** 新建表单的说明（编辑模式用 editDescription）。 */
  descriptionCreate: string;
  descriptionEdit: string;
  title: string;
  titlePlaceholder: string;
  kind: string;
  kindOptions: Record<ContentKind, string>;
  slug: string;
  slugPlaceholder: string;
  slugHintCreate: string;
  slugHintEdit: string;
  summary: string;
  summaryPlaceholder: string;
  body: string;
  bodyPlaceholder: string;
  bodyHint: string;
  createSubmit: string;
  editSubmit: string;
  saving: string;
  cancelEdit: string;
  /** 保存成功后的状态文案；`{version}` 由清单区替换。 */
  savedCreate: string;
  savedEdit: string;
  failed: string;
  titleRequired: string;
  slugInvalid: string;
  slugTaken: string;
}

export interface ContentEditorProps {
  mode: 'create' | 'edit';
  /** 编辑模式传入被编辑的记录；新建模式省略。 */
  content?: Content;
  labels: ContentEditorLabels;
  /**
   * 新建模式用：清单里已有的 `kind:slug` 键（默认语言 zh）。
   * 新建默认 `lang=zh`，与已有键重名时 `saveDraft` 会 upsert 到旧记录（可能还是已发布状态），
   * 因此客户端先拦下并提示改用其它标识或去清单里编辑，避免「新建草稿」变成悄悄改写旧记录。
   */
  existingKeys?: readonly string[];
  /** 保存成功且已 `router.refresh()` 后回调；`version` 为写入后的版本号。 */
  onSaved?: (version: number) => void;
  /** 编辑模式取消时回调。 */
  onCancel?: () => void;
}

interface FieldErrors {
  title?: string;
  slug?: string;
}

/**
 * 新建/编辑草稿表单（`/admin/content` 的写入入口）。
 *
 * - 复用既有 `saveContentAction`（upsert：同 `kind + slug + lang` 保存即版本号 +1）；
 *   新建默认 `lang=zh`，编辑保留原 `lang`，`kind/slug` 锁定以免误建第二条记录。
 * - 成功后由 action 里的 `revalidatePath('/admin/content')` + 本组件的 `router.refresh()`
 *   让新草稿/新版本出现在下方清单；编辑成功时由父组件收起表单并显示状态。
 * - 只写数据库：不触碰前台 `content/` 数据源（页面顶部与表单说明都如实写明）。
 */
export function ContentEditor({
  mode,
  content,
  labels,
  existingKeys,
  onSaved,
  onCancel,
}: ContentEditorProps): ReactNode {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [kind, setKind] = useState<ContentKind>(content?.kind ?? 'paper');
  const [title, setTitle] = useState(content?.title ?? '');
  const [slug, setSlug] = useState(content?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(mode === 'edit');
  const [summary, setSummary] = useState(content?.summary ?? '');
  const [body, setBody] = useState(content?.bodyMd ?? '');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const fallbackSlugRef = useRef<string | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const slugRef = useRef<HTMLInputElement | null>(null);

  const titleId = useId();
  const titleErrorId = useId();
  const kindId = useId();
  const slugId = useId();
  const slugHintId = useId();
  const slugErrorId = useId();
  const summaryId = useId();
  const bodyId = useId();
  const bodyHintId = useId();
  const formErrorId = useId();

  const editing = mode === 'edit' && content !== undefined;

  const generateSlug = (rawTitle: string): string => {
    const ascii = rawTitle
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, CONTENT_SLUG_MAX)
      .replace(/-+$/g, '');

    if (ascii.length > 0) {
      return ascii;
    }

    // 纯中文/符号标题没有 ASCII 可提取：用一次性的 `draft-<base36>` 兜底，同一表单会话内保持稳定。
    fallbackSlugRef.current ??= `draft-${Date.now().toString(36)}`;
    return fallbackSlugRef.current;
  };

  const handleTitleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const nextTitle = event.target.value;
    setTitle(nextTitle);
    if (fieldErrors.title !== undefined) {
      setFieldErrors((current) => ({ ...current, title: undefined }));
    }
    if (!editing && !slugTouched) {
      setSlug(generateSlug(nextTitle));
    }
  };

  const handleSlugChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setSlug(event.target.value);
    setSlugTouched(true);
    if (fieldErrors.slug !== undefined) {
      setFieldErrors((current) => ({ ...current, slug: undefined }));
    }
  };

  const resetCreateForm = (): void => {
    setTitle('');
    setSlug('');
    setSlugTouched(false);
    setSummary('');
    setBody('');
    setFieldErrors({});
    setFormError(null);
    fallbackSlugRef.current = null;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (pending) {
      return;
    }

    setFormError(null);
    const trimmedTitle = title.trim();
    const trimmedSummary = summary.trim();
    const trimmedBody = body.trim();

    let nextSlug = slug.trim();
    if (!editing && nextSlug.length === 0) {
      nextSlug = generateSlug(trimmedTitle);
      setSlug(nextSlug);
    }

    const nextErrors: FieldErrors = {};
    if (trimmedTitle.length === 0) {
      nextErrors.title = labels.titleRequired;
    }
    if (nextSlug.length === 0 || nextSlug.length > CONTENT_SLUG_MAX || !SLUG_PATTERN.test(nextSlug)) {
      nextErrors.slug = labels.slugInvalid;
    } else if (!editing && existingKeys !== undefined && existingKeys.includes(`${kind}:${nextSlug}`)) {
      nextErrors.slug = labels.slugTaken;
    }

    if (nextErrors.title !== undefined || nextErrors.slug !== undefined) {
      setFieldErrors(nextErrors);
      if (nextErrors.title !== undefined) {
        titleRef.current?.focus();
      } else {
        slugRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});

    const summaryValue = trimmedSummary.length === 0 ? null : trimmedSummary;
    const bodyValue = trimmedBody.length === 0 ? null : trimmedBody;

    startTransition(async () => {
      try {
        const result = editing
          ? await saveContentAction({
              kind: content.kind,
              slug: content.slug,
              lang: content.lang,
              title: trimmedTitle,
              summary: summaryValue,
              bodyMd: bodyValue,
            })
          : await saveContentAction({
              kind,
              slug: nextSlug,
              title: trimmedTitle,
              summary: summaryValue,
              bodyMd: bodyValue,
            });

        if (!result.ok) {
          setFormError(labels.failed);
          return;
        }

        if (!editing) {
          resetCreateForm();
        }
        onSaved?.(result.data.version);
        router.refresh();
      } catch {
        setFormError(labels.failed);
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-5"
      aria-busy={pending}
      aria-label={editing ? labels.formLabelEdit : labels.formLabelCreate}
    >
      <p className="text-sm leading-relaxed text-fg-muted">
        {editing ? labels.descriptionEdit : labels.descriptionCreate}
      </p>

      {/* 标题 */}
      <div className="flex flex-col gap-2">
        <Label htmlFor={titleId}>{labels.title}</Label>
        <Input
          id={titleId}
          ref={titleRef}
          name="title"
          value={title}
          onChange={handleTitleChange}
          placeholder={labels.titlePlaceholder}
          maxLength={CONTENT_TITLE_MAX}
          required
          autoFocus={editing}
          disabled={pending}
          aria-invalid={fieldErrors.title === undefined ? undefined : true}
          aria-describedby={fieldErrors.title === undefined ? undefined : titleErrorId}
        />
        {fieldErrors.title === undefined ? null : (
          <p id={titleErrorId} role="alert" className="text-xs text-danger">
            {fieldErrors.title}
          </p>
        )}
      </div>

      {/* 类型 + 标识 */}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={kindId}>{labels.kind}</Label>
          <select
            id={kindId}
            name="kind"
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as ContentKind);
            }}
            disabled={pending || editing}
            aria-describedby={editing ? slugHintId : undefined}
            className="flex h-10 w-full rounded-md border border-line bg-bg-elevated px-3 py-2 text-sm text-fg transition-[border-color,box-shadow] duration-fast ease-out focus-visible:border-brand disabled:cursor-not-allowed disabled:opacity-50"
          >
            {CONTENT_KINDS.map((item) => (
              <option key={item} value={item}>
                {labels.kindOptions[item]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor={slugId}>{labels.slug}</Label>
          <Input
            id={slugId}
            ref={slugRef}
            name="slug"
            value={slug}
            onChange={handleSlugChange}
            placeholder={labels.slugPlaceholder}
            maxLength={CONTENT_SLUG_MAX}
            readOnly={editing}
            disabled={pending}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            aria-invalid={fieldErrors.slug === undefined ? undefined : true}
            aria-describedby={`${slugHintId}${fieldErrors.slug === undefined ? '' : ` ${slugErrorId}`}`}
            className={editing ? 'font-mono text-fg-muted' : 'font-mono'}
          />
        </div>
      </div>

      <p id={slugHintId} className="-mt-2 text-xs leading-relaxed text-fg-subtle">
        {editing ? labels.slugHintEdit : labels.slugHintCreate}
      </p>
      {fieldErrors.slug === undefined ? null : (
        <p id={slugErrorId} role="alert" className="-mt-2 text-xs text-danger">
          {fieldErrors.slug}
        </p>
      )}

      {/* 摘要 */}
      <div className="flex flex-col gap-2">
        <Label htmlFor={summaryId}>{labels.summary}</Label>
        <Textarea
          id={summaryId}
          name="summary"
          value={summary}
          onChange={(event) => {
            setSummary(event.target.value);
          }}
          placeholder={labels.summaryPlaceholder}
          maxLength={CONTENT_SUMMARY_MAX}
          rows={2}
          disabled={pending}
          countSlot
        />
      </div>

      {/* 正文 */}
      <div className="flex flex-col gap-2">
        <Label htmlFor={bodyId}>{labels.body}</Label>
        <Textarea
          id={bodyId}
          name="bodyMd"
          value={body}
          onChange={(event) => {
            setBody(event.target.value);
          }}
          placeholder={labels.bodyPlaceholder}
          maxLength={BODY_MAX}
          rows={8}
          disabled={pending}
          aria-describedby={bodyHintId}
          className="font-mono"
        />
        <p id={bodyHintId} className="text-xs leading-relaxed text-fg-subtle">
          {labels.bodyHint}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}
          {pending ? labels.saving : editing ? labels.editSubmit : labels.createSubmit}
        </Button>

        {editing && onCancel !== undefined ? (
          <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>
            {labels.cancelEdit}
          </Button>
        ) : null}
      </div>

      {/* 保存失败进 alert：读屏立刻打断；没有错误时不渲染空节点。 */}
      {formError === null ? null : (
        <p id={formErrorId} role="alert" className="text-sm text-danger">
          {formError}
        </p>
      )}
    </form>
  );
}

ContentEditor.displayName = 'ContentEditor';

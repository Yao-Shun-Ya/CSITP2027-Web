// 守的契约：/admin/content 的新建/编辑表单（AUDIT_eng.md 第四节「saveContentAction 无调用方 /
// 后台无新建入口」的回归）。
// 1. 新建：标题自动生成 slug（纯中文标题用 draft-<base36> 兜底），提交给 saveContentAction 的
//    载荷是 { kind, slug, title, summary, bodyMd }；成功后回调 version、router.refresh()、清空表单。
// 2. 校验：空标题/非法 slug 在客户端拦下并给出本地化错误，不发 action。
// 3. 编辑：kind/slug 锁定、保留原 lang；提交带原 kind/slug/lang 走 upsert（版本 +1）。
// 4. 失败：action 返回 !ok 时显示 alert 且不回调 onSaved。

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { ContentEditor, type ContentEditorLabels } from '@/app/(admin)/admin/content/_components/ContentEditor';
import type { Content } from '@/lib/shared/types';
import { renderWithI18n } from './helpers';

const mocks = vi.hoisted(() => ({
  saveContentAction: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('@/app/actions/admin/content', () => ({
  saveContentAction: mocks.saveContentAction,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));

const LABELS: ContentEditorLabels = {
  formLabelCreate: 'New draft form',
  formLabelEdit: 'Edit content form',
  descriptionCreate: 'Saved entries appear below as drafts.',
  descriptionEdit: 'Saving creates a new version.',
  title: 'Title',
  titlePlaceholder: 'Draft title',
  kind: 'Type',
  kindOptions: { paper: 'Paper', figure: 'Figure', milestone: 'Milestone', news: 'News' },
  slug: 'Slug',
  slugPlaceholder: 'audit-contract',
  slugHintCreate: 'Auto-filled from the title.',
  slugHintEdit: 'Locked while editing.',
  summary: 'Summary (optional)',
  summaryPlaceholder: 'One-sentence summary',
  body: 'Body (Markdown, optional)',
  bodyPlaceholder: 'Markdown body',
  bodyHint: 'Stored in the database only.',
  createSubmit: 'Save draft',
  editSubmit: 'Save changes',
  saving: 'Saving…',
  cancelEdit: 'Cancel',
  savedCreate: 'Saved as a draft (v{version}).',
  savedEdit: 'Changes saved (v{version}).',
  failed: 'Saving failed. Please try again.',
  titleRequired: 'Enter a title.',
  slugInvalid: 'Slug may contain only lowercase letters, digits, and hyphens.',
  slugTaken: 'A record with this type and slug already exists.',
};

const EXISTING: Content = {
  id: 7,
  kind: 'news',
  slug: 'existing-news',
  lang: 'en',
  title: 'Old title',
  summary: 'Old summary',
  bodyMd: 'Old body',
  payload: '{}',
  status: 'draft',
  version: 2,
  publishedAt: null,
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
};

function fill(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('ContentEditor（后台新建/编辑草稿）', () => {
  beforeEach(() => {
    mocks.saveContentAction.mockReset();
    mocks.refresh.mockReset();
  });

  it('新建：标题自动生成 slug，提交给 saveContentAction 并清空表单、回调版本号、refresh', async () => {
    mocks.saveContentAction.mockResolvedValue({ ok: true, data: { id: 1, version: 1 } });
    const onSaved = vi.fn();

    renderWithI18n(<ContentEditor mode="create" labels={LABELS} onSaved={onSaved} />);

    fill('Title', 'Audit Contract 2027');
    const slugInput = screen.getByLabelText('Slug') as HTMLInputElement;
    expect(slugInput.value).toBe('audit-contract-2027');

    fill('Summary (optional)', 'Short summary');
    fill('Body (Markdown, optional)', '# Body');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    await waitFor(() => {
      expect(mocks.saveContentAction).toHaveBeenCalledTimes(1);
    });
    expect(mocks.saveContentAction).toHaveBeenCalledWith({
      kind: 'paper',
      slug: 'audit-contract-2027',
      title: 'Audit Contract 2027',
      summary: 'Short summary',
      bodyMd: '# Body',
    });
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(1);
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);

    // 成功后新建表单清空（保留所选类型，方便连续录入）。
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Slug') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Summary (optional)') as HTMLTextAreaElement).value).toBe('');
    expect((screen.getByLabelText('Body (Markdown, optional)') as HTMLTextAreaElement).value).toBe('');
  });

  it('新建：纯中文标题的 slug 用 draft-<base36> 兜底；手动改 slug 后不再随标题覆盖', () => {
    renderWithI18n(<ContentEditor mode="create" labels={LABELS} />);

    fill('Title', '审计契约工作论文');
    const slugInput = screen.getByLabelText('Slug') as HTMLInputElement;
    expect(slugInput.value).toMatch(/^draft-[a-z0-9]+$/);

    fill('Slug', 'manual-slug');
    fill('Title', '审计契约工作论文（修订）');
    expect(slugInput.value).toBe('manual-slug');
  });

  it('校验：空标题与非法 slug 在客户端拦下，不发 action、显示本地化错误', async () => {
    renderWithI18n(<ContentEditor mode="create" labels={LABELS} />);

    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText('Enter a title.')).toBeTruthy();
    expect(mocks.saveContentAction).not.toHaveBeenCalled();

    fill('Title', 'Valid title');
    fill('Slug', 'Bad Slug');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText(LABELS.slugInvalid)).toBeTruthy();
    expect(mocks.saveContentAction).not.toHaveBeenCalled();

    // 清空 slug 后保存：重新按标题生成合法 slug 再提交。
    mocks.saveContentAction.mockResolvedValue({ ok: true, data: { id: 2, version: 1 } });
    fill('Slug', '');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => {
      expect(mocks.saveContentAction).toHaveBeenCalledWith({
        kind: 'paper',
        slug: 'valid-title',
        title: 'Valid title',
        summary: null,
        bodyMd: null,
      });
    });
  });

  it('编辑：kind/slug 锁定并保留原 lang，提交带原键走 upsert；取消触发 onCancel', async () => {
    mocks.saveContentAction.mockResolvedValue({ ok: true, data: { id: 7, version: 3 } });
    const onSaved = vi.fn();
    const onCancel = vi.fn();

    renderWithI18n(
      <ContentEditor mode="edit" content={EXISTING} labels={LABELS} onSaved={onSaved} onCancel={onCancel} />,
    );

    const kindSelect = screen.getByLabelText('Type') as HTMLSelectElement;
    const slugInput = screen.getByLabelText('Slug') as HTMLInputElement;
    expect(kindSelect.disabled).toBe(true);
    expect(kindSelect.value).toBe('news');
    expect(slugInput.readOnly).toBe(true);
    expect(slugInput.value).toBe('existing-news');

    fill('Title', 'New title');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(mocks.saveContentAction).toHaveBeenCalledTimes(1);
    });
    expect(mocks.saveContentAction).toHaveBeenCalledWith({
      kind: 'news',
      slug: 'existing-news',
      lang: 'en',
      title: 'New title',
      summary: 'Old summary',
      bodyMd: 'Old body',
    });
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(3);
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('新建：与已有中文记录同 kind+slug 时拦下（避免 upsert 改写旧记录），换标识后可保存', async () => {
    renderWithI18n(
      <ContentEditor
        mode="create"
        labels={LABELS}
        existingKeys={['paper:audit-contract', 'news:existing-news']}
      />,
    );

    fill('Title', 'Audit Contract');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText(LABELS.slugTaken)).toBeTruthy();
    expect(mocks.saveContentAction).not.toHaveBeenCalled();

    mocks.saveContentAction.mockResolvedValue({ ok: true, data: { id: 3, version: 1 } });
    fill('Slug', 'audit-contract-2');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => {
      expect(mocks.saveContentAction).toHaveBeenCalledWith({
        kind: 'paper',
        slug: 'audit-contract-2',
        title: 'Audit Contract',
        summary: null,
        bodyMd: null,
      });
    });
  });

  it('保存失败：显示 alert 文案，不回调 onSaved、不 refresh', async () => {
    mocks.saveContentAction.mockResolvedValue({
      ok: false,
      error: { code: 'INTERNAL', message: '保存失败' },
    });
    const onSaved = vi.fn();

    renderWithI18n(<ContentEditor mode="create" labels={LABELS} onSaved={onSaved} />);
    fill('Title', 'Valid title');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(await screen.findByText(LABELS.failed)).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

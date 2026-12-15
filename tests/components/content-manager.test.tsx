// 守的契约：/admin/content 的「新建草稿」入口在空库时也可见（AUDIT_eng.md：空库只渲染
// EmptyState、saveContentAction 无调用方）；新建成功后筛选回到「全部」、状态提示出现；
// 编辑按钮展开行内表单、保存后收起并把焦点还给该卡的「编辑」按钮。

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { ContentManager, type ContentManagerProps } from '@/app/(admin)/admin/content/_components/ContentManager';
import type { Content } from '@/lib/shared/types';
import { renderWithI18n } from './helpers';

const mocks = vi.hoisted(() => ({
  saveContentAction: vi.fn(),
  setContentStatusAction: vi.fn(),
  restoreRevisionAction: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('@/app/actions/admin/content', () => ({
  saveContentAction: mocks.saveContentAction,
  setContentStatusAction: mocks.setContentStatusAction,
  restoreRevisionAction: mocks.restoreRevisionAction,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));

const LABELS: ContentManagerProps['labels'] = {
  createHeading: 'New draft',
  listHeading: 'Content list',
  countLabel: '{count} entries',
  filterEmpty: 'No entries with this status.',
  empty: 'No content yet',
  emptyDescription: 'Content appears here once written through the admin.',
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
  publish: 'Publish',
  archive: 'Archive',
  edit: 'Edit',
  revisions: 'Revision history',
  restore: 'Roll back to this revision',
  failed: 'Something went wrong',
  all: 'All',
  filterBy: 'Filter by status',
  editor: {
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
  },
};

const DRAFT: Content = {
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

function renderManager(contents: Content[]): void {
  renderWithI18n(<ContentManager contents={contents} revisions={{}} labels={LABELS} />);
}

describe('ContentManager（/admin/content 新建 + 清单 + 编辑）', () => {
  beforeEach(() => {
    mocks.saveContentAction.mockReset();
    mocks.setContentStatusAction.mockReset();
    mocks.restoreRevisionAction.mockReset();
    mocks.refresh.mockReset();
  });

  it('空库：仍渲染「新建草稿」表单与空态（不是只有 EmptyState）', () => {
    renderManager([]);

    expect(screen.getByRole('heading', { name: 'New draft' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Content list' })).toBeTruthy();
    // 表单有可访问名称；编辑表单出现时可凭名称与新建表单区分。
    expect(screen.getByRole('form', { name: 'New draft form' })).toBeTruthy();
    expect(screen.getByLabelText('Title')).toBeTruthy();
    expect(screen.getByLabelText('Type')).toBeTruthy();
    expect(screen.getByLabelText('Slug')).toBeTruthy();
    expect(screen.getByLabelText('Summary (optional)')).toBeTruthy();
    expect(screen.getByLabelText('Body (Markdown, optional)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeTruthy();
    expect(screen.getByText('No content yet')).toBeTruthy();
    expect(screen.getByText('0 entries')).toBeTruthy();
  });

  it('新建成功后：筛选回到「全部」、出现草稿保存状态、新记录在清单中可见', async () => {
    mocks.saveContentAction.mockResolvedValue({ ok: true, data: { id: 8, version: 1 } });
    renderManager([DRAFT]);

    // 先切到「已发布」：草稿被筛掉。
    fireEvent.click(screen.getByRole('button', { name: 'Published' }));
    expect(screen.getByText('No entries with this status.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Fresh draft' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(await screen.findByText('Saved as a draft (v1).')).toBeTruthy();
    await waitFor(() => {
      expect(mocks.refresh).toHaveBeenCalledTimes(1);
    });
    // 筛选被拨回「全部」，原有的草稿卡片重新可见。
    expect(screen.getByText('Old title')).toBeTruthy();
    expect(screen.queryByText('No entries with this status.')).toBeNull();
  });

  it('编辑：点「编辑」展开行内表单；保存后收起、状态提示、焦点回到该卡「编辑」按钮', async () => {
    mocks.saveContentAction.mockResolvedValue({ ok: true, data: { id: 7, version: 3 } });
    renderManager([DRAFT]);

    const editButton = screen.getByRole('button', { name: 'Edit — Old title' });
    const card = editButton.closest('div.surface-card') as HTMLElement | null;
    if (card === null) {
      throw new Error('找不到内容卡片容器');
    }
    fireEvent.click(editButton);

    // 新建表单也在页面上（同样有 Title/Type/Slug 标签），编辑表单的控件在卡片内定位。
    const editForm = within(card).getByRole('form', { name: 'Edit content form' });
    expect(editForm).toBeTruthy();
    const titleInput = within(card).getByLabelText('Title') as HTMLInputElement;
    expect(titleInput.value).toBe('Old title');
    expect((within(card).getByLabelText('Slug') as HTMLInputElement).readOnly).toBe(true);
    expect((within(card).getByLabelText('Type') as HTMLSelectElement).disabled).toBe(true);

    fireEvent.change(titleInput, { target: { value: 'Updated title' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(mocks.saveContentAction).toHaveBeenCalledTimes(1);
    });
    expect(mocks.saveContentAction).toHaveBeenCalledWith({
      kind: 'news',
      slug: 'existing-news',
      lang: 'en',
      title: 'Updated title',
      summary: 'Old summary',
      bodyMd: 'Old body',
    });
    expect(await screen.findByText('Changes saved (v3).')).toBeTruthy();

    // 编辑表单收起，焦点回到「编辑」按钮；列表卡片仍在。
    const restoredEditButton = await screen.findByRole('button', { name: 'Edit — Old title' });
    await waitFor(() => {
      expect(document.activeElement).toBe(restoredEditButton);
    });
    const restoredCard = restoredEditButton.closest('div.surface-card');
    expect(restoredCard).not.toBeNull();
    expect(within(restoredCard as HTMLElement).getByText('Old title')).toBeTruthy();
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('取消编辑：不调用 action，表单收起、焦点回「编辑」按钮', async () => {
    renderManager([DRAFT]);

    fireEvent.click(screen.getByRole('button', { name: 'Edit — Old title' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    });
    expect(mocks.saveContentAction).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit — Old title' }));
    });
  });
});

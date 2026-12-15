import type { Metadata } from 'next';
import { getDb } from '@/lib/server/db';
import { listContents, listRevisions } from '@/lib/server/repositories/content';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import type { Content, ContentRevision } from '@/lib/shared/types';
import { ContentManager } from './_components/ContentManager';
import type { ContentEditorLabels } from './_components/ContentEditor';
import { DbUnavailableNotice } from '../_components/DbUnavailableNotice';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '内容管理',
  robots: { index: false, follow: false },
};

const PAGE_LIMIT = 100;

interface CopyEntry {
  zh: string;
  en: string;
}

const COPY = {
  subtitle: {
    zh: '内容来自数据库。前台由 content/ 下的 JSON 与 MDX 文件驱动；此处发布或归档只改数据库记录，不会出现在前台，重新构建也不会——两条数据源目前没有打通。',
    en: 'This list comes from the database. The public site is driven by JSON and MDX files under content/. Publishing or archiving here only changes the database record: it never reaches the public site, and a rebuild will not change that — the two sources are not bridged yet.',
  },
  createHeading: { zh: '新建草稿', en: 'New draft' },
  listHeading: { zh: '内容清单', en: 'Content list' },
  countLabel: { zh: '共 {count} 条', en: '{count} entries' },
  filterEmpty: { zh: '该状态下没有内容。', en: 'No entries with this status.' },
  edit: { zh: '编辑', en: 'Edit' },
  emptyDescription: {
    zh: '内容由后台写入后在这里管理。',
    en: 'Content appears here once it is written through the admin.',
  },
  dbTitle: { zh: '数据库不可用', en: 'Database unavailable' },
  dbDescription: {
    zh: '数据库尚未初始化或当前不可读，因此这里无法列出内容。这不等于「没有内容」，请先跑迁移或检查连接。',
    en: 'The database is not initialised or not readable, so content cannot be listed. This does not mean there is none — run the migrations or check the connection.',
  },
} satisfies Record<string, CopyEntry>;

/**
 * 新建/编辑表单文案（中英双份，与页面其余内联文案同口径）。
 * 表单只写数据库；「不影响前台」在每条说明里都明确写出，避免编辑误以为保存即发布。
 */
const EDITOR_COPY = {
  formLabelCreate: { zh: '新建草稿表单', en: 'New draft form' },
  formLabelEdit: { zh: '编辑内容表单', en: 'Edit content form' },
  descriptionCreate: {
    zh: '保存后进入下方清单（草稿），可继续编辑、发布、归档或回滚；只写数据库，不影响前台。',
    en: 'Saved entries appear in the list below as drafts and can be edited, published, archived, or rolled back. This writes to the database only; public pages are unchanged.',
  },
  descriptionEdit: {
    zh: '保存会生成新版本，旧版本可在「版本记录」里回滚；只写数据库，不影响前台。',
    en: 'Saving creates a new version; earlier versions can be rolled back from Revision history. This writes to the database only; public pages are unchanged.',
  },
  title: { zh: '标题', en: 'Title' },
  titlePlaceholder: {
    zh: '例如：审计契约工作论文（草稿）',
    en: 'e.g. Audit-contract working paper (draft)',
  },
  kind: { zh: '类型', en: 'Type' },
  kindPaper: { zh: '论文', en: 'Paper' },
  kindFigure: { zh: '图版', en: 'Figure' },
  kindMilestone: { zh: '里程碑', en: 'Milestone' },
  // 站内既有中文术语：news = 「动态」（messages 的 nav.news / news.title / content/site.json），
  // 不写「新闻」——也避免引入字体子集里没有的「闻」字。
  kindNews: { zh: '动态', en: 'News' },
  slug: { zh: '标识（slug）', en: 'Slug' },
  slugPlaceholder: { zh: 'audit-contract', en: 'audit-contract' },
  slugHintCreate: {
    zh: '小写字母、数字与连字符；随标题自动生成，可手动修改。',
    en: 'Lowercase letters, digits, and hyphens; filled from the title automatically and editable.',
  },
  slugHintEdit: {
    zh: '类型与标识决定记录键，编辑时锁定（改动会另建一条记录）；保存会生成新版本。',
    en: 'Type and slug form the record key and are locked while editing (changing them would create a separate record). Saving creates a new version.',
  },
  summary: { zh: '摘要（选填）', en: 'Summary (optional)' },
  summaryPlaceholder: { zh: '一句话摘要…', en: 'One-sentence summary…' },
  body: { zh: '正文（Markdown，选填）', en: 'Body (Markdown, optional)' },
  bodyPlaceholder: { zh: 'Markdown 正文…', en: 'Markdown body…' },
  bodyHint: {
    zh: '仅写入数据库，不会渲染到前台。',
    en: 'Stored in the database only; never rendered on the public site.',
  },
  createSubmit: { zh: '保存草稿', en: 'Save draft' },
  editSubmit: { zh: '保存修改', en: 'Save changes' },
  saving: { zh: '保存中…', en: 'Saving…' },
  cancelEdit: { zh: '取消', en: 'Cancel' },
  savedCreate: {
    zh: '已保存为草稿（v{version}），已加入下方清单。',
    en: 'Saved as a draft (v{version}) and added to the list below.',
  },
  savedEdit: { zh: '已保存修改（v{version}）。', en: 'Changes saved (v{version}).' },
  failed: { zh: '保存失败，请稍后重试。', en: 'Saving failed. Please try again.' },
  titleRequired: { zh: '请填写标题。', en: 'Enter a title.' },
  slugInvalid: {
    zh: '标识只能包含小写字母、数字与连字符，以字母或数字开头，最多 80 字符。',
    en: 'Slug may contain only lowercase letters, digits, and hyphens, must start with a letter or digit, and may be up to 80 characters.',
  },
  slugTaken: {
    zh: '已有同类型、同标识的中文记录；请换一个标识，或在下方清单里直接编辑它。',
    en: 'A Chinese record with this type and slug already exists. Choose another slug, or edit that entry in the list below.',
  },
} satisfies Record<string, CopyEntry>;

interface ContentData {
  available: boolean;
  contents: Content[];
  revisions: Record<number, ContentRevision[]>;
}

function readContents(): ContentData {
  try {
    const database = getDb();
    const contents = listContents({ limit: PAGE_LIMIT }, database).items;
    const revisions: Record<number, ContentRevision[]> = {};

    for (const content of contents) {
      revisions[content.id] = listRevisions(content.id, database);
    }

    return { available: true, contents, revisions };
  } catch {
    return { available: false, contents: [], revisions: {} };
  }
}

export default async function AdminContentPage(): Promise<React.ReactElement> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const { available, contents, revisions } = readContents();
  const text = (entry: CopyEntry): string => entry[locale];

  const editorLabels: ContentEditorLabels = {
    formLabelCreate: text(EDITOR_COPY.formLabelCreate),
    formLabelEdit: text(EDITOR_COPY.formLabelEdit),
    descriptionCreate: text(EDITOR_COPY.descriptionCreate),
    descriptionEdit: text(EDITOR_COPY.descriptionEdit),
    title: text(EDITOR_COPY.title),
    titlePlaceholder: text(EDITOR_COPY.titlePlaceholder),
    kind: text(EDITOR_COPY.kind),
    kindOptions: {
      paper: text(EDITOR_COPY.kindPaper),
      figure: text(EDITOR_COPY.kindFigure),
      milestone: text(EDITOR_COPY.kindMilestone),
      news: text(EDITOR_COPY.kindNews),
    },
    slug: text(EDITOR_COPY.slug),
    slugPlaceholder: text(EDITOR_COPY.slugPlaceholder),
    slugHintCreate: text(EDITOR_COPY.slugHintCreate),
    slugHintEdit: text(EDITOR_COPY.slugHintEdit),
    summary: text(EDITOR_COPY.summary),
    summaryPlaceholder: text(EDITOR_COPY.summaryPlaceholder),
    body: text(EDITOR_COPY.body),
    bodyPlaceholder: text(EDITOR_COPY.bodyPlaceholder),
    bodyHint: text(EDITOR_COPY.bodyHint),
    createSubmit: text(EDITOR_COPY.createSubmit),
    editSubmit: text(EDITOR_COPY.editSubmit),
    saving: text(EDITOR_COPY.saving),
    cancelEdit: text(EDITOR_COPY.cancelEdit),
    savedCreate: text(EDITOR_COPY.savedCreate),
    savedEdit: text(EDITOR_COPY.savedEdit),
    failed: text(EDITOR_COPY.failed),
    titleRequired: text(EDITOR_COPY.titleRequired),
    slugInvalid: text(EDITOR_COPY.slugInvalid),
    slugTaken: text(EDITOR_COPY.slugTaken),
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl font-bold text-fg">{t['admin.content.title']}</h1>
        <p className="text-sm text-fg-muted">{text(COPY.subtitle)}</p>
      </header>

      {available ? (
        <ContentManager
          contents={contents}
          revisions={revisions}
          labels={{
            createHeading: text(COPY.createHeading),
            listHeading: text(COPY.listHeading),
            countLabel: text(COPY.countLabel),
            filterEmpty: text(COPY.filterEmpty),
            empty: t['admin.content.empty'],
            emptyDescription: text(COPY.emptyDescription),
            draft: t['admin.content.status.draft'],
            published: t['admin.content.status.published'],
            archived: t['admin.content.status.archived'],
            publish: t['common.publish'],
            archive: t['common.archive'],
            edit: text(COPY.edit),
            revisions: t['admin.content.revisions'],
            restore: t['admin.content.restore'],
            failed: t['common.error'],
            all: t['common.all'],
            filterBy: t['admin.filterByStatus'],
            editor: editorLabels,
          }}
        />
      ) : (
        <DbUnavailableNotice title={text(COPY.dbTitle)} description={text(COPY.dbDescription)} />
      )}
    </div>
  );
}

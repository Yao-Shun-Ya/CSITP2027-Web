import type { ReactNode } from 'react';

export interface DbUnavailableNoticeProps {
  title: string;
  description: string;
}

/**
 * 后台的「数据不可用」状态。
 *
 * 后台最怕的不是报错，而是「看起来一切正常」：数据库没初始化时，
 * 如果各面板一律显示 0，管理员会以为真的没有待审核留言。
 * 所以统一用这条提示替代数字与列表，等数据库恢复后再显示真实内容。
 */
export function DbUnavailableNotice({ title, description }: DbUnavailableNoticeProps): ReactNode {
  return (
    <div
      role="status"
      className="surface-paper flex flex-col gap-2 border-dashed p-5"
    >
      <p className="eyebrow text-danger">{title}</p>
      <p className="text-sm leading-relaxed text-fg-muted">{description}</p>
    </div>
  );
}
DbUnavailableNotice.displayName = 'DbUnavailableNotice';

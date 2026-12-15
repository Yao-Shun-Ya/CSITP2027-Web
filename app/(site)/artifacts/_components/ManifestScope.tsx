import type { ReactNode } from 'react';
import { ScrollHint } from '@/components/ui/scroll-hint';
import type { ManifestScopeCopy } from './labels';

export interface ManifestScopeProps {
  copy: ManifestScopeCopy;
  /** 站内素材清单的条目数：服务端从 public/figures/manifest.json 与 public/data/manifest.json 数出来。 */
  siteEntries: number;
  /** 发布包 SHA256SUMS 的条目数：取自 claims（artifact.cxr_sha256_total），不在组件里写死。 */
  releaseEntries: string;
  /** 窄屏横滑提示（/artifacts 第三张表：这张两行表 min-w 34rem，390/320 下容器内横滑）。 */
  scrollHint?: string;
}

/**
 * 两份清单的对照。
 *
 * A-5 的根因不是文案太软，而是两个页面的「清单」被读成同一份：
 * /verify 按文件名匹配站内素材（图表 / CSV / 演示掩膜），发布包的 SHA256SUMS 不在其中。
 * 所以这里用一张两行表把「条目数 / 在哪验」并排放，条目数一律由页面从数据算出来。
 */
export function ManifestScope({ copy, siteEntries, releaseEntries, scrollHint }: ManifestScopeProps): ReactNode {
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <h3 className="font-serif text-base leading-snug font-semibold text-fg">{copy.heading}</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-xs">
          <caption className="pb-3 text-left leading-relaxed text-fg-subtle">{copy.caption}</caption>
          <thead>
            <tr className="border-y border-line bg-surface-2">
              <th scope="col" className="px-3 py-2 text-left font-medium text-fg-muted">
                {copy.headers.manifest}
              </th>
              <th scope="col" className="px-3 py-2 text-left font-medium text-fg-muted">
                {copy.headers.entries}
              </th>
              <th scope="col" className="px-3 py-2 text-left font-medium text-fg-muted">
                {copy.headers.where}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-line align-top">
              <th scope="row" className="px-3 py-2.5 text-left font-normal text-fg">
                {copy.site.manifest}
              </th>
              <td className="px-3 py-2.5">
                <span className="label-num text-fg">{siteEntries}</span>
              </td>
              <td className="px-3 py-2.5 leading-relaxed text-fg-muted">{copy.site.where}</td>
            </tr>
            <tr className="align-top">
              <th scope="row" className="px-3 py-2.5 text-left font-normal text-fg">
                {copy.release.manifest}
              </th>
              <td className="px-3 py-2.5">
                <span className="label-num text-fg">{releaseEntries}</span>
              </td>
              <td className="px-3 py-2.5 leading-relaxed text-fg-muted">{copy.release.where}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {scrollHint === undefined ? null : <ScrollHint>{scrollHint}</ScrollHint>}
    </div>
  );
}

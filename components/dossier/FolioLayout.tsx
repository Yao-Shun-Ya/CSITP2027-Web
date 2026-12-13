import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';
import { getServerDictionary } from '@/lib/i18n/server';

export interface FolioTocItem {
  id: string;
  label: string;
}

export interface FolioLayoutProps {
  children: ReactNode;
  /** 边注栏：口径、来源、禁止用法。窄屏时落到内容下方，内容不丢。 */
  aside?: ReactNode;
  /** 卷宗脊上的目录锚点。 */
  toc?: FolioTocItem[];
  folioNo?: string;
  folioTitle?: string;
  className?: string;
}

/**
 * 三栏骨架：卷宗脊 / 灯箱内容 / 边注栏。
 *
 * ≥1536 三栏；1280–1536 两栏（脊收起）；<1280 单栏，边注落到内容下方。
 * 边注永远在场——它是「数字不能脱离口径」这条命题的版式保证。
 */
export async function FolioLayout({
  children,
  aside,
  toc,
  folioNo,
  folioTitle,
  className,
}: FolioLayoutProps): Promise<ReactNode> {
  const t = await getServerDictionary();
  const hasSpine = toc !== undefined && toc.length > 0;

  return (
    <div className={cn('mx-auto w-full max-w-[96rem] px-4 sm:px-6 lg:px-8', className)}>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_18rem] 2xl:grid-cols-[11rem_minmax(0,1fr)_20rem]">
        {hasSpine ? (
          <nav
            aria-label={t['folio.toc']}
            className="hidden 2xl:col-start-1 2xl:block 2xl:self-start 2xl:sticky 2xl:top-24"
          >
            <div className="flex flex-col gap-3 border-l border-line pl-4">
              {folioNo === undefined ? null : (
                <p className="flex flex-col gap-1">
                  {/* 卷脊的「卷」必须走字典：这里是服务端组件，语言由 getServerDictionary 决定，
                      en 页写死中文会在 ≥1536px 的卷脊上露出一个「卷 01」。 */}
                  <span className="label-num text-fg-subtle">
                    {t['folio.volume']} {folioNo}
                  </span>
                  {folioTitle === undefined ? null : (
                    <span className="font-serif text-sm font-semibold text-fg">{folioTitle}</span>
                  )}
                </p>
              )}
              <ul className="flex flex-col gap-1.5">
                {toc.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="tick-hover block text-sm text-fg-muted transition-colors duration-fast hover:text-fg"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        ) : null}

        {/*
          folio-body：唯一作用是给「封面之后的第一节」去掉整档上间距。
          每一卷的结构都是「DossierCover（自带宽底边）+ 若干 Section（padding-block 4.5–6rem）」，
          两者叠起来会在首屏底部形成一条 96–128px 的纯空白带 —— 实测 9 卷都有，
          第一屏最后看到的是「两条线夹一段空气」。
          规则写在 app/globals.css 的 folio-body 工具类里（用 :first-of-type 精确命中第一节）。
        */}
        <div className={cn('folio-body min-w-0', hasSpine ? '2xl:col-start-2' : 'xl:col-start-1')}>{children}</div>

        {aside === undefined ? null : (
          <div
            className={cn(
              'xl:col-start-2 xl:sticky xl:top-24 xl:self-start',
              hasSpine && '2xl:col-start-3',
            )}
          >
            {aside}
          </div>
        )}
      </div>
    </div>
  );
}
FolioLayout.displayName = 'FolioLayout';

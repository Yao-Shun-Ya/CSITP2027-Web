'use client';

import { useCallback, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Map as MapIcon } from 'lucide-react';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/components/ui/cn';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { OPEN_ONBOARDING_EVENT } from './Onboarding';

export interface SealRailFolio {
  no: string;
  href: string;
  title: string;
  question: string;
}

export interface SealRailProps {
  folios: SealRailFolio[];
  className?: string;
}

function isActive(pathname: string, href: string): boolean {
  if (href === '/') {
    return pathname === '/';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * 骑缝章导航。
 *
 * 骑缝章是契约档案的做法：章盖在页边，每页只盖到一段，
 * 单看一页不完整，合起来才是一枚整章——它同时说明「这些页属于同一份档案」和「它们彼此独立」。
 * 桌面在右缘，移动在底部拇指区；点开是全站地图。
 */
export function SealRail({ folios, className }: SealRailProps): ReactNode {
  const pathname = usePathname();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  /**
   * 全站地图只有一个 Dialog（挂在两条 nav 之外），桌面与移动各用自己的按钮打开它。
   * 没有 Dialog.Trigger 时 Radix 不知道把焦点还给谁，所以打开瞬间记下被点的按钮，关闭时显式还焦。
   */
  const openerRef = useRef<HTMLButtonElement | null>(null);
  /** 两条 nav 各自的触发按钮：若打开后窗口跨过 lg 断点，回焦时要知道另一个按钮是谁。 */
  const desktopTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const current = folios.find((folio) => isActive(pathname, folio.href));

  const openMap = useCallback((event: MouseEvent<HTMLButtonElement>): void => {
    openerRef.current = event.currentTarget;
    setOpen(true);
  }, []);

  const closeMap = useCallback((): void => {
    setOpen(false);
  }, []);

  return (
    <>
      {/* 桌面：右缘竖向印章带 */}
      <nav
        aria-label={t('seal.rail')}
        data-print-hidden="true"
        className={cn(
          'fixed top-1/2 right-3 z-30 hidden -translate-y-1/2 flex-col items-end gap-1 lg:flex',
          className,
        )}
      >
        {folios.map((folio) => {
          const active = isActive(pathname, folio.href);
          return (
            <Link
              key={folio.href}
              href={folio.href}
              aria-label={`${t('folio.volume')} ${folio.no} ${folio.title}`}
              aria-current={active ? 'page' : undefined}
              className="group flex items-center gap-2 py-0.5"
            >
              {/* pointer-events-none：这行标签是 hover 才显形的，但它的盒子在
                  opacity-0 时仍然吃点击——实测它会盖住右侧边注卡片 118×299 的区域，
                  点边注里的链接会跳到别的卷。所以标签不接事件，只有右侧那根刻度可点。 */}
              <span
                className={cn(
                  'pointer-events-none rounded-sm border border-line bg-surface px-2 py-0.5 text-xs whitespace-nowrap opacity-0 transition-opacity duration-fast group-hover:opacity-100 group-focus-visible:opacity-100',
                  active ? 'text-fg' : 'text-fg-muted',
                )}
              >
                <span className="label-num mr-1.5 text-fg-subtle">{folio.no}</span>
                {folio.title}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'w-1.5 rounded-sm transition-all duration-fast',
                  active
                    ? 'h-8 bg-accent shadow-[0_0_14px_var(--accent)]'
                    : 'h-4 bg-line-strong group-hover:bg-fg-subtle',
                )}
              />
              {/* 视觉上是 6px 宽的刻度，热区补到 24px，满足触控最小目标 */}
              <span aria-hidden="true" className="-mr-3 h-6 w-3 shrink-0" />
            </Link>
          );
        })}

        <button
          ref={desktopTriggerRef}
          type="button"
          onClick={openMap}
          aria-label={t('seal.open')}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="pressable border-beam mt-2 inline-flex size-8 items-center justify-center rounded-sm border border-line bg-surface text-fg-muted transition-colors duration-fast hover:border-brand hover:text-brand"
        >
          <MapIcon className="size-4" aria-hidden="true" />
        </button>
      </nav>

      {/* 移动：底部拇指区 */}
      <nav
        aria-label={t('seal.rail')}
        data-print-hidden="true"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-glass backdrop-blur lg:hidden"
      >
        <div className="flex items-center gap-2 px-3 py-2">
          <span className="label-num shrink-0 text-fg-subtle">
            {/* 分母必须是卷总数（12），与 DossierCover 的「卷 NN / 12」同一口径。
                早前写 `folios.length - 1` 会显示成「/ 11」，同一屏出现两个分母。 */}
            {current === undefined ? '—' : current.no} / {String(folios.length)}
          </span>
          <span className="truncate text-xs text-fg">{current?.title ?? t('seal.map')}</span>
          <button
            ref={mobileTriggerRef}
            type="button"
            onClick={openMap}
            aria-label={t('seal.open')}
            aria-haspopup="dialog"
            aria-expanded={open}
            className="ml-auto inline-flex size-8 shrink-0 items-center justify-center rounded-sm border border-line bg-surface text-fg-muted [@media(pointer:coarse)]:size-11"
          >
            <MapIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
        {/*
         * 12 卷等分：320 宽时 px-3 + gap-1 只剩 21px/格（低于 24px 触控基准，只靠间距例外擦线）。
         * 只在 <360 档收紧水平内边距与格间距，每格回到 ~24.4px；不换行、不横向滚动。
         */}
        <ul className="flex gap-1 px-3 pb-2 max-[359px]:gap-px max-[359px]:px-2">
          {folios.map((folio) => {
            const active = isActive(pathname, folio.href);
            return (
              <li key={folio.href} className="flex-1">
                <Link
                  href={folio.href}
                  aria-label={`${t('folio.volume')} ${folio.no} ${folio.title}`}
                  aria-current={active ? 'page' : undefined}
                  /*
                   * 触控高度：粗指针下整格热区抬到 44px（min-h-11），横杠仍是 h-1.5 并垂直居中；
                   * flex 是必要的——横杠必须 w-full 才能保持原来的整格宽度，否则 flex 子项会塌成 0 宽。
                   * 宽度完全由 12 等分与 gap 决定，单行、不换行、不横向滚动。
                   */
                  className="flex items-center justify-center py-1.5 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:py-2.5"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'block h-1.5 w-full rounded-sm transition-colors duration-fast',
                      active ? 'bg-accent' : 'bg-line-strong',
                    )}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/*
       * 全站地图只挂一个 Dialog：
       * 旧写法在桌面/移动两条 nav 里各放一个 <Dialog open={open}>，打开时两个 Portal 同时挂载，
       * DOM 里会出现两个同名 role=dialog（另一个只靠 aria-hidden 藏起来）。
       * 现在 Dialog 提到两条 nav 之外，两个断点各用自己的按钮打开同一个对话框；
       * 不用 Dialog.Trigger 是因为 Radix 只记一个 triggerRef，焦点回焦由 openerRef 显式完成。
       */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={t('seal.map')}
          description={t('seal.mapDesc')}
          className="max-w-3xl"
          aria-modal="true"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            /*
             * 把焦点还给打开地图的那个按钮。若打开后窗口跨过 lg 断点，原来那个按钮会被 CSS 隐藏，
             * 对 display:none 元素调 focus() 不会改变 activeElement；此时依次试另一个断点的按钮，
             * 用「focus 后 activeElement 是否真的落到它身上」判断（jsdom 里首个候选就会成功）。
             */
            for (const candidate of [openerRef.current, desktopTriggerRef.current, mobileTriggerRef.current]) {
              if (candidate !== null && candidate.isConnected) {
                candidate.focus();
                if (document.activeElement === candidate) {
                  break;
                }
              }
            }
          }}
        >
          <FolioMap folios={folios} onNavigate={closeMap} />
        </DialogContent>
      </Dialog>
    </>
  );
}
SealRail.displayName = 'SealRail';

function FolioMap({ folios, onNavigate }: { folios: SealRailFolio[]; onNavigate: () => void }): ReactNode {
  const { t } = useI18n();

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid gap-3 sm:grid-cols-2">
        {folios.map((folio) => (
          <li key={folio.href}>
            <Link
              href={folio.href}
              onClick={onNavigate}
              className="surface-card flex h-full flex-col gap-1 p-3 transition-colors duration-fast hover:border-line-strong"
            >
              <span className="label-num text-fg-subtle">{folio.no}</span>
              <span className="font-serif text-base font-semibold text-fg">{folio.title}</span>
              <span className="text-xs leading-relaxed text-fg-muted">{folio.question}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs text-fg-subtle">{t('folio.independent')}</p>
        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(new Event(OPEN_ONBOARDING_EVENT));
          }}
          className="tick-hover text-xs text-brand"
        >
          {t('seal.howToRead')}
        </button>
      </div>
    </div>
  );
}

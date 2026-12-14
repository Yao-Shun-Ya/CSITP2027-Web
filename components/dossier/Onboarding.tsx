'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '@/lib/i18n/provider';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';

/** 外部（页脚、全站地图、首屏边注）用这个事件唤出导览。 */
export const OPEN_ONBOARDING_EVENT = 'csitp:open-onboarding';

interface Step {
  title: string;
  body: string;
}

/**
 * 导览：三步讲清「这是一份什么档案 / 12 卷怎么读 / 灯箱怎么用」。
 *
 * **它不再在首次访问时自动弹出。**
 * 理由是版面经济学：这个站的第一读者是评审与答辩组，他们点开链接的第一秒
 * 应该看到「这个项目在问什么」，而不是一个要先点「开始」的遮罩。
 * 导览改为「按需唤出」——入口在首页右栏边注（`OnboardingTrigger`）、
 * 页脚与全站地图弹窗里各有一处，读者想读时随时能读。
 *
 * 附带收益：原先「首次访问时在 effect 里同步 setState 打开弹窗」的写法
 * 会触发 react-hooks/set-state-in-effect（级联渲染），现在只剩事件监听，规则通过。
 */
export function Onboarding(): ReactNode {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  /**
   * 导览没有 Dialog.Trigger（由页脚 / 地图 / 边注派发自定义事件打开），Radix 的默认回焦
   * 找不到 triggerRef，关闭后焦点会掉到 BODY，下一次 Tab 被从页脚拽回页首。
   * 打开瞬间记下当前焦点元素，关闭时显式还回去。
   */
  const openerRef = useRef<HTMLElement | null>(null);

  const steps: Step[] = [
    { title: t('onboarding.step1.title'), body: t('onboarding.step1.body') },
    { title: t('onboarding.step2.title'), body: t('onboarding.step2.body') },
    { title: t('onboarding.step3.title'), body: t('onboarding.step3.body') },
  ];

  useEffect(() => {
    const onOpen = (): void => {
      // click 派发自定义事件时 activeElement 就是触发器；键盘 Enter 同理。
      openerRef.current =
        document.activeElement instanceof HTMLElement && document.activeElement !== document.body
          ? document.activeElement
          : null;
      setStep(0);
      setOpen(true);
    };

    window.addEventListener(OPEN_ONBOARDING_EVENT, onOpen);
    return () => {
      window.removeEventListener(OPEN_ONBOARDING_EVENT, onOpen);
    };
  }, []);

  const current = steps[step];
  const last = step === steps.length - 1;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
      }}
    >
      <DialogContent
        title={t('onboarding.title')}
        description={t('onboarding.subtitle')}
        className="max-w-md"
        onCloseAutoFocus={(event) => {
          const opener = openerRef.current;
          if (opener !== null && opener.isConnected) {
            event.preventDefault();
            opener.focus();
          }
        }}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            {steps.map((item, index) => (
              <span
                key={item.title}
                aria-hidden="true"
                className={index === step ? 'h-1.5 w-6 rounded-sm bg-brand' : 'h-1.5 w-3 rounded-sm bg-line-strong'}
              />
            ))}
            <span className="label-num ml-auto text-fg-subtle">
              {String(step + 1)} / {String(steps.length)}
            </span>
          </div>

          {current === undefined ? null : (
            <div className="flex flex-col gap-2">
              <h3 className="font-serif text-lg font-semibold text-fg">{current.title}</h3>
              <p className="text-sm leading-relaxed text-fg-muted">{current.body}</p>
            </div>
          )}
          {/* 翻步播报：标题/正文换了，但焦点仍在「下一步」上；单独播报步骤号与标题，避免逐字读正文。 */}
          <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
            {current === undefined ? '' : `${String(step + 1)} / ${String(steps.length)} · ${current.title}`}
          </p>

          <div className="flex items-center gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setOpen(false);
              }}
            >
              {t('onboarding.skip')}
            </Button>
            <div className="ml-auto flex items-center gap-2">
              {step === 0 ? null : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setStep((value) => Math.max(0, value - 1));
                  }}
                >
                  {t('onboarding.prev')}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (last) {
                    setOpen(false);
                    return;
                  }
                  setStep((value) => Math.min(steps.length - 1, value + 1));
                }}
              >
                {last ? t('onboarding.done') : t('onboarding.next')}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
Onboarding.displayName = 'Onboarding';

'use client';

import { useCallback, useRef, useState, type ComponentProps, type PointerEvent, type ReactNode } from 'react';
import { Slot } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './cn';

export const buttonVariants = cva(
  [
    'group relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden rounded-md',
    'font-medium whitespace-nowrap select-none',
    'pressable magnetic',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
    'disabled:pointer-events-none disabled:opacity-50',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
    // 触屏上保证 44px 的最小触控高度。
    '[@media(pointer:coarse)]:min-h-11',
  ],
  {
    variants: {
      variant: {
        primary: 'sheen bg-brand text-brand-fg hover:brightness-110 hover:shadow-glow',
        secondary: 'sheen border border-line bg-surface text-fg hover:border-brand/60 hover:bg-surface-2',
        ghost: 'text-fg hover:bg-surface-2',
        outline: 'border border-line-strong text-fg hover:border-brand hover:bg-surface-2',
        danger: 'bg-danger text-bg hover:brightness-110',
        // 朱砂：只用于裁决、阴性结果与口径警示，不做普通按钮。
        seal: 'sheen border border-accent text-accent hover:bg-accent-soft',
        link: 'text-brand underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 gap-1.5 px-3 text-xs',
        md: 'h-10 px-4 text-sm',
        lg: 'h-11 px-5 text-base',
        icon: 'size-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends ComponentProps<'button'>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

const MAGNET_STRENGTH = 4;

/**
 * 按钮：按下像盖章——从指针位置扩散一圈墨，同时整体下压；
 * 悬停时一道光扫过，并轻微被指针吸引（磁吸位移只写 CSS 变量）。
 *
 * 外层 span 承载波纹层与指针事件，Slot 仍然只接收一个子元素，asChild 语义不变。
 */
export function Button({
  className,
  variant,
  size,
  asChild = false,
  onPointerDown,
  onPointerMove,
  onPointerLeave,
  ...props
}: ButtonProps): ReactNode {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const nextId = useRef(0);
  const hostRef = useRef<HTMLSpanElement | null>(null);

  const host = useCallback((node: HTMLSpanElement | null): void => {
    hostRef.current = node;
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLSpanElement>): void => {
    const target = hostRef.current;
    if (target !== null) {
      const rect = target.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const id = nextId.current;
      nextId.current += 1;

      setRipples((current) => [
        ...current,
        { id, x: event.clientX - rect.left, y: event.clientY - rect.top, size },
      ]);

      window.setTimeout(() => {
        setRipples((current) => current.filter((ripple) => ripple.id !== id));
      }, 620);
    }

    onPointerDown?.(event as unknown as PointerEvent<HTMLButtonElement>);
  };

  const handlePointerMove = (event: PointerEvent<HTMLSpanElement>): void => {
    const target = hostRef.current;
    if (target !== null) {
      const rect = target.getBoundingClientRect();
      const halfWidth = rect.width / 2 === 0 ? 1 : rect.width / 2;
      const halfHeight = rect.height / 2 === 0 ? 1 : rect.height / 2;
      const offsetX = ((event.clientX - (rect.left + halfWidth)) / halfWidth) * MAGNET_STRENGTH;
      const offsetY = ((event.clientY - (rect.top + halfHeight)) / halfHeight) * MAGNET_STRENGTH;

      target.style.setProperty(
        '--press-x',
        `${Math.max(-MAGNET_STRENGTH, Math.min(MAGNET_STRENGTH, offsetX)).toFixed(2)}px`,
      );
      target.style.setProperty(
        '--press-y',
        `${Math.max(-MAGNET_STRENGTH, Math.min(MAGNET_STRENGTH, offsetY)).toFixed(2)}px`,
      );
    }

    onPointerMove?.(event as unknown as PointerEvent<HTMLButtonElement>);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLSpanElement>): void => {
    const target = hostRef.current;
    if (target !== null) {
      target.style.setProperty('--press-x', '0px');
      target.style.setProperty('--press-y', '0px');
    }

    onPointerLeave?.(event as unknown as PointerEvent<HTMLButtonElement>);
  };

  const classes = cn(buttonVariants({ variant, size }), className);
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <span
      ref={host}
      className="relative inline-flex overflow-hidden rounded-md"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <Comp className={classes} {...props} />
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          aria-hidden="true"
          className="ripple-dot"
          style={{
            left: `${ripple.x.toFixed(1)}px`,
            top: `${ripple.y.toFixed(1)}px`,
            width: `${ripple.size.toFixed(1)}px`,
            height: `${ripple.size.toFixed(1)}px`,
          }}
        />
      ))}
    </span>
  );
}
Button.displayName = 'Button';

'use client';

import { useState, type ChangeEvent, type ComponentProps, type ReactNode } from 'react';
import { cn } from './cn';

export interface TextareaProps extends ComponentProps<'textarea'> {
  /** 字数统计插槽：传函数可以拿到当前字数自己排版，传节点则原样渲染。 */
  countSlot?: ReactNode | ((count: number) => ReactNode);
}

/**
 * 计数走内部 state：非受控用法也能显示字数。
 * 受控（传了 value）时以 value 为准，不重复维护一份。
 */
export function Textarea({
  className,
  countSlot,
  value,
  defaultValue,
  onChange,
  maxLength,
  ...props
}: TextareaProps): ReactNode {
  const [inner, setInner] = useState(() =>
    typeof defaultValue === 'string' ? defaultValue : '',
  );
  const current = typeof value === 'string' ? value : inner;
  const count = current.length;

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    if (value === undefined) {
      setInner(event.target.value);
    }
    onChange?.(event);
  };

  return (
    <div className="relative w-full">
      <textarea
        className={cn(
          'flex min-h-24 w-full rounded-md border border-line bg-bg-elevated px-3 py-2 text-sm text-fg',
          'placeholder:text-fg-subtle',
          'transition-[border-color,box-shadow] duration-fast ease-out',
          'focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:opacity-50',
          countSlot !== undefined && 'pb-8',
          className,
        )}
        {...(value === undefined ? { defaultValue } : { value })}
        maxLength={maxLength}
        onChange={handleChange}
        {...props}
      />
      {countSlot !== undefined ? (
        <div className="pointer-events-none absolute right-3 bottom-2 text-xs text-fg-subtle tabular">
          {typeof countSlot === 'function'
            ? countSlot(count)
            : maxLength === undefined
              ? countSlot
              : `${String(count)} / ${String(maxLength)}`}
        </div>
      ) : null}
    </div>
  );
}
Textarea.displayName = 'Textarea';

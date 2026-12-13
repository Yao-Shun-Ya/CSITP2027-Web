'use client';

import { createContext, useContext, useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import { motion } from 'motion/react';
import { cn } from './cn';

const TabsIndicatorContext = createContext<{ value: string; layoutId: string }>({
  value: '',
  layoutId: '',
});

export type TabsProps = ComponentProps<typeof TabsPrimitive.Root>;

/**
 * 自己在外面包一层 value：指示条需要知道当前选中项，
 * 而 Radix 只把状态写在 data-state 上，拿不到 React 侧的布尔值。
 */
export function Tabs({
  className,
  value,
  defaultValue,
  onValueChange,
  ...props
}: TabsProps): ReactNode {
  const [inner, setInner] = useState(defaultValue ?? '');
  const layoutId = useId();
  const active = value ?? inner;

  const handleChange = (next: string): void => {
    if (value === undefined) {
      setInner(next);
    }
    onValueChange?.(next);
  };

  return (
    <TabsIndicatorContext.Provider value={{ value: active, layoutId }}>
      <TabsPrimitive.Root
        className={cn('flex flex-col gap-4', className)}
        value={active}
        onValueChange={handleChange}
        {...props}
      />
    </TabsIndicatorContext.Provider>
  );
}
Tabs.displayName = 'Tabs';

export type TabsListProps = ComponentProps<typeof TabsPrimitive.List>;

export function TabsList({ className, ...props }: TabsListProps): ReactNode {
  return (
    <TabsPrimitive.List
      className={cn(
        'inline-flex items-center gap-1 rounded-lg border border-line bg-surface-2 p-1',
        className,
      )}
      {...props}
    />
  );
}
TabsList.displayName = 'TabsList';

export type TabsTriggerProps = ComponentProps<typeof TabsPrimitive.Trigger>;

export function TabsTrigger({ className, children, value, ...props }: TabsTriggerProps): ReactNode {
  const indicator = useContext(TabsIndicatorContext);
  const active = indicator.value === value;

  return (
    <TabsPrimitive.Trigger
      className={cn(
        'relative inline-flex items-center justify-center rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap',
        'text-fg-muted transition-colors duration-fast ease-out',
        'hover:text-fg data-[state=active]:text-fg',
        'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
        'disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      value={value}
      {...props}
    >
      {children}
      {active ? (
        <motion.span
          aria-hidden="true"
          layoutId={indicator.layoutId}
          className="absolute inset-0 -z-10 rounded-md bg-surface shadow-card"
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        />
      ) : null}
    </TabsPrimitive.Trigger>
  );
}
TabsTrigger.displayName = 'TabsTrigger';

export type TabsContentProps = ComponentProps<typeof TabsPrimitive.Content>;

export function TabsContent({ className, ...props }: TabsContentProps): ReactNode {
  return (
    <TabsPrimitive.Content
      className={cn('focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none', className)}
      {...props}
    />
  );
}
TabsContent.displayName = 'TabsContent';

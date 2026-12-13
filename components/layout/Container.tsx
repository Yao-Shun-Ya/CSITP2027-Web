import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export type ContainerSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

export interface ContainerProps {
  children: ReactNode;
  size?: ContainerSize;
  className?: string;
}

const SIZE_CLASS: Record<ContainerSize, string> = {
  sm: 'max-w-3xl',
  md: 'max-w-5xl',
  lg: 'max-w-7xl',
  xl: 'max-w-[96rem]',
  full: 'max-w-none',
};

export function Container({ children, size = 'lg', className }: ContainerProps): ReactNode {
  return (
    <div className={cn('mx-auto w-full px-4 sm:px-6 lg:px-8', SIZE_CLASS[size], className)}>
      {children}
    </div>
  );
}
Container.displayName = 'Container';

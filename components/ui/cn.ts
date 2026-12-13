import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** 合并类名：clsx 负责条件，tailwind-merge 负责让调用方覆盖默认变体。 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

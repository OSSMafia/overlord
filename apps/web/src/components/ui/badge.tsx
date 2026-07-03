import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const badge = cva(
  'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
  {
    variants: {
      tone: {
        neutral: 'bg-[var(--color-muted)] text-[var(--color-fg-muted)] ring-[var(--color-border)]',
        success: 'bg-green-500/10 text-green-600 ring-green-500/20 dark:text-green-400',
        warning: 'bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400',
        danger: 'bg-red-500/10 text-red-600 ring-red-500/20 dark:text-red-400',
        critical: 'bg-rose-600/15 text-rose-700 ring-rose-600/25 dark:text-rose-400',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export interface BadgeProps extends ComponentProps<'span'>, VariantProps<typeof badge> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badge({ tone }), className)} {...props} />;
}

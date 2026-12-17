'use client';

import * as TabsPrimitive from '@radix-ui/react-tabs';
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ComponentRef,
} from 'react';

export const Tabs = forwardRef<
  ComponentRef<typeof TabsPrimitive.Root>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Root>
>(({ className = '', ...props }, ref) => (
  <TabsPrimitive.Root
    ref={ref}
    className={[
      'flex min-w-0 flex-col gap-4',
      'data-[orientation=vertical]:flex-row',
      className,
    ].join(' ')}
    {...props}
  />
));

Tabs.displayName = 'Tabs';

export const TabsList = forwardRef<
  ComponentRef<typeof TabsPrimitive.List>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className = '', ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={[
      'inline-flex w-fit max-w-full shrink-0 items-center gap-1',
      'overflow-x-auto overflow-y-hidden rounded-xl border border-[var(--border)]',
      'bg-[var(--muted)] p-1 text-[var(--muted-fg)]',
      'data-[orientation=vertical]:flex-col',
      'data-[orientation=vertical]:items-stretch',
      'data-[orientation=vertical]:overflow-x-visible',
      className,
    ].join(' ')}
    {...props}
  />
));

TabsList.displayName = 'TabsList';

export const TabsTrigger = forwardRef<
  ComponentRef<typeof TabsPrimitive.Trigger>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className = '', ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={[
      'inline-flex min-h-9 shrink-0 items-center justify-center gap-2',
      'rounded-lg border border-transparent px-3 py-2',
      'text-sm leading-5 font-medium whitespace-nowrap',
      'text-[var(--muted-fg)] transition-colors',
      'hover:text-[var(--fg)]',
      'focus-visible:ring-2 focus-visible:ring-inset',
      'focus-visible:ring-[var(--ring)] focus-visible:outline-none',
      'data-[state=active]:border-[var(--border)]',
      'data-[state=active]:bg-[var(--card)]',
      'data-[state=active]:text-[var(--primary)]',
      'data-[state=active]:shadow-sm',
      'disabled:pointer-events-none disabled:opacity-50',
      className,
    ].join(' ')}
    {...props}
  />
));

TabsTrigger.displayName = 'TabsTrigger';

export const TabsContent = forwardRef<
  ComponentRef<typeof TabsPrimitive.Content>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className = '', ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={[
      'min-w-0 flex-1 rounded-xl text-[var(--fg)]',
      'focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
      'focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]',
      'focus-visible:outline-none',
      className,
    ].join(' ')}
    {...props}
  />
));

TabsContent.displayName = 'TabsContent';

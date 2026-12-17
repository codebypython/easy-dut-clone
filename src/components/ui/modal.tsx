'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';

const modalWidths = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  '2xl': 'max-w-2xl',
} as const;

export type ModalSize = keyof typeof modalWidths;

export interface ModalProps {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  onClose?: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
  className?: string;
  closeLabel?: string;
}

export function Modal({
  open,
  onOpenChange,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  className = '',
  closeLabel = 'Close dialog',
}: ModalProps) {
  const previousFocus = useRef<HTMLElement | null>(null);
  const hasDescription = description !== undefined && description !== null;

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange?.(nextOpen);
    if (!nextOpen) onClose?.();
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange} modal>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
        />

        <Dialog.Content
          className={[
            'fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)]',
            'w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2',
            'flex-col overflow-hidden rounded-2xl border shadow-2xl',
            'border-[var(--border)] bg-[var(--card)] text-[var(--card-fg)]',
            'focus:outline-none',
            modalWidths[size],
            className,
          ].join(' ')}
          {...(!hasDescription ? { 'aria-describedby': undefined } : {})}
          onOpenAutoFocus={() => {
            const activeElement = document.activeElement;

            previousFocus.current =
              activeElement instanceof HTMLElement ? activeElement : null;
          }}
          onCloseAutoFocus={(event) => {
            const element = previousFocus.current;

            if (element?.isConnected) {
              event.preventDefault();
              element.focus({ preventScroll: true });
            }

            previousFocus.current = null;
          }}
        >
          <header className="relative shrink-0 border-b border-[var(--border)] px-5 py-5 pr-16 sm:px-6 sm:pr-16">
            <Dialog.Title className="text-lg leading-6 font-semibold tracking-tight">
              {title}
            </Dialog.Title>

            {hasDescription && (
              <Dialog.Description className="mt-1.5 text-sm leading-5 text-[var(--muted-fg)]">
                {description}
              </Dialog.Description>
            )}

            <Dialog.Close
              type="button"
              aria-label={closeLabel}
              className="absolute top-4 right-4 inline-flex size-9 items-center justify-center rounded-lg text-[var(--muted-fg)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--fg)] focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:outline-none"
            >
              <X size={20} strokeWidth={1.5} aria-hidden="true" />
            </Dialog.Close>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6">
            {children}
          </div>

          {footer !== undefined && footer !== null && (
            <footer className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-[var(--border)] px-5 py-4 sm:px-6">
              {footer}
            </footer>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const ModalClose = Dialog.Close;

export default Modal;

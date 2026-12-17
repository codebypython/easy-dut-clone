'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { CircleAlert, CircleCheck, Download, LoaderCircle, Upload } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import {
  downloadBackupJson,
  parseAndValidateBackup,
  restoreBackupPayload,
} from '@/lib/storage';

interface BackupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRestored: () => void;
}

type Feedback = {
  type: 'success' | 'error';
  message: string;
};

type Operation = 'export' | 'import' | null;

export function BackupModal({
  open,
  onOpenChange,
  onRestored,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [operation, setOperation] = useState<Operation>(null);

  const busy = operation !== null;

  function handleOpenChange(nextOpen: boolean) {
    if (busy) return;

    if (!nextOpen) {
      setFeedback(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }

    onOpenChange(nextOpen);
  }

  async function handleExport() {
    if (busy) return;

    setOperation('export');
    setFeedback(null);

    try {
      await downloadBackupJson();
      setFeedback({
        type: 'success',
        message: 'Đã xuất file sao lưu JSON thành công.',
      });
    } catch (error: unknown) {
      setFeedback({
        type: 'error',
        message:
          error instanceof Error
            ? `Không thể xuất dữ liệu: ${error.message}`
            : 'Không thể xuất dữ liệu. Vui lòng thử lại.',
      });
    } finally {
      setOperation(null);
    }
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';

    if (!file || busy) return;

    setFeedback(null);

    if (!file.name.toLowerCase().endsWith('.json')) {
      setFeedback({
        type: 'error',
        message: 'Định dạng file không hợp lệ. Vui lòng chọn file JSON.',
      });
      return;
    }

    setOperation('import');

    try {
      const text = await file.text();
      const payload = await parseAndValidateBackup(text);

      const confirmed = window.confirm(
        'Khôi phục dữ liệu từ file JSON sẽ thay thế dữ liệu hiện tại trên thiết bị này. Bạn có muốn tiếp tục không?',
      );

      if (!confirmed) return;

      await restoreBackupPayload(payload);
      onRestored();

      setFeedback({
        type: 'success',
        message: 'Đã khôi phục dữ liệu thành công.',
      });
    } catch (error: unknown) {
      setFeedback({
        type: 'error',
        message:
          error instanceof SyntaxError
            ? 'File JSON không hợp lệ hoặc đã bị hỏng.'
            : error instanceof Error
              ? `Không thể khôi phục dữ liệu: ${error.message}`
              : 'Không thể khôi phục dữ liệu. Vui lòng kiểm tra file sao lưu.',
      });
    } finally {
      setOperation(null);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={handleOpenChange}
      title="Sao lưu & Khôi phục dữ liệu"
    >
      <div className="space-y-5" aria-busy={busy}>
        <p className="text-sm leading-6 text-[var(--muted-fg)]">
          Xuất dữ liệu hiện tại thành file JSON để lưu trữ hoặc chuyển sang
          thiết bị khác. Mọi thao tác đều được thực hiện tại trình duyệt.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--fg)] px-4 py-2.5 text-sm font-medium text-[var(--bg)] transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {operation === 'export' ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="size-4" aria-hidden="true" />
            )}
            Xuất file JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 py-2.5 text-sm font-medium text-[var(--fg)] transition-colors hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {operation === 'import' ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-4" aria-hidden="true" />
            )}
            Nhập file JSON
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImport}
            disabled={busy}
            aria-label="Chọn file JSON để khôi phục dữ liệu"
            className="hidden"
          />
        </div>

        <p className="text-xs leading-5 text-[var(--muted-fg)]">
          Lưu ý: Khôi phục dữ liệu sẽ thay thế dữ liệu hiện tại. Bạn nên xuất
          một bản sao lưu trước khi nhập file mới.
        </p>

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm leading-5 ${
              feedback.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                : 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400'
            }`}
          >
            {feedback.type === 'success' ? (
              <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            ) : (
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0 break-words">{feedback.message}</span>
          </div>
        )}

        <div className="flex justify-end border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            disabled={busy}
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--fg)] transition-colors hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Đóng
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default BackupModal;

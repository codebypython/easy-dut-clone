'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, Check, Copy, Download, ExternalLink } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { DKHP_CONSOLE_SCRIPT } from '@/lib/sample-data';
import { buildScheduleIcs, downloadTextFile } from '@/lib/ics-export';
import type { ScheduleCourse } from '@/lib/types';

interface ScheduleModalProps {
  open: boolean;
  onClose: () => void;
}

interface ScheduleIcsModalProps extends ScheduleModalProps {
  courses: ScheduleCourse[];
}

function getNextMonday(): string {
  const date = new Date();
  const daysUntilMonday = (8 - date.getDay()) % 7 || 7;
  date.setDate(date.getDate() + daysUntilMonday);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function ScheduleGuideModal({ open, onClose }: ScheduleModalProps) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  useEffect(() => {
    if (copyStatus === 'idle') return;

    const timeout = window.setTimeout(() => setCopyStatus('idle'), 3000);
    return () => window.clearTimeout(timeout);
  }, [copyStatus]);

  async function handleCopyScript() {
    try {
      await navigator.clipboard.writeText(DKHP_CONSOLE_SCRIPT);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Hướng dẫn lấy dữ liệu">
      <div className="space-y-5 text-sm text-[var(--foreground)]">
        <ol className="list-decimal space-y-3 pl-5 leading-6 marker:font-semibold">
          <li>
            Truy cập{' '}
            <a
              href="https://dk.dut.udn.vn"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--primary)] underline-offset-4 hover:underline"
            >
              dk.dut.udn.vn
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>{' '}
            và đăng nhập bằng tài khoản sinh viên của bạn.
          </li>
          <li>
            Mở trang <strong>DKHPTV</strong> và chọn học kỳ cần lấy thời khóa biểu.
          </li>
          <li>
            Bôi đen toàn bộ bảng đăng ký học phần, bao gồm cả tiêu đề và các dòng học phần.
          </li>
          <li>
            Nhấn <kbd className="rounded border border-[var(--border)] bg-[var(--muted)] px-1.5 py-0.5 font-mono text-xs">Ctrl + C</kbd>{' '}
            để sao chép bảng dữ liệu.
          </li>
          <li>
            Quay lại Easy DUT, dán dữ liệu vào ô nhập bằng{' '}
            <kbd className="rounded border border-[var(--border)] bg-[var(--muted)] px-1.5 py-0.5 font-mono text-xs">Ctrl + V</kbd>{' '}
            và tiến hành tạo thời khóa biểu.
          </li>
        </ol>

        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--muted)] p-4">
          <h3 className="font-semibold">Sao chép bằng script</h3>
          <p className="leading-6 text-[var(--muted-foreground)]">
            Nếu không thể sao chép bảng trực tiếp, bạn có thể sử dụng script hỗ trợ lấy dữ liệu DKHPTV. Hãy kiểm tra nội dung script trước khi sử dụng và không chia sẻ thông tin đăng nhập của bạn.
          </p>

          <details className="text-sm">
            <summary className="cursor-pointer font-medium text-[var(--primary)]">
              Xem nội dung script
            </summary>
            <pre className="mt-3 max-h-48 overflow-auto rounded-lg border border-[var(--border)] bg-[var(--card)] p-3 font-mono text-xs leading-5">
              <code>{DKHP_CONSOLE_SCRIPT}</code>
            </pre>
          </details>

          <button
            type="button"
            onClick={handleCopyScript}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-medium text-[var(--primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            {copyStatus === 'copied' ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            {copyStatus === 'copied' ? 'Đã chép script' : 'Chép script'}
          </button>

          <div aria-live="polite">
            {copyStatus === 'error' && (
              <p className="flex items-start gap-2 text-sm text-[var(--destructive)]">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                Không thể sao chép tự động. Vui lòng mở nội dung script và sao chép thủ công.
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border)] px-4 py-2 font-medium transition-colors hover:bg-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            Đóng
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function ScheduleIcsModal({ open, onClose, courses }: ScheduleIcsModalProps) {
  const [week1Date, setWeek1Date] = useState(getNextMonday);
  const [error, setError] = useState<string | null>(null);

  function handleDownload() {
    setError(null);

    if (!week1Date) {
      setError('Vui lòng chọn ngày Thứ 2 của Tuần 1.');
      return;
    }

    const selectedDate = new Date(`${week1Date}T00:00:00`);

    if (Number.isNaN(selectedDate.getTime()) || selectedDate.getDay() !== 1) {
      setError('Ngày bắt đầu Tuần 1 phải là Thứ 2.');
      return;
    }

    if (courses.length === 0) {
      setError('Chưa có học phần để xuất lịch.');
      return;
    }

    try {
      const ics = buildScheduleIcs(courses, week1Date);
      downloadTextFile('thoi-khoa-bieu-dut.ics', ics, 'text/calendar;charset=utf-8');
      onClose();
    } catch {
      setError('Không thể xuất file lịch. Vui lòng kiểm tra dữ liệu và thử lại.');
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Xuất file .ics">
      <div className="space-y-5 text-sm text-[var(--foreground)]">
        <div className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--muted)] p-4">
          <CalendarDays className="mt-0.5 size-5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
          <p className="leading-6 text-[var(--muted-foreground)]">
            Xuất thời khóa biểu thành file .ics để nhập vào Google Calendar, Apple Calendar hoặc Microsoft Outlook.
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="schedule-week-one-date" className="block font-medium">
            Ngày Thứ 2 của Tuần 1
          </label>
          <input
            id="schedule-week-one-date"
            type="date"
            required
            value={week1Date}
            onChange={(event) => {
              setWeek1Date(event.target.value);
              setError(null);
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'schedule-date-help schedule-ics-error' : 'schedule-date-help'}
            className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] outline-none transition-colors focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20"
          />
          <p id="schedule-date-help" className="text-xs leading-5 text-[var(--muted-foreground)]">
            Chọn đúng ngày bắt đầu Tuần 1 theo kế hoạch học tập của học kỳ để các buổi học được xếp đúng lịch.
          </p>
        </div>

        <p className="text-[var(--muted-foreground)]">
          Số học phần: <strong className="text-[var(--foreground)]">{courses.length}</strong>
        </p>

        {error && (
          <p id="schedule-ics-error" role="alert" className="flex items-start gap-2 text-sm text-[var(--destructive)]">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-3 border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border)] px-4 py-2 font-medium transition-colors hover:bg-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!week1Date || courses.length === 0}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2 font-medium text-[var(--primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="size-4" aria-hidden="true" />
            Tải file .ics
          </button>
        </div>
      </div>
    </Modal>
  );
}

'use client';

import { useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardCopy,
  FileSpreadsheet,
  GraduationCap,
  Info,
  ListPlus,
  Replace,
} from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { OcrDropzone } from '@/components/ocr-dropzone';
import { SAMPLE_GPA_TSV, SV_GRADE_CONSOLE_SCRIPT } from '@/lib/sample-data';

export interface TranscriptImportModalProps {
  open: boolean;
  onClose: () => void;
  value: string;
  onChange: (value: string) => void;
  onImport: (mode: 'merge' | 'replace') => void | Promise<void>;
  parseError?: string | null;
  isImporting?: boolean;
}

export interface DutScaleModalProps {
  open: boolean;
  onClose: () => void;
}

const DUT_SCALE = [
  { letter: 'A+', range: '9.5 – 10.0', points: '4.0' },
  { letter: 'A', range: '8.5 – <9.5', points: '4.0' },
  { letter: 'B+', range: '8.0 – <8.5', points: '3.5' },
  { letter: 'B', range: '7.0 – <8.0', points: '3.0' },
  { letter: 'C+', range: '6.5 – <7.0', points: '2.5' },
  { letter: 'C', range: '5.5 – <6.5', points: '2.0' },
  { letter: 'D+', range: '5.0 – <5.5', points: '1.5' },
  { letter: 'D', range: '4.0 – <5.0', points: '1.0' },
  { letter: 'F', range: '0.0 – <4.0', points: '0.0' },
] as const;

const DEGREE_RANKS = [
  { name: 'Xuất sắc', range: '>= 3.60' },
  { name: 'Giỏi', range: '3.20 – 3.59' },
  { name: 'Khá', range: '2.50 – 3.19' },
  { name: 'Trung bình', range: '2.00 – 2.49' },
] as const;

const secondaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm font-medium transition-colors hover:bg-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50';

export function TranscriptImportModal({
  open,
  onClose,
  value,
  onChange,
  onImport,
  parseError,
  isImporting = false,
}: TranscriptImportModalProps) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const busy = isImporting || submitting;
  const canImport = value.trim().length > 0 && !busy;
  const error = submitError || parseError;

  function updateValue(next: string) {
    setSubmitError(null);
    onChange(next);
  }

  function appendOcrText(text: string) {
    const recognized = text.trim();
    if (!recognized) return;
    updateValue([value.trimEnd(), recognized].filter(Boolean).join('\n'));
  }

  async function copyScript() {
    try {
      await navigator.clipboard.writeText(SV_GRADE_CONSOLE_SCRIPT);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  async function handleImport(mode: 'merge' | 'replace') {
    if (!canImport) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onImport(mode);
    } catch (cause: unknown) {
      setSubmitError(
        cause instanceof Error ? cause.message : 'Không thể nhập bảng điểm. Vui lòng kiểm tra lại dữ liệu.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    if (busy) return;
    setCopyStatus('idle');
    setSubmitError(null);
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Dán hoặc quét nhiều ảnh bảng điểm sv.dut.udn.vn"
    >
      <div className="space-y-5 text-[var(--foreground)]">
        <p className="text-sm leading-6 text-[var(--muted-fg)]">
          Tải ảnh bảng điểm hoặc dán dữ liệu đã sao chép từ trang sinh viên DUT.
          Kiểm tra lại mã học phần, số tín chỉ và điểm trước khi nhập.
        </p>

        <OcrDropzone multiple onExtracted={appendOcrText} />

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label htmlFor="gpa-transcript-tsv" className="text-sm font-semibold">
              Dữ liệu bảng điểm (TSV)
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={secondaryButton}
                disabled={busy}
                onClick={() => updateValue(SAMPLE_GPA_TSV)}
              >
                <FileSpreadsheet aria-hidden="true" className="size-4" />
                Dữ liệu mẫu
              </button>
              <button
                type="button"
                className={secondaryButton}
                disabled={busy}
                onClick={() => void copyScript()}
              >
                {copyStatus === 'copied' ? (
                  <Check aria-hidden="true" className="size-4" />
                ) : (
                  <ClipboardCopy aria-hidden="true" className="size-4" />
                )}
                {copyStatus === 'copied' ? 'Đã chép script' : 'Chép script'}
              </button>
            </div>
          </div>

          {copyStatus === 'error' && (
            <p role="alert" className="text-sm text-[var(--destructive)]">
              Không thể truy cập bộ nhớ tạm. Hãy kiểm tra quyền sao chép của trình duyệt.
            </p>
          )}

          <textarea
            id="gpa-transcript-tsv"
            value={value}
            onChange={(event) => updateValue(event.target.value)}
            disabled={busy}
            rows={10}
            spellCheck={false}
            wrap="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'gpa-import-error' : 'gpa-import-hint'}
            placeholder={'Mã học phần\tTên học phần\tSố TC\tĐiểm\tĐiểm chữ\nDán dữ liệu bảng điểm tại đây...'}
            className="min-h-48 w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 font-mono text-sm leading-6 outline-none placeholder:text-[var(--muted-fg)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 disabled:opacity-60"
          />

          <div
            id="gpa-import-hint"
            className="flex flex-wrap justify-between gap-2 text-xs text-[var(--muted-fg)]"
          >
            <span>Các cột được phân cách bằng ký tự Tab.</span>
            <span className="tabular-nums">
              {value.split(/\r?\n/).filter((line) => line.trim()).length} dòng dữ liệu
            </span>
          </div>
        </div>

        {error && (
          <div
            id="gpa-import-error"
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-[var(--destructive)]/30 bg-[var(--destructive)]/5 p-3 text-sm text-[var(--destructive)]"
          >
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <p className="whitespace-pre-wrap break-words">{error}</p>
          </div>
        )}

        <div className="space-y-3 border-t border-[var(--border)] pt-4">
          <p className="flex items-start gap-2 text-xs leading-5 text-[var(--muted-fg)]">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Gộp thêm giữ lại các học phần hiện có. Thay thế toàn bộ sẽ ghi đè bảng điểm hiện tại.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={!canImport}
              onClick={() => void handleImport('merge')}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ListPlus aria-hidden="true" className="size-4" />
              Gộp thêm (khử trùng lặp)
            </button>
            <button
              type="button"
              disabled={!canImport}
              onClick={() => void handleImport('replace')}
              className={`${secondaryButton} text-[var(--destructive)]`}
            >
              <Replace aria-hidden="true" className="size-4" />
              Thay thế toàn bộ bảng
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function DutScaleModal({ open, onClose }: DutScaleModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Thang quy đổi điểm chuẩn DUT">
      <div className="space-y-6 text-[var(--foreground)]">
        <div className="overflow-hidden rounded-xl border border-[var(--border)]">
          <table className="w-full text-sm tabular-nums">
            <caption className="sr-only">Quy đổi điểm hệ 10 sang điểm chữ và hệ 4</caption>
            <thead className="bg-[var(--muted)] text-[var(--muted-fg)]">
              <tr>
                <th scope="col" className="px-4 py-3 text-left font-medium">Điểm chữ</th>
                <th scope="col" className="px-4 py-3 text-center font-medium">Hệ 10</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Hệ 4</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {DUT_SCALE.map((row) => (
                <tr key={row.letter} className="transition-colors hover:bg-[var(--muted)]/50">
                  <th
                    scope="row"
                    className={`px-4 py-2.5 text-left font-semibold ${
                      row.letter === 'F' ? 'text-[var(--destructive)]' : 'text-[var(--primary)]'
                    }`}
                  >
                    {row.letter}
                  </th>
                  <td className="px-4 py-2.5 text-center">{row.range}</td>
                  <td className="px-4 py-2.5 text-right font-medium">{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section aria-labelledby="dut-degree-ranks" className="space-y-3">
          <h3 id="dut-degree-ranks" className="flex items-center gap-2 font-semibold">
            <GraduationCap aria-hidden="true" className="size-5 text-[var(--primary)]" />
            Xếp hạng tốt nghiệp
          </h3>
          <dl className="grid gap-2 sm:grid-cols-2">
            {DEGREE_RANKS.map((rank) => (
              <div
                key={rank.name}
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] px-3 py-3 text-sm"
              >
                <dt className="font-medium">{rank.name}</dt>
                <dd className="font-semibold tabular-nums text-[var(--primary)]">{rank.range}</dd>
              </div>
            ))}
          </dl>
        </section>

        <aside className="flex items-start gap-3 rounded-xl border border-[var(--primary)]/20 bg-[var(--primary)]/5 p-4 text-sm leading-6">
          <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[var(--primary)]" />
          <div className="space-y-1.5">
            <p className="font-semibold">Lưu ý về hạ hạng tốt nghiệp</p>
            <p>
              Sinh viên có kết quả học tập toàn khóa loại Xuất sắc hoặc Giỏi bị giảm một hạng
              nếu khối lượng học phần phải học lại vượt quá 5% tổng số tín chỉ của chương trình
              đào tạo hoặc bị kỷ luật từ mức Cảnh cáo trở lên trong thời gian học.
            </p>
            <p className="text-xs text-[var(--muted-fg)]">
              Học lại đúng 5% chưa vượt ngưỡng. Đối chiếu quy chế áp dụng cho khóa học của bạn
              để xác định các học phần được tính vào khối lượng học lại.
            </p>
          </div>
        </aside>
      </div>
    </Modal>
  );
}

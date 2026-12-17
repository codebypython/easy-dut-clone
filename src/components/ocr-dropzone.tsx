'use client';

import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  FileUp,
  LoaderCircle,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
} from 'react';
import { extractTextFromFiles } from '@/lib/ocr';

export interface OCRDropzoneProps {
  multiple?: boolean;
  onExtracted: (text: string) => void;
  label?: string;
  disabled?: boolean;
}

type ExtractionState =
  | { kind: 'idle' }
  | { kind: 'loading'; status: string; progress: number }
  | { kind: 'error'; message: string; retryable: boolean }
  | { kind: 'success'; fileCount: number; characterCount: number };

interface ExtractionProgress {
  status: string;
  progress: number;
}

const ACCEPTED_FILES = 'image/*,.pdf,application/pdf';

const primaryButtonClassName = [
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg',
  'bg-[var(--primary)] px-4 py-2 text-sm font-medium',
  'text-[var(--primary-fg)] transition-colors',
  'hover:bg-[var(--primary-hover)]',
  'focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
  'focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card)]',
  'focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
].join(' ');

const secondaryButtonClassName = [
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg',
  'border border-[var(--border)] bg-[var(--card)] px-4 py-2',
  'text-sm font-medium text-[var(--card-fg)] transition-colors',
  'hover:bg-[var(--muted)] focus-visible:ring-2',
  'focus-visible:ring-[var(--ring)] focus-visible:outline-none',
  'disabled:pointer-events-none disabled:opacity-50',
].join(' ');

function isSupportedFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    file.type === 'application/pdf' ||
    /\.pdf$/i.test(file.name) ||
    (!file.type && /\.(png|jpe?g|webp|gif|bmp|tiff?|avif)$/i.test(file.name))
  );
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return 'Không thể trích xuất văn bản. Vui lòng thử ảnh rõ nét hơn hoặc file PDF khác.';
}

function formatProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;

  return Math.max(0, Math.min(100, Math.round(value)));
}

export function OCRDropzone({
  multiple = false,
  onExtracted,
  label = 'Quét văn bản từ Ảnh hoặc PDF (100% Offline)',
  disabled = false,
}: OCRDropzoneProps) {
  const inputId = useId();
  const labelId = useId();
  const hintId = useId();
  const progressId = useId();

  const inputRef = useRef<HTMLInputElement>(null);
  const dropzoneRef = useRef<HTMLDivElement>(null);
  const retryFilesRef = useRef<File[]>([]);
  const dragDepthRef = useRef(0);
  const busyRef = useRef(false);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);
  const onExtractedRef = useRef(onExtracted);

  const [state, setState] = useState<ExtractionState>({ kind: 'idle' });
  const [isDragging, setIsDragging] = useState(false);
  const [showPasteHint, setShowPasteHint] = useState(false);

  const isLoading = state.kind === 'loading';
  const isUnavailable = disabled || isLoading;

  useEffect(() => {
    onExtractedRef.current = onExtracted;
  }, [onExtracted]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
      busyRef.current = false;
      retryFilesRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!disabled) return;

    dragDepthRef.current = 0;
    setIsDragging(false);
    setShowPasteHint(false);
  }, [disabled]);

  const reset = useCallback(() => {
    if (busyRef.current) return;

    requestIdRef.current += 1;
    retryFilesRef.current = [];
    dragDepthRef.current = 0;

    if (inputRef.current) {
      inputRef.current.value = '';
    }

    setState({ kind: 'idle' });
    setIsDragging(false);
    setShowPasteHint(false);
    dropzoneRef.current?.focus({ preventScroll: true });
  }, []);

  const processFiles = useCallback(
    async (incomingFiles: File[]): Promise<void> => {
      if (disabled || busyRef.current || incomingFiles.length === 0) return;

      setShowPasteHint(false);
      setIsDragging(false);
      dragDepthRef.current = 0;
      retryFilesRef.current = [];

      if (!multiple && incomingFiles.length > 1) {
        setState({
          kind: 'error',
          message: 'Please select one image or PDF at a time.',
          retryable: false,
        });
        return;
      }

      if (incomingFiles.some((file) => !isSupportedFile(file))) {
        setState({
          kind: 'error',
          message: 'Unsupported file type. Choose an image or PDF.',
          retryable: false,
        });
        return;
      }

      if (incomingFiles.some((file) => file.size === 0)) {
        setState({
          kind: 'error',
          message: 'An empty file was selected. Choose a valid image or PDF.',
          retryable: false,
        });
        return;
      }

      busyRef.current = true;
      retryFilesRef.current = incomingFiles;

      const requestId = ++requestIdRef.current;
      const isCurrentRequest = () =>
        mountedRef.current && requestIdRef.current === requestId;

      setState({
        kind: 'loading',
        status: 'Preparing files',
        progress: 0,
      });

      try {
        // The local OCR helper supplies status and progress on a 0–100 scale.
        // Its worker, language data and PDF assets must also be bundled locally.
        const text = await extractTextFromFiles(
          incomingFiles,
          ({ status, progress }: ExtractionProgress) => {
            if (!isCurrentRequest() || !busyRef.current) return;

            setState({
              kind: 'loading',
              status: status.trim() || 'Extracting text',
              progress: formatProgress(progress),
            });
          },
        );

        if (!isCurrentRequest()) return;

        if (!text.trim()) {
          throw new Error(
            'No readable text was found. Try a clearer image or a different PDF.',
          );
        }

        onExtractedRef.current(text);
        retryFilesRef.current = [];

        setState({
          kind: 'success',
          fileCount: incomingFiles.length,
          characterCount: text.trim().length,
        });
      } catch (error: unknown) {
        if (!isCurrentRequest()) return;

        setState({
          kind: 'error',
          message: getErrorMessage(error),
          retryable: true,
        });
      } finally {
        if (isCurrentRequest()) {
          busyRef.current = false;
        }
      }
    },
    [disabled, multiple],
  );

  function handleInputChange(event: ChangeEvent<HTMLInputElement>): void {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';

    void processFiles(files);
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>): void {
    if (isUnavailable || busyRef.current) return;

    const files = Array.from(event.clipboardData.files);

    if (files.length === 0) {
      if (showPasteHint) {
        setState({
          kind: 'error',
          message: 'No image or PDF was found in the clipboard.',
          retryable: false,
        });
        setShowPasteHint(false);
      }

      return;
    }

    event.preventDefault();
    void processFiles(files);
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>): void {
    if (!event.dataTransfer.types.includes('Files')) return;

    event.preventDefault();

    if (isUnavailable) return;

    dragDepthRef.current += 1;
    setIsDragging(true);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>): void {
    if (!event.dataTransfer.types.includes('Files')) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = isUnavailable ? 'none' : 'copy';
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);

    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    event.stopPropagation();

    dragDepthRef.current = 0;
    setIsDragging(false);

    if (isUnavailable) return;

    void processFiles(Array.from(event.dataTransfer.files));
  }

  function handlePasteHint(): void {
    if (isUnavailable) return;

    setShowPasteHint(true);
    dropzoneRef.current?.focus({ preventScroll: true });
  }

  function handleBrowse(): void {
    if (!isUnavailable) {
      inputRef.current?.click();
    }
  }

  return (
    <div className="w-full space-y-2">
      <div
        id={labelId}
        className="text-sm font-medium text-[var(--fg)]"
      >
        {label}
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPTED_FILES}
        multiple={multiple}
        disabled={isUnavailable}
        aria-labelledby={labelId}
        className="hidden"
        onChange={handleInputChange}
      />

      <div
        ref={dropzoneRef}
        role="group"
        tabIndex={isUnavailable ? -1 : 0}
        aria-labelledby={labelId}
        aria-describedby={hintId}
        aria-disabled={disabled}
        aria-busy={isLoading}
        onPaste={handlePaste}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={[
          'relative flex min-h-60 w-full flex-col items-center justify-center',
          'rounded-2xl border-2 border-dashed p-5 text-center sm:p-8',
          'transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
          'focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]',
          'focus-visible:outline-none',
          disabled ? 'cursor-not-allowed opacity-60' : '',
          isDragging && !isUnavailable
            ? 'border-[var(--primary)] bg-[var(--muted)]'
            : state.kind === 'error'
              ? 'border-[var(--danger)] bg-[var(--danger-surface)]'
              : state.kind === 'success'
                ? 'border-[var(--success)] bg-[var(--success-surface)]'
                : 'border-[var(--border)] bg-[var(--card)]',
        ].join(' ')}
      >
        {isDragging && !isUnavailable ? (
          <div className="flex flex-col items-center gap-3" role="status">
            <FileUp
              size={36}
              strokeWidth={1.5}
              className="text-[var(--primary)]"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-[var(--fg)]">
              {multiple ? 'Thả các tệp vào đây để quét văn bản' : 'Thả tệp vào đây để quét văn bản'}
            </p>
          </div>
        ) : state.kind === 'idle' ? (
          <div className="flex w-full flex-col items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--primary)]">
              <Upload size={28} strokeWidth={1.5} aria-hidden="true" />
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-[var(--card-fg)]">
                {multiple
                  ? 'Kéo thả nhiều Ảnh hoặc PDF vào đây'
                  : 'Kéo thả Ảnh hoặc PDF vào đây'}
              </p>
              <p className="text-xs leading-5 text-[var(--muted-fg)]">
                Chọn tệp từ máy hoặc dán ảnh trực tiếp từ bảng nhớ tạm.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={isUnavailable}
                onClick={handleBrowse}
                className={primaryButtonClassName}
              >
                <FileUp size={17} strokeWidth={1.5} aria-hidden="true" />
                {multiple ? 'Chọn nhiều Ảnh / PDF' : 'Chọn Ảnh / PDF'}
              </button>

              <button
                type="button"
                disabled={isUnavailable}
                onClick={handlePasteHint}
                className={secondaryButtonClassName}
              >
                <ClipboardPaste size={17} strokeWidth={1.5} aria-hidden="true" />
                Dán ảnh
              </button>
            </div>

            <p
              role="status"
              className="text-xs leading-5 text-[var(--muted-fg)]"
            >
              {showPasteHint ? 'Đã sẵn sàng dán. Nhấn ' : 'Nhấn vào vùng này và bấm '}
              <kbd className="rounded border border-[var(--border)] bg-[var(--muted)] px-1.5 py-0.5 font-sans text-[var(--fg)]">
                Ctrl+V
              </kbd>
              {' hoặc '}
              <kbd className="rounded border border-[var(--border)] bg-[var(--muted)] px-1.5 py-0.5 font-sans text-[var(--fg)]">
                Cmd+V
              </kbd>
            </p>
          </div>
        ) : state.kind === 'loading' ? (
          <div className="w-full max-w-md space-y-5 text-left">
            <div className="flex items-center gap-3">
              <LoaderCircle
                size={22}
                strokeWidth={1.5}
                aria-hidden="true"
                className="shrink-0 text-[var(--primary)] motion-safe:animate-spin"
              />
              <div className="min-w-0 flex-1">
                <p
                  id={progressId}
                  role="status"
                  aria-live="polite"
                  className="text-sm font-medium break-words text-[var(--card-fg)]"
                >
                  {state.status}
                </p>
              </div>
              <span className="text-sm font-medium text-[var(--primary)] tabular-nums">
                {state.progress}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-labelledby={progressId}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={state.progress}
              aria-valuetext={`${state.status}: ${state.progress}%`}
              className="h-2 w-full overflow-hidden rounded-full bg-[var(--muted)]"
            >
              <div
                className="h-full rounded-full bg-[var(--primary)] motion-safe:transition-[width] motion-safe:duration-200"
                style={{ width: `${state.progress}%` }}
              />
            </div>

            <div
              aria-hidden="true"
              className="space-y-2.5 motion-safe:animate-pulse"
            >
              <div className="h-3 w-full rounded bg-[var(--muted)]" />
              <div className="h-3 w-5/6 rounded bg-[var(--muted)]" />
              <div className="h-3 w-2/3 rounded bg-[var(--muted)]" />
            </div>
          </div>
        ) : state.kind === 'error' ? (
          <div className="flex w-full max-w-md flex-col items-center gap-4">
            <div role="alert" className="flex flex-col items-center gap-2">
              <AlertCircle
                size={30}
                strokeWidth={1.5}
                aria-hidden="true"
                className="text-[var(--danger)]"
              />
              <p className="text-sm font-semibold text-[var(--danger)]">
                Không thể trích xuất văn bản
              </p>
              <p className="text-sm leading-5 break-words text-[var(--fg)]">
                {state.message}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {state.retryable && (
                <button
                  type="button"
                  disabled={isUnavailable}
                  className={primaryButtonClassName}
                  onClick={() => void processFiles(retryFilesRef.current)}
                >
                  <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
                  Thử lại
                </button>
              )}
              <button
                type="button"
                disabled={isUnavailable}
                className={secondaryButtonClassName}
                onClick={reset}
              >
                Đặt lại
              </button>
            </div>
          </div>
        ) : (
          <div className="flex w-full flex-col items-center gap-4">
            <div role="status" aria-live="polite" className="space-y-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--success)] bg-[var(--success-surface)] px-3 py-1.5 text-sm font-medium text-[var(--success)]">
                <CheckCircle2 size={18} strokeWidth={1.5} aria-hidden="true" />
                Trích xuất văn bản thành công
              </span>
              <p className="text-sm text-[var(--fg)]">
                Đã xử lý {state.fileCount} tệp
                {' · '}
                {state.characterCount.toLocaleString('vi-VN')} ký tự
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                disabled={isUnavailable}
                className={secondaryButtonClassName}
                onClick={handleBrowse}
              >
                <FileUp size={16} strokeWidth={1.5} aria-hidden="true" />
                {multiple ? 'Chọn thêm tệp' : 'Chọn tệp khác'}
              </button>
              <button
                type="button"
                disabled={isUnavailable}
                className={secondaryButtonClassName}
                onClick={reset}
              >
                Đặt lại
              </button>
            </div>
          </div>
        )}
      </div>

      <p id={hintId} className="text-xs leading-5 text-[var(--muted-fg)]">
        Ảnh và PDF được xử lý 100% trên trình duyệt của bạn.
      </p>
    </div>
  );
}

export const OcrDropzone = OCRDropzone;
export default OCRDropzone;

'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Clock3,
  Database,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { OcrDropzone } from '@/components/ocr-dropzone';
import type { ExamItem as Exam } from '@/lib/types';
import { loadExamData, saveExamData } from '@/lib/storage';
import { getSampleExams } from '@/lib/sample-data';
import { getExamCountdown, parseExamText, sortExams } from '@/lib/exam-parser';
import { buildExamsIcs, downloadTextFile } from '@/lib/ics-export';

type ExamForm = {
  name: string;
  date: string;
  startTime: string;
  endTime: string;
  room: string;
};

type Feedback = {
  type: 'success' | 'error';
  message: string;
};

const INITIAL_FORM: ExamForm = {
  name: '',
  date: '',
  startTime: '07:00',
  endTime: '09:00',
  room: '',
};

const WEEKDAYS = [
  'Chủ nhật',
  'Thứ hai',
  'Thứ ba',
  'Thứ tư',
  'Thứ năm',
  'Thứ sáu',
  'Thứ bảy',
];

const inputClassName =
  'h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50';

const primaryButtonClassName =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50';

const secondaryButtonClassName =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50';

function formatExamDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(year, month - 1, day);

  if (Number.isNaN(value.getTime())) return date;

  return `${WEEKDAYS[value.getDay()]}, ${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;

  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(year, month - 1, day);

  return (
    value.getFullYear() === year &&
    value.getMonth() === month - 1 &&
    value.getDate() === day
  );
}

function getExamKey(exam: Exam): string {
  return [
    exam.name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi'),
    exam.date,
    (exam.start || '07:00'),
    (exam.end || ''),
    exam.room.trim().toLocaleLowerCase('vi'),
  ].join('|');
}

function mergeExams(current: Exam[], incoming: Exam[]): Exam[] {
  const merged = new Map<string, Exam>();

  for (const exam of [...current, ...incoming]) {
    const key = getExamKey(exam);
    if (!merged.has(key)) merged.set(key, exam);
  }

  return Array.from(merged.values());
}

function FeedbackBanner({ feedback }: { feedback: Feedback }) {
  const isError = feedback.type === 'error';
  const Icon = isError ? AlertCircle : CheckCircle2;

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${
        isError
          ? 'border-destructive/25 bg-destructive/10 text-destructive'
          : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
      }`}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{feedback.message}</span>
    </div>
  );
}

function CountdownBadge({ date }: { date: string }) {
  const countdown: unknown = getExamCountdown(date);
  const [year, month, day] = date.split('-').map(Number);
  const today = new Date();
  const days =
    typeof countdown === 'number'
      ? countdown
      : Math.round(
          (Date.UTC(year, month - 1, day) -
            Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) /
            86_400_000,
        );

  const label =
    days > 0
      ? `Còn ${days} ngày`
      : days === 0
        ? 'Hôm nay'
        : `Đã qua ${Math.abs(days)} ngày`;

  const colorClassName =
    days < 0
      ? 'border-border bg-muted text-muted-foreground'
      : days === 0
        ? 'border-destructive/25 bg-destructive/10 text-destructive'
        : days <= 3
          ? 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400'
          : 'border-primary/20 bg-primary/10 text-primary';

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${colorClassName}`}
    >
      <Clock3 className="size-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

function ExamScheduleSkeleton() {
  return (
    <main
      className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8"
      aria-busy="true"
      aria-label="Đang tải lịch thi"
    >
      <div className="animate-pulse space-y-6 motion-reduce:animate-none">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="h-8 w-32 rounded-lg bg-muted" />
            <div className="h-4 w-56 max-w-full rounded bg-muted" />
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="h-10 w-40 rounded-lg bg-muted" />
            <div className="h-10 w-36 rounded-lg bg-muted" />
          </div>
        </div>

        <div className="h-16 rounded-xl border border-border bg-muted/50" />

        <div className="space-y-5 rounded-xl border border-border bg-card p-5">
          <div className="h-6 w-44 rounded bg-muted" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="space-y-2">
                <div className="h-4 w-24 rounded bg-muted" />
                <div className="h-10 rounded-lg bg-muted" />
              </div>
            ))}
          </div>
        </div>

        <div className="h-6 w-48 rounded bg-muted" />
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 rounded-xl border border-border bg-card p-5"
          >
            <div className="size-11 shrink-0 rounded-xl bg-muted" />
            <div className="min-w-0 flex-1 space-y-3">
              <div className="h-5 w-2/3 rounded bg-muted" />
              <div className="h-4 w-4/5 rounded bg-muted" />
            </div>
            <div className="hidden h-7 w-24 rounded-full bg-muted sm:block" />
          </div>
        ))}
      </div>
    </main>
  );
}

export default function ExamSchedulePage() {
  const [mounted, setMounted] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [form, setForm] = useState<ExamForm>(INITIAL_FORM);
  const [importFeedback, setImportFeedback] = useState<Feedback | null>(null);
  const [formFeedback, setFormFeedback] = useState<Feedback | null>(null);
  const [pageFeedback, setPageFeedback] = useState<Feedback | null>(null);
  const [today, setToday] = useState('');

  useEffect(() => {
    try {
      setExams(loadExamData().exams);
    } catch {
      setPageFeedback({
        type: 'error',
        message: 'Không thể đọc lịch thi đã lưu trên thiết bị này.',
      });
    } finally {
      setMounted(true);
    }

    const updateToday = () => setToday(new Date().toDateString());
    updateToday();

    const interval = window.setInterval(updateToday, 30_000);
    window.addEventListener('focus', updateToday);
    document.addEventListener('visibilitychange', updateToday);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', updateToday);
      document.removeEventListener('visibilitychange', updateToday);
    };
  }, []);

  const sortedExams = useMemo(() => sortExams([...exams]), [exams]);

  function persistExams(nextExams: Exam[]): boolean {
    try {
      saveExamData({ exams: nextExams });
      setExams(nextExams);
      setPageFeedback(null);
      return true;
    } catch {
      setPageFeedback({
        type: 'error',
        message: 'Không thể lưu lịch thi. Vui lòng kiểm tra bộ nhớ trình duyệt và thử lại.',
      });
      return false;
    }
  }

  function handleSampleExams() {
    const samples = getSampleExams();
    const merged = mergeExams(exams, samples);
    const addedCount = merged.length - exams.length;

    if (!persistExams(merged)) return;

    setFormFeedback(null);
    setImportFeedback(null);
    setPageFeedback({
      type: 'success',
      message:
        addedCount > 0
          ? `Đã thêm ${addedCount} môn thi từ dữ liệu mẫu.`
          : 'Dữ liệu mẫu đã có trong lịch thi của bạn.',
    });
  }

  function handleExport() {
    if (exams.length === 0) return;

    try {
      const content = buildExamsIcs(sortedExams);
      downloadTextFile('lich-thi-dut.ics', content, 'text/calendar;charset=utf-8');
      setPageFeedback(null);
    } catch {
      setPageFeedback({
        type: 'error',
        message: 'Không thể xuất tệp lịch thi. Vui lòng thử lại.',
      });
    }
  }

  function handleOcrText(text: string) {
    setImportText(text);
    setImportFeedback(null);
  }

  function handleImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setImportFeedback(null);

    const text = importText.trim();

    if (!text) {
      setImportFeedback({
        type: 'error',
        message: 'Vui lòng tải ảnh chụp hoặc dán dữ liệu lịch thi trước khi nhập.',
      });
      return;
    }

    try {
      const parsed = parseExamText(text);

      if (parsed.length === 0) {
        setImportFeedback({
          type: 'error',
          message: 'Không tìm thấy môn thi hợp lệ. Vui lòng kiểm tra lại tên học phần, ngày thi và thời gian thi.',
        });
        return;
      }

      const merged = mergeExams(exams, parsed);
      const addedCount = merged.length - exams.length;

      if (!persistExams(merged)) return;

      setImportText('');
      setFormFeedback(null);
      setImportFeedback({
        type: 'success',
        message:
          addedCount > 0
            ? `Đã nhập ${addedCount} môn thi${parsed.length > addedCount ? `, bỏ qua ${parsed.length - addedCount} môn trùng lặp` : ''}.`
            : 'Tất cả môn thi trong dữ liệu đã có trong lịch của bạn.',
      });
    } catch (error: unknown) {
      setImportFeedback({
        type: 'error',
        message:
          error instanceof Error && error.message
            ? error.message
            : 'Không thể phân tích dữ liệu lịch thi. Vui lòng kiểm tra lại định dạng và thử lại.',
      });
    }
  }

  function updateForm(field: keyof ExamForm, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setFormFeedback(null);
  }

  function handleAddExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormFeedback(null);

    const name = form.name.trim();
    const room = form.room.trim();

    if (!name) {
      setFormFeedback({ type: 'error', message: 'Vui lòng nhập tên học phần.' });
      return;
    }

    if (!isValidDate(form.date)) {
      setFormFeedback({ type: 'error', message: 'Vui lòng chọn ngày thi hợp lệ.' });
      return;
    }

    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

    if (!timePattern.test(form.startTime) || !timePattern.test(form.endTime)) {
      setFormFeedback({
        type: 'error',
        message: 'Vui lòng nhập đầy đủ giờ bắt đầu và giờ kết thúc hợp lệ.',
      });
      return;
    }

    if (form.endTime <= form.startTime) {
      setFormFeedback({
        type: 'error',
        message: 'Giờ kết thúc phải sau giờ bắt đầu.',
      });
      return;
    }

    if (!room) {
      setFormFeedback({ type: 'error', message: 'Vui lòng nhập phòng thi.' });
      return;
    }

    const exam: Exam = {
      id: globalThis.crypto.randomUUID(),
      name,
      date: form.date,
      start: form.startTime,
      end: form.endTime,
      room,
    };

    if (exams.some((existing) => getExamKey(existing) === getExamKey(exam))) {
      setFormFeedback({
        type: 'error',
        message: 'Môn thi này đã có trong lịch của bạn.',
      });
      return;
    }

    if (!persistExams([...exams, exam])) return;

    setForm(INITIAL_FORM);
    setImportFeedback(null);
    setFormFeedback({
      type: 'success',
      message: `Đã thêm môn thi ${name}.`,
    });
  }

  function handleDelete(exam: Exam) {
    const nextExams = exams.filter((item) => item.id !== exam.id);

    if (!persistExams(nextExams)) return;

    setFormFeedback(null);
    setImportFeedback(null);
    setPageFeedback({
      type: 'success',
      message: `Đã xóa môn thi ${exam.name}.`,
    });
  }

  if (!mounted) return <ExamScheduleSkeleton />;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Lịch thi
          </h1>
          <p className="text-sm text-muted-foreground">
            Quản lý lịch thi và theo dõi thời gian còn lại.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSampleExams}
            className={secondaryButtonClassName}
          >
            <Database className="size-4" aria-hidden="true" />
            Dùng dữ liệu mẫu
          </button>

          {exams.length > 0 && (
            <button
              type="button"
              onClick={handleExport}
              className={primaryButtonClassName}
              title="Tải tệp lịch thi định dạng ICS"
            >
              <CalendarPlus className="size-4" aria-hidden="true" />
              Thêm vào lịch
            </button>
          )}
        </div>
      </header>

      {pageFeedback && <FeedbackBanner feedback={pageFeedback} />}

      <section className="overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-sm">
        <h2>
          <button
            type="button"
            id="exam-import-trigger"
            aria-expanded={importOpen}
            aria-controls="exam-import-content"
            onClick={() => setImportOpen((previous) => !previous)}
            className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ClipboardPaste className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 text-sm font-semibold leading-6 sm:text-base">
              Nhập lịch thi từ ảnh chụp hoặc bảng dán (sv.dut.udn.vn)
            </span>
            <ChevronDown
              aria-hidden="true"
              className={`size-5 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none ${
                importOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </h2>

        <div
          id="exam-import-content"
          role="region"
          aria-labelledby="exam-import-trigger"
          hidden={!importOpen}
          className="border-t border-border p-4 sm:p-5"
        >
          <div className="space-y-4">
            <p className="text-sm leading-6 text-muted-foreground">
              Chụp ảnh bảng lịch thi hoặc sao chép dữ liệu từ trang sinh viên DUT, sau đó kiểm tra nội dung trước khi nhập.
            </p>

            <OcrDropzone onExtracted={handleOcrText} />

            <form onSubmit={handleImport} className="space-y-4" noValidate>
              <div className="space-y-2">
                <label htmlFor="exam-import-text" className="block text-sm font-medium">
                  Dữ liệu lịch thi
                </label>
                <textarea
                  id="exam-import-text"
                  value={importText}
                  onChange={(event) => {
                    setImportText(event.target.value);
                    setImportFeedback(null);
                  }}
                  rows={7}
                  placeholder="Dán bảng lịch thi hoặc nội dung nhận dạng từ ảnh vào đây..."
                  spellCheck={false}
                  aria-describedby="exam-import-hint"
                  aria-invalid={importFeedback?.type === 'error'}
                  className="min-h-40 w-full resize-y rounded-lg border border-input bg-background px-3 py-2.5 text-sm leading-6 text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                />
                <p id="exam-import-hint" className="text-xs leading-5 text-muted-foreground">
                  Các môn thi đã có trong lịch sẽ không được thêm lại.
                </p>
              </div>

              {importFeedback && <FeedbackBanner feedback={importFeedback} />}

              <div className="flex justify-end">
                <button type="submit" className={`${primaryButtonClassName} w-full sm:w-auto`}>
                  <ClipboardPaste className="size-4" aria-hidden="true" />
                  Nhập lịch thi
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="manual-exam-heading"
        className="rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm sm:p-5"
      >
        <div className="mb-5 flex items-center gap-2.5">
          <CalendarPlus className="size-5 text-primary" aria-hidden="true" />
          <h2 id="manual-exam-heading" className="text-lg font-semibold tracking-tight">
            Thêm môn thi thủ công
          </h2>
        </div>

        <form onSubmit={handleAddExam} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
            <div className="min-w-0 space-y-2 sm:col-span-2 lg:col-span-8">
              <label htmlFor="exam-name" className="block text-sm font-medium">
                Tên học phần
              </label>
              <input
                id="exam-name"
                type="text"
                value={form.name}
                onChange={(event) => updateForm('name', event.target.value)}
                placeholder="Ví dụ: Cấu trúc dữ liệu và giải thuật"
                className={inputClassName}
                autoComplete="off"
                required
              />
            </div>

            <div className="min-w-0 space-y-2 sm:col-span-2 lg:col-span-4">
              <label htmlFor="exam-date" className="block text-sm font-medium">
                Ngày thi
              </label>
              <input
                id="exam-date"
                type="date"
                value={form.date}
                onChange={(event) => updateForm('date', event.target.value)}
                className={inputClassName}
                required
              />
            </div>

            <div className="min-w-0 space-y-2 lg:col-span-3">
              <label htmlFor="exam-start-time" className="block text-sm font-medium">
                Bắt đầu
              </label>
              <input
                id="exam-start-time"
                type="time"
                value={form.startTime}
                onChange={(event) => updateForm('startTime', event.target.value)}
                className={inputClassName}
                required
              />
            </div>

            <div className="min-w-0 space-y-2 lg:col-span-3">
              <label htmlFor="exam-end-time" className="block text-sm font-medium">
                Kết thúc
              </label>
              <input
                id="exam-end-time"
                type="time"
                value={form.endTime}
                onChange={(event) => updateForm('endTime', event.target.value)}
                className={inputClassName}
                required
              />
            </div>

            <div className="min-w-0 space-y-2 lg:col-span-3">
              <label htmlFor="exam-room" className="block text-sm font-medium">
                Phòng
              </label>
              <input
                id="exam-room"
                type="text"
                value={form.room}
                onChange={(event) => updateForm('room', event.target.value)}
                placeholder="Ví dụ: A101"
                autoComplete="off"
                className={inputClassName}
                required
              />
            </div>

            <div className="flex min-w-0 items-end lg:col-span-3">
              <button type="submit" className={`${primaryButtonClassName} w-full`}>
                <Plus className="size-4" aria-hidden="true" />
                Thêm môn thi
              </button>
            </div>
          </div>

          {formFeedback && <FeedbackBanner feedback={formFeedback} />}
        </form>
      </section>

      <section aria-labelledby="exam-list-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 id="exam-list-heading" className="text-lg font-semibold tracking-tight text-foreground">
              Danh sách môn thi
            </h2>
            <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
              {exams.length}
            </span>
          </div>
        </div>

        {exams.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-5 py-14 text-center sm:py-16">
            <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <CalendarDays className="size-8" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">
              Chưa có lịch thi nào
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
              Nhập lịch thi từ ảnh chụp, dán bảng lịch thi hoặc thêm từng môn thi ở biểu mẫu phía trên.
            </p>
            <button
              type="button"
              onClick={handleSampleExams}
              className={`${secondaryButtonClassName} mt-5`}
            >
              <Database className="size-4" aria-hidden="true" />
              Dùng dữ liệu mẫu
            </button>
          </div>
        ) : (
          <ul className="space-y-3">
            {sortedExams.map((exam) => (
              <li
                key={exam.id}
                className="rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm transition-colors hover:border-primary/30 sm:p-5"
              >
                <article className="flex items-start gap-3 sm:gap-4">
                  <div className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:flex">
                    <BookOpen className="size-5" aria-hidden="true" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between sm:gap-4">
                      <h3 className="min-w-0 break-words text-base font-semibold leading-6 text-foreground [overflow-wrap:anywhere]">
                        {exam.name}
                      </h3>
                      <CountdownBadge key={today} date={exam.date} />
                    </div>

                    <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                        <time dateTime={exam.date}>{formatExamDate(exam.date)}</time>
                      </div>

                      <div className="flex items-center gap-2">
                        <Clock3 className="size-4 shrink-0" aria-hidden="true" />
                        <span className="tabular-nums">
                          <time dateTime={`${exam.date}T${(exam.start || '07:00')}`}>
                            {(exam.start || '07:00').slice(0, 5)}
                          </time>
                          {'–'}
                          <time dateTime={`${exam.date}T${(exam.end || '')}`}>
                            {(exam.end || '').slice(0, 5)}
                          </time>
                        </span>
                      </div>

                      <div className="flex min-w-0 items-center gap-2">
                        <MapPin className="size-4 shrink-0" aria-hidden="true" />
                        <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                          {exam.room ? `Phòng ${exam.room}` : 'Chưa có phòng thi'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(exam)}
                    aria-label={`Xóa ${exam.name}`}
                    title={`Xóa ${exam.name}`}
                    className="-mr-1 -mt-1 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/50"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

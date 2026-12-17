'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ClipboardPaste,
  Download,
  FileText,
  List,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';

import { OcrDropzone } from '@/components/ocr-dropzone';
import { ScheduleGuideModal, ScheduleIcsModal } from '@/components/schedule/schedule-modals';
import { ScheduleGrid } from '@/components/schedule/schedule-grid';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import type { ScheduleCourse as Course } from '@/lib/types';
import { loadScheduleData, saveScheduleData } from '@/lib/storage';
import { SAMPLE_SCHEDULE_TSV as SAMPLE_DATA } from '@/lib/sample-data';
import {
  detectScheduleConflicts as detectConflicts,
  getAllWeeks,
  parseScheduleText as parseSchedule,
} from '@/lib/schedule-parser';
import { exportElementAsPng } from '@/lib/png-export';

const primaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50';

const secondaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50';

const tableHeading =
  'whitespace-nowrap px-4 py-3 text-left text-xs font-semibold text-muted-foreground';

const tableCell = 'px-4 py-4 align-top text-sm';

function ScheduleSkeleton() {
  return (
    <main
      className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"
      aria-busy="true"
      aria-label="Đang tải thời khóa biểu"
    >
      <div className="animate-pulse space-y-3">
        <div className="h-9 w-64 max-w-full rounded-lg bg-muted" />
        <div className="h-5 w-96 max-w-full rounded-md bg-muted" />
      </div>
      <div className="animate-pulse space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap gap-3">
          <div className="h-10 w-40 rounded-lg bg-muted" />
          <div className="h-10 w-48 rounded-lg bg-muted" />
        </div>
        <div className="h-36 rounded-xl bg-muted" />
        <div className="h-64 rounded-xl bg-muted" />
        <div className="h-11 w-48 rounded-lg bg-muted" />
      </div>
    </main>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="leading-6">{message}</p>
    </div>
  );
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback;
}

export default function ScheduleParserPage() {
  const [mounted, setMounted] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [input, setInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState('');
  const [storageWarning, setStorageWarning] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const [icsOpen, setIcsOpen] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState('week');
  const [isExporting, setIsExporting] = useState(false);

  const scheduleRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      const savedCourses = loadScheduleData().courses;

      if (Array.isArray(savedCourses)) {
        setCourses(savedCourses);
      }
    } catch {
      setStorageWarning(
        'Không thể đọc dữ liệu đã lưu trên trình duyệt. Bạn có thể nhập lại thời khóa biểu.',
      );
    } finally {
      setMounted(true);
    }
  }, []);

  const totalCredits = useMemo(
    () => courses.reduce((total, course) => total + Number(course.credits || 0), 0),
    [courses],
  );

  const weeks = useMemo(
    () => [...getAllWeeks(courses)].sort((a, b) => a - b),
    [courses],
  );

  const conflicts = useMemo(() => detectConflicts(courses), [courses]);

  const showInput = courses.length === 0 || isEditing;

  function persistCourses(nextCourses: Course[]) {
    try {
      saveScheduleData({ rawText: input, courses: nextCourses, updatedAt: new Date().toISOString() });
      setStorageWarning('');
    } catch {
      setStorageWarning(
        'Không thể cập nhật dữ liệu trên trình duyệt. Thay đổi có thể bị mất khi tải lại trang.',
      );
    }
  }

  function handleInputChange(value: string) {
    setInput(value);
    setError('');
  }

  function handleSampleData() {
    handleInputChange(SAMPLE_DATA);
    textareaRef.current?.focus();
  }

  function handleOcrResult(text: string) {
    handleInputChange(text);
    textareaRef.current?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (!input.trim()) {
      setError('Vui lòng dán dữ liệu từ trang ĐKHP hoặc tải ảnh thời khóa biểu.');
      textareaRef.current?.focus();
      return;
    }

    try {
      const parsedCourses = parseSchedule(input);

      if (parsedCourses.length === 0) {
        setError(
          'Không tìm thấy môn học hợp lệ. Hãy kiểm tra định dạng dữ liệu hoặc xem hướng dẫn lấy dữ liệu.',
        );
        return;
      }

      setCourses(parsedCourses);
      persistCourses(parsedCourses);
      setSelectedWeek(null);
      setActiveTab('week');
      setIsEditing(false);
    } catch (parseError: unknown) {
      setError(
        getErrorMessage(
          parseError,
          'Không thể xử lý dữ liệu. Hãy kiểm tra nội dung đã dán và thử lại.',
        ),
      );
    }
  }

  function handleEdit() {
    setError('');
    setIsEditing(true);
  }

  function handleCancelEdit() {
    setError('');
    setIsEditing(false);
  }

  function handleClear() {
    const confirmed = window.confirm(
      'Bạn có chắc chắn muốn xóa toàn bộ dữ liệu thời khóa biểu đã lưu trên thiết bị này? Hành động này không thể hoàn tác.',
    );

    if (!confirmed) return;

    persistCourses([]);
    setCourses([]);
    setInput('');
    setError('');
    setSelectedWeek(null);
    setActiveTab('week');
    setIsEditing(false);
    setIcsOpen(false);
  }

  async function handleExport() {
    if (isExporting) return;

    setIsExporting(true);
    setError('');

    try {
      if (activeTab !== 'week') {
        setActiveTab('week');
        await new Promise<void>((resolve) => {
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => resolve());
          });
        });
      }

      const element = scheduleRef.current;

      if (!element) {
        throw new Error('Chưa thể tải lịch tuần. Vui lòng thử lại.');
      }

      await document.fonts.ready;

      const filename = selectedWeek === null
        ? 'thoi-khoa-bieu.png'
        : `thoi-khoa-bieu-tuan-${selectedWeek}.png`;

      await exportElementAsPng(element, filename);
    } catch (exportError: unknown) {
      setError(
        getErrorMessage(
          exportError,
          'Không thể lưu ảnh thời khóa biểu. Vui lòng thử lại.',
        ),
      );
    } finally {
      setIsExporting(false);
    }
  }

  if (!mounted) {
    return <ScheduleSkeleton />;
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CalendarDays className="size-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Thời khóa biểu
          </h1>
        </div>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          {showInput
            ? 'Tạo thời khóa biểu từ dữ liệu đăng ký học phần của bạn.'
            : 'Xem lịch học theo tuần, kiểm tra trùng lịch và thêm lịch học vào thiết bị.'}
        </p>
      </header>

      {storageWarning && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="leading-6">{storageWarning}</p>
        </div>
      )}

      {showInput ? (
        <section className="rounded-2xl border border-border bg-card text-card-foreground shadow-sm">
          <div className="flex flex-col gap-4 border-b border-border p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-tight">
                Nhập dữ liệu học phần
              </h2>
              <p className="text-sm leading-6 text-muted-foreground">
                Tải ảnh lên hoặc dán trực tiếp bảng đăng ký học phần.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSampleData}
                className={secondaryButton}
              >
                <Sparkles className="size-4" aria-hidden="true" />
                Dùng dữ liệu mẫu
              </button>
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className={secondaryButton}
              >
                <BookOpen className="size-4" aria-hidden="true" />
                Hướng dẫn lấy dữ liệu
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
            <OcrDropzone onExtracted={handleOcrResult} />

            <div className="flex items-center gap-4" aria-hidden="true">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Hoặc
              </span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="schedule-data"
                className="flex items-center gap-2 text-sm font-medium"
              >
                <ClipboardPaste className="size-4 text-muted-foreground" aria-hidden="true" />
                Dán dữ liệu từ trang ĐKHP
              </label>
              <textarea
                ref={textareaRef}
                id="schedule-data"
                name="schedule-data"
                value={input}
                onChange={(event) => handleInputChange(event.target.value)}
                placeholder="Dán dữ liệu từ trang ĐKHP"
                rows={12}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                aria-invalid={Boolean(error)}
                aria-describedby="schedule-data-description"
                className="min-h-64 w-full resize-y rounded-xl border border-input bg-background px-4 py-3 font-mono text-sm leading-6 text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 aria-invalid:border-destructive"
              />
              <p
                id="schedule-data-description"
                className="text-xs leading-5 text-muted-foreground"
              >
                Sao chép toàn bộ bảng học phần từ trang ĐKHP và giữ nguyên các cột được phân cách bằng phím Tab (TSV).
              </p>
            </div>

            {error && <ErrorBanner message={error} />}

            <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-end">
              {courses.length > 0 && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className={secondaryButton}
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Quay lại lịch
                </button>
              )}
              <button type="submit" className={primaryButton}>
                <CalendarDays className="size-4" aria-hidden="true" />
                Tạo thời khóa biểu
              </button>
            </div>
          </form>
        </section>
      ) : (
        <div className="space-y-5">
          <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm sm:p-5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <FileText className="size-5 text-primary" aria-hidden="true" />
                <p className="text-base font-semibold tracking-tight">
                  {courses.length} môn · {totalCredits} tín chỉ
                </p>
              </div>
              {conflicts.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="size-3.5" aria-hidden="true" />
                  {conflicts.length} xung đột
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExport}
                disabled={isExporting}
                className={secondaryButton}
              >
                {isExporting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="size-4" aria-hidden="true" />
                )}
                {isExporting ? 'Đang lưu ảnh' : 'Lưu ảnh'}
              </button>
              <button
                type="button"
                onClick={() => setIcsOpen(true)}
                disabled={isExporting}
                className={primaryButton}
              >
                <CalendarPlus className="size-4" aria-hidden="true" />
                Thêm vào lịch
              </button>
              <button
                type="button"
                onClick={handleEdit}
                disabled={isExporting}
                className={secondaryButton}
              >
                <ClipboardPaste className="size-4" aria-hidden="true" />
                Dán lại dữ liệu
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={isExporting}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-destructive/25 bg-background px-4 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/40 disabled:pointer-events-none disabled:opacity-50"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Xóa dữ liệu
              </button>
            </div>
          </section>

          {error && <ErrorBanner message={error} />}

          {conflicts.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-800 dark:text-amber-300"
            >
              <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold">
                  Phát hiện {conflicts.length} xung đột lịch học
                </h2>
                <p className="text-sm leading-6">
                  Một số học phần có thời gian học trùng nhau. Hãy kiểm tra lại các tiết học và tuần học trước khi thêm vào lịch.
                </p>
              </div>
            </div>
          )}

          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="gap-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <TabsList className="grid h-11 w-full grid-cols-2 rounded-xl bg-muted p-1 sm:w-auto">
                <TabsTrigger
                  value="week"
                  disabled={isExporting}
                  className="gap-2 rounded-lg px-3 text-sm sm:px-5"
                >
                  <CalendarDays className="size-4" aria-hidden="true" />
                  Lịch tuần
                </TabsTrigger>
                <TabsTrigger
                  value="courses"
                  disabled={isExporting}
                  className="gap-2 rounded-lg px-3 text-sm sm:px-5"
                >
                  <List className="size-4" aria-hidden="true" />
                  Danh sách môn ({courses.length})
                </TabsTrigger>
              </TabsList>

              {activeTab === 'week' && (
                <div className="flex items-center gap-3">
                  <label
                    htmlFor="schedule-week"
                    className="shrink-0 text-sm font-medium text-muted-foreground"
                  >
                    Tuần học
                  </label>
                  <div className="relative flex-1 sm:min-w-44">
                    <select
                      id="schedule-week"
                      value={selectedWeek === null ? 'all' : String(selectedWeek)}
                      disabled={isExporting}
                      onChange={(event) => {
                        const value = event.target.value;
                        setSelectedWeek(value === 'all' ? null : Number(value));
                      }}
                      className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-input bg-background py-2 pr-10 pl-3 text-sm font-medium text-foreground shadow-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="all">Tất cả tuần</option>
                      {weeks.map((week) => (
                        <option key={week} value={week}>
                          Tuần {week}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              )}
            </div>

            <TabsContent value="week" className="mt-0 min-w-0">
              <section
                aria-label="Lịch học theo tuần"
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
              >
                <div className="overflow-x-auto">
                  <div
                    ref={scheduleRef}
                    className="min-w-225 bg-card p-3 text-card-foreground sm:p-5"
                  >
                    <ScheduleGrid
                      courses={courses}
                      filterWeek={selectedWeek}
                      conflicts={conflicts}
                      gridRef={scheduleRef}
                    />
                  </div>
                </div>
              </section>
            </TabsContent>

            <TabsContent value="courses" className="mt-0 min-w-0">
              <section
                aria-label="Danh sách học phần"
                className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm"
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-275 border-collapse text-left">
                    <caption className="sr-only">
                      Danh sách {courses.length} học phần với tổng cộng {totalCredits} tín chỉ
                    </caption>
                    <thead className="border-b border-border bg-muted/60">
                      <tr>
                        <th scope="col" className={tableHeading}>#</th>
                        <th scope="col" className={tableHeading}>Mã LHP</th>
                        <th scope="col" className={tableHeading}>Tên Lớp Học Phần</th>
                        <th scope="col" className={tableHeading}>T.Chỉ</th>
                        <th scope="col" className={tableHeading}>Giảng Viên</th>
                        <th scope="col" className={tableHeading}>Thời Khóa Biểu</th>
                        <th scope="col" className={tableHeading}>Tuần học</th>
                        <th scope="col" className={tableHeading}>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {courses.map((course, index) => (
                        <tr
                          key={`${course.code}-${index}`}
                          className="transition-colors hover:bg-muted/40"
                        >
                          <td className={`${tableCell} w-12 tabular-nums text-muted-foreground`}>
                            {index + 1}
                          </td>
                          <td className={`${tableCell} whitespace-nowrap font-mono text-xs font-medium text-primary`}>
                            {course.code || '—'}
                          </td>
                          <td className={`${tableCell} min-w-52 font-medium leading-6`}>
                            {course.name || '—'}
                          </td>
                          <td className={`${tableCell} text-center font-medium tabular-nums`}>
                            {course.credits}
                          </td>
                          <td className={`${tableCell} min-w-40 leading-6`}>
                            {course.lecturer || '—'}
                          </td>
                          <td className={`${tableCell} min-w-52 whitespace-pre-line leading-6`}>
                            {course.schedules.map((sl) => `Thứ ${sl.day} (${sl.startPeriod}-${sl.endPeriod}, ${sl.room})`).join('; ') || '—'}
                          </td>
                          <td className={`${tableCell} min-w-36 whitespace-pre-line leading-6 tabular-nums`}>
                            {Array.isArray(course.weeks)
                              ? course.weeks.join(', ') || '—'
                              : course.weeks || '—'}
                          </td>
                          <td className={`${tableCell} whitespace-nowrap`}>
                            {course.status ? (
                              <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                                {course.status}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t border-border bg-muted/40">
                      <tr>
                        <th
                          scope="row"
                          colSpan={3}
                          className="px-4 py-3 text-left text-sm font-semibold"
                        >
                          Tổng cộng {courses.length} môn
                        </th>
                        <td className="px-4 py-3 text-center text-sm font-semibold tabular-nums text-primary">
                          {totalCredits}
                        </td>
                        <td colSpan={4} className="px-4 py-3 text-sm text-muted-foreground">
                          tín chỉ
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            </TabsContent>
          </Tabs>
        </div>
      )}

      <ScheduleGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      {courses.length > 0 && (
        <ScheduleIcsModal
          open={icsOpen}
          onClose={() => setIcsOpen(false)}
          courses={courses}
        />
      )}
    </main>
  );
}

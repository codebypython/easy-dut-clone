'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Database,
  GraduationCap,
  Layers3,
  ListChecks,
  Plus,
  Search,
  Table2,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OcrDropzone } from '@/components/ocr-dropzone';
import { ChartsTab } from '@/components/gpa/charts-tab';
import { ImprovementTab } from '@/components/gpa/improvement-tab';
import { DutScaleModal, TranscriptImportModal } from '@/components/gpa/gpa-modals';
import {
  calculateGpaSummary,
  mergeTranscriptSubjects,
  parseTranscriptText as parseTranscript,
} from '@/lib/gpa-calculator';
import { SAMPLE_GPA_SUBJECTS } from '@/lib/sample-data';
import { loadGpaData, loadScheduleData, saveGpaData } from '@/lib/storage';

const GRADE_SCALE = [
  { letter: 'A+', minimum: 9.5, points: 4 },
  { letter: 'A', minimum: 8.5, points: 4 },
  { letter: 'B+', minimum: 8, points: 3.5 },
  { letter: 'B', minimum: 7, points: 3 },
  { letter: 'C+', minimum: 6.5, points: 2.5 },
  { letter: 'C', minimum: 5.5, points: 2 },
  { letter: 'D+', minimum: 5, points: 1.5 },
  { letter: 'D', minimum: 4, points: 1 },
  { letter: 'F', minimum: 0, points: 0 },
] as const;

type GpaData = ReturnType<typeof loadGpaData>;
type Subject = GpaData['subjects'][number];
type GradeLetter = (typeof GRADE_SCALE)[number]['letter'];
type SubjectFilter = 'all' | 'completed' | 'projected';
type Feedback = { type: 'success' | 'error'; message: string };

type SubjectForm = {
  name: string;
  credits: string;
  score10: string;
  letter: GradeLetter;
  isProjected: boolean;
};

const INITIAL_FORM: SubjectForm = {
  name: '',
  credits: '3',
  score10: '8',
  letter: 'B+',
  isProjected: false,
};

const FILTERS: ReadonlyArray<{ value: SubjectFilter; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'completed', label: 'Đã có điểm' },
  { value: 'projected', label: 'Kỳ này' },
];

const buttonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50';
const primaryButtonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50';
const inputClass =
  'h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 disabled:opacity-50';
const checkboxClass =
  'size-4 shrink-0 cursor-pointer rounded border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const cardClass = 'rounded-2xl border border-border bg-card text-card-foreground shadow-sm';

function gradeFromScore(score: number) {
  return GRADE_SCALE.find((grade) => score >= grade.minimum) ?? GRADE_SCALE[GRADE_SCALE.length - 1];
}

function gradeFromLetter(letter: string) {
  return GRADE_SCALE.find((grade) => grade.letter === letter) ?? GRADE_SCALE[GRADE_SCALE.length - 1];
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getRank(gpa: number): string {
  if (gpa >= 3.6) return 'Xuất sắc';
  if (gpa >= 3.2) return 'Giỏi';
  if (gpa >= 2.5) return 'Khá';
  if (gpa >= 2) return 'Trung bình';
  if (gpa >= 1) return 'Yếu';
  return 'Kém';
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

function GradeSelect({
  value,
  onChange,
  label,
  id,
}: {
  value: string;
  onChange: (letter: GradeLetter) => void;
  label: string;
  id?: string;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(gradeFromLetter(event.target.value).letter)}
        className={`${inputClass} cursor-pointer appearance-none pr-8`}
      >
        {GRADE_SCALE.map((grade) => (
          <option key={grade.letter} value={grade.letter}>
            {grade.letter}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  );
}

function EditableNumber({
  value,
  min,
  max,
  step,
  label,
  onCommit,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  function commit() {
    const next = Number(draft);
    if (!draft.trim() || !Number.isFinite(next) || next < min || next > max) {
      setDraft(String(value));
      return;
    }
    const rounded = Math.round(next * 100) / 100;
    setDraft(String(rounded));
    if (rounded !== value) onCommit(rounded);
  }

  return (
    <input
      type="number"
      inputMode="decimal"
      aria-label={label}
      value={draft}
      min={min}
      max={max}
      step={step}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
          setDraft(String(value));
          event.currentTarget.value = String(value);
        }
      }}
      className={`${inputClass} px-2 text-center tabular-nums`}
    />
  );
}

function SummaryCard({
  title,
  icon,
  children,
  footer,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <section className={`${cardClass} flex min-w-0 flex-col gap-4 p-5`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          {icon}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
      <div className="mt-auto text-sm text-muted-foreground">{footer}</div>
    </section>
  );
}

function GpaSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Đang tải bảng điểm"
      className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="animate-pulse space-y-6 motion-reduce:animate-none">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-3">
            <div className="h-8 w-44 rounded-lg bg-muted" />
            <div className="h-4 w-64 max-w-full rounded bg-muted" />
          </div>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="h-10 w-32 rounded-lg bg-muted" />
            ))}
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className={`${cardClass} space-y-5 p-5`}>
              <div className="h-5 w-32 rounded bg-muted" />
              <div className="h-9 w-28 rounded bg-muted" />
              <div className="h-4 w-40 rounded bg-muted" />
            </div>
          ))}
        </div>
        <div className="h-11 w-96 max-w-full rounded-xl bg-muted" />
        <div className="h-36 rounded-2xl bg-muted" />
        <div className="h-48 rounded-2xl bg-muted" />
        <div className={`${cardClass} space-y-4 p-5`}>
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="h-10 rounded-lg bg-muted" />
          ))}
        </div>
      </div>
      <span className="sr-only">Đang tải dữ liệu GPA...</span>
    </main>
  );
}

export default function GpaCalculatorPage() {
  const [mounted, setMounted] = useState(false);
  const [data, setData] = useState<GpaData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [scaleOpen, setScaleOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [form, setForm] = useState<SubjectForm>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<SubjectFilter>('all');
  const [groupBySemester, setGroupBySemester] = useState(false);
  const [activeTab, setActiveTab] = useState('transcript');

  useEffect(() => {
    try {
      setData(loadGpaData());
    } catch (error: unknown) {
      setLoadError(getErrorMessage(error, 'Không thể tải dữ liệu GPA trên thiết bị này.'));
    } finally {
      setMounted(true);
    }
  }, []);

  useEffect(() => {
    if (!mounted || !data || loadError) return;
    try {
      saveGpaData(data);
      setSaveError(null);
    } catch (error: unknown) {
      setSaveError(getErrorMessage(error, 'Không thể lưu dữ liệu. Vui lòng kiểm tra bộ nhớ trình duyệt.'));
    }
  }, [data, mounted, loadError]);

  useEffect(() => {
    if (!feedback || feedback.type === 'error') return;
    const timeout = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [feedback]);

  const summary = useMemo(() => (data ? calculateGpaSummary(data) : null), [data]);

  const counts = useMemo(() => {
    const subjects = data?.subjects ?? [];
    const projected = subjects.filter((subject) => subject.isProjected).length;
    return {
      all: subjects.length,
      completed: subjects.length - projected,
      projected,
    };
  }, [data]);

  const filteredSubjects = useMemo(() => {
    const query = normalizeText(search);
    return (data?.subjects ?? []).filter((subject) => {
      if (filter === 'completed' && subject.isProjected) return false;
      if (filter === 'projected' && !subject.isProjected) return false;
      if (!query) return true;
      const text = normalizeText(
        [subject.name, subject.code, subject.semester].filter(Boolean).join(' '),
      );
      return text.includes(query);
    });
  }, [data, filter, search]);

  const subjectGroups = useMemo(() => {
    if (!groupBySemester) return [{ name: '', subjects: filteredSubjects }];
    const groups = new Map<string, Subject[]>();
    for (const subject of filteredSubjects) {
      const semester = subject.semester?.trim() || (subject.isProjected ? 'Kỳ này' : 'Chưa xác định học kỳ');
      const existing = groups.get(semester);
      if (existing) existing.push(subject);
      else groups.set(semester, [subject]);
    }
    return Array.from(groups, ([name, subjects]) => ({ name, subjects }));
  }, [filteredSubjects, groupBySemester]);

  function updateSubjects(transform: (subjects: Subject[]) => Subject[]) {
    setData((current) =>
      current ? { ...current, subjects: transform(current.subjects) } : current,
    );
  }

  function updateSubject(id: Subject['id'], patch: Partial<Subject>) {
    updateSubjects((subjects) =>
      subjects.map((subject) => (subject.id === id ? { ...subject, ...patch } : subject)),
    );
  }

  function resetFilters() {
    setSearch('');
    setFilter('all');
  }

  function showTranscript() {
    setActiveTab('transcript');
    resetFilters();
  }

  function importFromModal(mode: 'merge' | 'replace') {
    if (!data) return;
    setImportError(null);
    try {
      const parsed = parseTranscript(importText);
      const next = mergeTranscriptSubjects(data.subjects, parsed, mode);
      const added = mode === 'replace' ? parsed.length : Math.max(0, next.length - data.subjects.length);
      setData({ ...data, subjects: next });
      setImportOpen(false);
      showTranscript();
      setFeedback({
        type: 'success',
        message: mode === 'replace' ? `Đã thay thế bảng điểm với ${parsed.length} học phần.` : `Đã xử lý ${parsed.length} học phần, thêm mới ${added} học phần.`,
      });
    } catch (error: unknown) {
      setImportError(getErrorMessage(error, 'Không thể phân tích dữ liệu bảng điểm.'));
    }
  }

  function importSubjects(subjects: Subject[]) {
    if (!data) return;
    if (!subjects.length) {
      setFeedback({
        type: 'error',
        message: 'Không tìm thấy học phần hợp lệ. Hãy kiểm tra lại nội dung bảng điểm.',
      });
      return;
    }
    try {
      const merged = mergeTranscriptSubjects(data.subjects, subjects, 'merge');
      const added = Math.max(0, merged.length - data.subjects.length);
      setData({ ...data, subjects: merged });
      setImportOpen(false);
      showTranscript();
      setFeedback({
        type: 'success',
        message: `Đã xử lý ${subjects.length} học phần, thêm mới ${added} học phần.`,
      });
    } catch (error: unknown) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(error, 'Không thể hợp nhất bảng điểm. Vui lòng thử lại.'),
      });
    }
  }

  function handleOcrText(result: string | string[]) {
    try {
      const text = Array.isArray(result) ? result.join('\n') : result;
      if (!text.trim()) {
        setFeedback({
          type: 'error',
          message: 'Không nhận diện được nội dung. Hãy thử ảnh rõ hơn hoặc dán bảng điểm SV.',
        });
        return;
      }
      const subjects = parseTranscript(text);
      importSubjects(subjects);
    } catch (error: unknown) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(error, 'Không thể đọc bảng điểm từ ảnh. Vui lòng thử lại.'),
      });
    }
  }

  function importSchedule() {
    if (!data) return;
    try {
      const courses = loadScheduleData().courses;
      if (!courses.length) {
        setFeedback({
          type: 'error',
          message: 'Thời khóa biểu chưa có học phần. Hãy thêm môn vào TKB trước.',
        });
        return;
      }

      const codes = new Set(
        data.subjects.map((subject) => normalizeText(subject.code ?? '')).filter(Boolean),
      );
      const names = new Set(data.subjects.map((subject) => normalizeText(subject.name)));
      const additions: Subject[] = [];

      for (const course of courses) {
        const name = course.name.trim();
        const code = course.code?.trim() ?? '';
        const normalizedName = normalizeText(name);
        const normalizedCode = normalizeText(code);
        if (!name || names.has(normalizedName) || (normalizedCode && codes.has(normalizedCode))) {
          continue;
        }
        const credits = Number(course.credits);
        additions.push({
          id: createId(),
          name,
          code,
          credits: Number.isFinite(credits) && credits > 0 ? credits : 3,
          score10: 8,
          letter: 'B+',
          semester: 'Kỳ này',
          included: true,
          isRetake: false,
          isProjected: true,
        });
        names.add(normalizedName);
        if (normalizedCode) codes.add(normalizedCode);
      }

      if (!additions.length) {
        setFeedback({ type: 'success', message: 'Các học phần trong TKB đã có trong bảng điểm.' });
        return;
      }

      updateSubjects((subjects) => [...subjects, ...additions]);
      showTranscript();
      setFeedback({
        type: 'success',
        message: `Đã thêm ${additions.length} môn dự kiến từ TKB. Điểm mặc định là 8,0; bạn có thể chỉnh lại bên dưới.`,
      });
    } catch (error: unknown) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(error, 'Không thể lấy học phần từ thời khóa biểu.'),
      });
    }
  }

  function loadSample() {
    if (!data) return;
    if (
      data.subjects.length > 0 &&
      !window.confirm('Dữ liệu mẫu sẽ thay thế toàn bộ bảng điểm hiện tại. Bạn có muốn tiếp tục?')
    ) {
      return;
    }
    const subjects = SAMPLE_GPA_SUBJECTS.map((subject) => ({ ...subject, id: createId() }));
    setData({ ...data, subjects });
    showTranscript();
    setFeedback({ type: 'success', message: `Đã tải ${subjects.length} học phần mẫu.` });
  }

  function clearSubjects() {
    if (!data?.subjects.length) return;
    if (!window.confirm(`Xóa toàn bộ ${data.subjects.length} học phần? Thao tác này không thể hoàn tác.`)) {
      return;
    }
    updateSubjects(() => []);
    resetFilters();
    setFeedback({ type: 'success', message: 'Đã xóa toàn bộ bảng điểm.' });
  }

  function handleAddSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = form.name.trim();
    const credits = Number(form.credits);
    const score10 = Number(form.score10);

    if (!name) {
      setFormError('Vui lòng nhập tên học phần.');
      return;
    }
    if (!form.credits.trim() || !Number.isFinite(credits) || credits <= 0 || credits > 100) {
      setFormError('Số tín chỉ phải lớn hơn 0 và không vượt quá 100.');
      return;
    }
    if (!form.score10.trim() || !Number.isFinite(score10) || score10 < 0 || score10 > 10) {
      setFormError('Điểm hệ 10 phải nằm trong khoảng từ 0 đến 10.');
      return;
    }

    const subject: Subject = {
      id: createId(),
      name,
      code: '',
      credits,
      score10,
      letter: gradeFromScore(score10).letter,
      semester: form.isProjected ? 'Kỳ này' : '',
      included: true,
      isRetake: false,
      isProjected: form.isProjected,
    };

    updateSubjects((subjects) => [...subjects, subject]);
    setForm({ ...INITIAL_FORM, isProjected: form.isProjected });
    setFormError(null);
    resetFilters();
    setFeedback({ type: 'success', message: `Đã thêm học phần “${name}”.` });
    document.getElementById('gpa-subject-name')?.focus();
  }

  if (!mounted) return <GpaSkeleton />;

  if (loadError || !data || !summary) {
    return (
      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section role="alert" className={`${cardClass} space-y-4 p-6`}>
          <AlertCircle className="size-8 text-destructive" aria-hidden="true" />
          <h1 className="text-xl font-semibold">Không thể tải bảng điểm</h1>
          <p className="text-sm text-muted-foreground">
            {loadError ?? 'Dữ liệu GPA không khả dụng. Vui lòng thử tải lại trang.'}
          </p>
          <button type="button" className={buttonClass} onClick={() => window.location.reload()}>
            Thử lại
          </button>
        </section>
      </main>
    );
  }

  const { gpa4, gpa10, projectedGpa4, completedCredits } = summary;
  const projectedCount = counts.projected;
  const programTotalCredits = data.programTotalCredits;
  const completedPercent = programTotalCredits > 0
    ? Math.min(100, Math.max(0, (completedCredits / programTotalCredits) * 100))
    : 0;
  const remainingPercent = Math.max(0, 100 - completedPercent);
  const delta = Math.round((projectedGpa4 - gpa4) * 100) / 100;
  const hasCompletedGrades = data.subjects.some(
    (subject) => subject.included && !subject.isProjected,
  );

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Calculator className="size-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Tính GPA</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Theo dõi điểm tích lũy và dự kiến kết quả học tập.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <button type="button" className={primaryButtonClass} onClick={() => setImportOpen(true)}>
            <ClipboardPaste className="size-4 shrink-0" aria-hidden="true" />
            Dán bảng điểm SV
          </button>
          <button type="button" className={buttonClass} onClick={importSchedule}>
            <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
            Lấy môn từ TKB
          </button>
          <button type="button" className={buttonClass} onClick={loadSample}>
            <Database className="size-4 shrink-0" aria-hidden="true" />
            Dữ liệu mẫu
          </button>
          <button type="button" className={buttonClass} onClick={() => setScaleOpen(true)}>
            <BookOpen className="size-4 shrink-0" aria-hidden="true" />
            Thang điểm DUT
          </button>
        </div>
      </header>

      {saveError && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{saveError} Các thay đổi có thể bị mất khi tải lại trang.</p>
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
            feedback.type === 'error'
              ? 'border-destructive/30 bg-destructive/5 text-destructive'
              : 'border-primary/20 bg-primary/5 text-foreground'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          )}
          <p className="min-w-0 flex-1">{feedback.message}</p>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => setFeedback(null)}
            className="rounded-md p-0.5 opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard
          title="GPA (hệ 4)"
          icon={<GraduationCap className="size-5" aria-hidden="true" />}
          footer={<span className="tabular-nums">Hệ 10: {gpa10.toFixed(2)}</span>}
        >
          <span className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
            {gpa4.toFixed(2)}
          </span>
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            {hasCompletedGrades ? getRank(gpa4) : 'Chưa có điểm'}
          </span>
        </SummaryCard>

        <SummaryCard
          title="Dự kiến (+kỳ này)"
          icon={<TrendingUp className="size-5" aria-hidden="true" />}
          footer={<span>{projectedCount} môn kỳ này</span>}
        >
          <span className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
            {projectedGpa4.toFixed(2)}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
              delta < 0
                ? 'bg-destructive/10 text-destructive'
                : delta > 0
                  ? 'bg-primary/10 text-primary'
                  : 'bg-muted text-muted-foreground'
            }`}
          >
            {delta < 0 ? (
              <ArrowDownRight className="size-3.5" aria-hidden="true" />
            ) : delta > 0 ? (
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            ) : null}
            {delta >= 0 ? '+' : ''}{delta.toFixed(2)}
          </span>
        </SummaryCard>

        <SummaryCard
          title="Tín chỉ tích lũy"
          icon={<Layers3 className="size-5" aria-hidden="true" />}
          footer={
            <div className="space-y-2">
              <div
                role="progressbar"
                aria-label="Tiến độ tích lũy tín chỉ"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(completedPercent)}
                className="h-2 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${completedPercent}%` }}
                />
              </div>
              <p className="flex flex-wrap justify-between gap-1 text-xs tabular-nums">
                <span>Đã hoàn thành {completedPercent.toFixed(1)}%</span>
                <span>Còn lại {remainingPercent.toFixed(1)}%</span>
              </p>
            </div>
          }
        >
          <div className="flex items-baseline gap-1 tabular-nums">
            <span className="text-3xl font-bold tracking-tight sm:text-4xl">{completedCredits}</span>
            <span className="text-lg font-medium text-muted-foreground">/{programTotalCredits}</span>
          </div>
        </SummaryCard>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full min-w-0 gap-5">
        <TabsList className="grid h-auto w-full grid-cols-3 gap-1 rounded-xl bg-muted p-1 sm:inline-flex sm:w-auto">
          <TabsTrigger value="transcript" className="min-h-10 gap-2 rounded-lg px-2 text-xs sm:px-5 sm:text-sm">
            <Table2 className="hidden size-4 sm:block" aria-hidden="true" />
            Bảng điểm
          </TabsTrigger>
          <TabsTrigger value="improvement" className="min-h-10 gap-2 rounded-lg px-2 text-xs sm:px-5 sm:text-sm">
            <TrendingUp className="hidden size-4 sm:block" aria-hidden="true" />
            Học cải thiện
          </TabsTrigger>
          <TabsTrigger value="charts" className="min-h-10 gap-2 rounded-lg px-2 text-xs sm:px-5 sm:text-sm">
            <BarChart3 className="hidden size-4 sm:block" aria-hidden="true" />
            Biểu đồ
          </TabsTrigger>
        </TabsList>

        <TabsContent value="transcript" className="min-w-0 space-y-5 outline-none">
          <OcrDropzone multiple onExtracted={handleOcrText} />

          <section className={`${cardClass} space-y-5 p-4 sm:p-5`} aria-labelledby="manual-subject-title">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 id="manual-subject-title" className="flex items-center gap-2 text-base font-semibold">
                <Plus className="size-5 text-primary" aria-hidden="true" />
                Thêm học phần thủ công
              </h2>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  className={checkboxClass}
                  checked={form.isProjected}
                  onChange={(event) => setForm({ ...form, isProjected: event.target.checked })}
                />
                Môn đang học kỳ này (dự kiến)
              </label>
            </div>

            <form onSubmit={handleAddSubject} className="space-y-3">
              <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,0.65fr)_minmax(0,0.85fr)_minmax(0,0.8fr)_auto]">
                <div className="col-span-2 space-y-2 lg:col-span-1">
                  <label htmlFor="gpa-subject-name" className="text-sm font-medium">Tên học phần</label>
                  <input
                    id="gpa-subject-name"
                    type="text"
                    required
                    maxLength={250}
                    autoComplete="off"
                    placeholder="Ví dụ: Giải tích 1"
                    value={form.name}
                    onChange={(event) => {
                      setForm({ ...form, name: event.target.value });
                      setFormError(null);
                    }}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="gpa-subject-credits" className="text-sm font-medium">Số TC</label>
                  <input
                    id="gpa-subject-credits"
                    type="number"
                    inputMode="decimal"
                    min={0.1}
                    max={100}
                    step={0.1}
                    required
                    value={form.credits}
                    onChange={(event) => {
                      setForm({ ...form, credits: event.target.value });
                      setFormError(null);
                    }}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="gpa-subject-score" className="text-sm font-medium">Điểm hệ 10</label>
                  <input
                    id="gpa-subject-score"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={10}
                    step={0.01}
                    required
                    value={form.score10}
                    onChange={(event) => {
                      const score10 = event.target.value;
                      const score = Number(score10);
                      setForm({
                        ...form,
                        score10,
                        letter: score10 !== '' && Number.isFinite(score) && score >= 0 && score <= 10
                          ? gradeFromScore(score).letter
                          : form.letter,
                      });
                      setFormError(null);
                    }}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="gpa-subject-letter" className="text-sm font-medium">Điểm chữ</label>
                  <GradeSelect
                    id="gpa-subject-letter"
                    label="Điểm chữ"
                    value={form.letter}
                    onChange={(letter) => {
                      setForm({ ...form, letter, score10: String(gradeFromLetter(letter).minimum) });
                      setFormError(null);
                    }}
                  />
                </div>
                <button type="submit" className={`${primaryButtonClass} w-full sm:col-span-3 lg:col-span-1`}>
                  <Plus className="size-4" aria-hidden="true" />
                  Thêm môn
                </button>
              </div>
              {formError && (
                <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
                  <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                  {formError}
                </p>
              )}
            </form>
          </section>

          <section className={`${cardClass} min-w-0 overflow-hidden`} aria-labelledby="transcript-title">
            <div className="space-y-4 border-b border-border p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ListChecks className="size-5 text-primary" aria-hidden="true" />
                  <h2 id="transcript-title" className="text-base font-semibold">Danh sách học phần</h2>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                    {filteredSubjects.length}/{counts.all}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!counts.all}
                  onClick={clearSubjects}
                  className="inline-flex min-h-9 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Xóa toàn bộ
                </button>
              </div>

              <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Tìm học phần"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Tìm tên, mã môn, học kỳ..."
                    className={`${inputClass} pl-9`}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:justify-between xl:justify-start">
                  <div role="group" aria-label="Lọc học phần" className="flex flex-wrap items-center gap-1.5">
                    {FILTERS.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        aria-pressed={filter === item.value}
                        onClick={() => setFilter(item.value)}
                        className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm ${
                          filter === item.value
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                        }`}
                      >
                        {item.label}
                        <span className="text-xs tabular-nums opacity-80">{counts[item.value]}</span>
                      </button>
                    ))}
                  </div>
                  <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      checked={groupBySemester}
                      onChange={(event) => setGroupBySemester(event.target.checked)}
                    />
                    Gom theo học kỳ
                  </label>
                </div>
              </div>
            </div>

            {!counts.all ? (
              <div className="flex flex-col items-center px-5 py-14 text-center sm:py-20">
                <div className="mb-4 grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <Table2 className="size-8" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold">Chưa có học phần nào</h3>
                <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                  Dán bảng điểm từ trang sinh viên, tải ảnh bảng điểm hoặc thêm học phần thủ công để bắt đầu tính GPA.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button type="button" className={primaryButtonClass} onClick={() => setImportOpen(true)}>
                    <ClipboardPaste className="size-4" aria-hidden="true" />
                    Dán bảng điểm SV
                  </button>
                  <button type="button" className={buttonClass} onClick={loadSample}>
                    <Database className="size-4" aria-hidden="true" />
                    Dùng dữ liệu mẫu
                  </button>
                </div>
              </div>
            ) : !filteredSubjects.length ? (
              <div className="flex flex-col items-center px-5 py-14 text-center">
                <Search className="mb-3 size-8 text-muted-foreground" aria-hidden="true" />
                <h3 className="font-semibold">Không tìm thấy học phần</h3>
                <p className="mt-1 text-sm text-muted-foreground">Thử từ khóa khác hoặc thay đổi bộ lọc.</p>
                <button type="button" className={`${buttonClass} mt-4`} onClick={resetFilters}>
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <caption className="sr-only">Bảng điểm học phần có thể chỉnh sửa</caption>
                  <thead className="bg-muted/50 text-xs font-medium text-muted-foreground">
                    <tr className="border-b border-border">
                      <th scope="col" className="w-16 px-3 py-3.5 text-center font-medium">GPA</th>
                      <th scope="col" className="w-20 whitespace-nowrap px-3 py-3.5 text-center font-medium">Học lại</th>
                      <th scope="col" className="min-w-64 px-3 py-3.5 font-medium">Học phần</th>
                      <th scope="col" className="w-24 px-3 py-3.5 text-center font-medium">Số TC</th>
                      <th scope="col" className="w-28 px-3 py-3.5 text-center font-medium">Hệ 10</th>
                      <th scope="col" className="w-28 whitespace-nowrap px-3 py-3.5 text-center font-medium">Điểm chữ</th>
                      <th scope="col" className="w-20 px-3 py-3.5 text-center font-medium">Hệ 4</th>
                      <th scope="col" className="w-14 px-3 py-3.5"><span className="sr-only">Thao tác</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {subjectGroups.map((group) => (
                      <Fragment key={group.name || 'all-subjects'}>
                        {groupBySemester && (
                          <tr className="border-b border-border bg-muted/60">
                            <th scope="rowgroup" colSpan={8} className="px-4 py-3 text-left font-medium">
                              <div className="flex flex-wrap items-center gap-2">
                                <CalendarDays className="size-4 text-primary" aria-hidden="true" />
                                <span>{group.name}</span>
                                <span className="text-xs font-normal text-muted-foreground">
                                  {group.subjects.length} môn · {group.subjects.reduce((total, subject) => total + subject.credits, 0)} TC
                                </span>
                              </div>
                            </th>
                          </tr>
                        )}
                        {group.subjects.map((subject) => (
                          <tr
                            key={subject.id}
                            className={`border-b border-border transition-colors last:border-b-0 hover:bg-muted/30 ${
                              !subject.included ? 'bg-muted/20' : ''
                            }`}
                          >
                            <td className="px-3 py-3 text-center align-middle">
                              <input
                                type="checkbox"
                                aria-label={`Tính GPA cho ${subject.name}`}
                                checked={subject.included}
                                onChange={(event) => updateSubject(subject.id, { included: event.target.checked })}
                                className={checkboxClass}
                              />
                            </td>
                            <td className="px-3 py-3 text-center align-middle">
                              <input
                                type="checkbox"
                                aria-label={`Đánh dấu học lại ${subject.name}`}
                                checked={subject.isRetake}
                                onChange={(event) => updateSubject(subject.id, { isRetake: event.target.checked })}
                                className={checkboxClass}
                              />
                            </td>
                            <td className="px-3 py-3 align-middle">
                              <div className="space-y-1.5">
                                <p className={`break-words font-medium leading-5 ${subject.included ? 'text-foreground' : 'text-muted-foreground'}`}>
                                  {subject.name}
                                </p>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                  <button
                                    type="button"
                                    aria-label={`Chuyển trạng thái học phần ${subject.name}`}
                                    aria-pressed={subject.isProjected}
                                    title={subject.isProjected ? 'Chuyển thành đã chốt' : 'Chuyển thành đang học'}
                                    onClick={() => updateSubject(subject.id, {
                                      isProjected: !subject.isProjected,
                                      semester: subject.isProjected && subject.semester === 'Kỳ này'
                                        ? ''
                                        : subject.semester,
                                    })}
                                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                      subject.isProjected
                                        ? 'bg-primary/10 text-primary hover:bg-primary/20'
                                        : 'bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                                    }`}
                                  >
                                    {subject.isProjected ? 'Đang học' : 'Đã chốt'}
                                  </button>
                                  {subject.code && <span className="font-mono">{subject.code}</span>}
                                  {!groupBySemester && subject.semester && <span>{subject.semester}</span>}
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3 align-middle">
                              <EditableNumber
                                value={subject.credits}
                                min={0.1}
                                max={100}
                                step={0.1}
                                label={`Số tín chỉ của ${subject.name}`}
                                onCommit={(credits) => updateSubject(subject.id, { credits })}
                              />
                            </td>
                            <td className="px-3 py-3 align-middle">
                              <EditableNumber
                                value={subject.score10 ?? gradeFromLetter(subject.letter ?? 'F').minimum}
                                min={0}
                                max={10}
                                step={0.01}
                                label={`Điểm hệ 10 của ${subject.name}`}
                                onCommit={(score10) => updateSubject(subject.id, {
                                  score10,
                                  letter: gradeFromScore(score10).letter,
                                })}
                              />
                            </td>
                            <td className="px-3 py-3 align-middle">
                              <GradeSelect
                                label={`Điểm chữ của ${subject.name}`}
                                value={subject.letter ?? 'F'}
                                onChange={(letter) => updateSubject(subject.id, {
                                  letter,
                                  score10: gradeFromLetter(letter).minimum,
                                })}
                              />
                            </td>
                            <td className="px-3 py-3 text-center align-middle">
                              <span className={`font-semibold tabular-nums ${
                                !subject.included
                                  ? 'text-muted-foreground'
                                  : subject.letter === 'F'
                                    ? 'text-destructive'
                                    : 'text-foreground'
                              }`}>
                                {gradeFromLetter(subject.letter ?? 'F').points.toFixed(1)}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center align-middle">
                              <button
                                type="button"
                                aria-label={`Xóa học phần ${subject.name}`}
                                title="Xóa học phần"
                                onClick={() => updateSubjects((subjects) => subjects.filter((item) => item.id !== subject.id))}
                                className="inline-grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {counts.all > 0 && (
              <footer className="flex flex-col gap-1.5 border-t border-border bg-muted/20 px-4 py-3 text-xs leading-5 text-muted-foreground sm:px-5">
                <p>Bỏ chọn GPA để loại học phần khỏi phép tính. Nhấn vào trạng thái để chuyển giữa đang học và đã chốt.</p>
                <p>Điểm dự kiến chỉ được sử dụng để tính GPA dự kiến.</p>
              </footer>
            )}
          </section>
        </TabsContent>

        <TabsContent value="improvement" className="min-w-0 outline-none">
          <ImprovementTab data={data} summary={summary} onUpdateData={setData} />
        </TabsContent>

        <TabsContent value="charts" className="min-w-0 outline-none">
          <ChartsTab data={data} summary={summary} />
        </TabsContent>
      </Tabs>

      <TranscriptImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        value={importText}
        onChange={setImportText}
        onImport={importFromModal}
        parseError={importError}
      />
      <DutScaleModal open={scaleOpen} onClose={() => setScaleOpen(false)} />
    </main>
  );
}

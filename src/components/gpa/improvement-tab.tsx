'use client';

import { useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  ChevronDown,
  GraduationCap,
  Lightbulb,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  adviseRetakeImprovements,
  buildDegreeScenarios,
  calculateRequiredTargetBreakdown,
} from '@/lib/gpa-calculator';
import type { GpaData, GpaSummary } from '@/lib/types';

export interface ImprovementTabProps {
  data: GpaData;
  summary: GpaSummary;
  onUpdateData: (next: GpaData) => void;
}

const PROGRAM_PRESETS = [
  { label: 'Cử nhân (130 TC)', value: 130 },
  { label: 'Kỹ sư (150 TC)', value: 150 },
  { label: 'Kỹ sư 5 năm (180 TC)', value: 180 },
] as const;

const TARGET_PRESETS = [
  { label: 'Khá (2.50)', value: 2.5 },
  { label: 'Giỏi (3.20)', value: 3.2 },
  { label: 'Xuất sắc (3.60)', value: 3.6 },
] as const;

const RETAKE_GRADES = [
  { label: 'A (4.0)', value: 4 },
  { label: 'B+ (3.5)', value: 3.5 },
  { label: 'B (3.0)', value: 3 },
] as const;

const panelClass =
  'min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-6';
const inputClass =
  'min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] outline-none transition-shadow placeholder:text-[var(--muted-fg)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15';
const labelClass = 'block space-y-2 text-sm font-medium';
const cellClass = 'whitespace-nowrap px-3 py-3 text-right tabular-nums';

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function signedGpa(value: number, digits = 3) {
  return `${value > 0 ? '+' : ''}${value.toFixed(digits)}`;
}

interface PresetGroupProps {
  label: string;
  options: ReadonlyArray<{ label: string; value: number }>;
  value: number;
  onChange: (value: number) => void;
}

function PresetGroup({ label, options, value, onChange }: PresetGroupProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`min-h-10 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${
              active
                ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]'
                : 'border-[var(--border)] hover:bg-[var(--muted)]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onCommit: (value: number) => void;
}

function NumberField({ label, value, min, max, step, onCommit }: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft !== null && draft.trim() !== '') {
      const parsed = Number(draft);
      if (Number.isFinite(parsed)) {
        const normalized = Math.round(parsed / step) * step;
        onCommit(Number(clamp(normalized, min, max).toFixed(2)));
      }
    }
    setDraft(null);
  }

  return (
    <label className={labelClass}>
      <span>{label}</span>
      <input
        type="number"
        inputMode={step < 1 ? 'decimal' : 'numeric'}
        min={min}
        max={max}
        step={step}
        value={draft ?? value}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          }
          if (event.key === 'Escape') setDraft(null);
        }}
        className={`${inputClass} tabular-nums`}
      />
    </label>
  );
}

function Breakdown({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === '') {
    return <p className="text-sm text-[var(--muted-fg)]">Không có dữ liệu chi tiết.</p>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <p className="text-sm text-[var(--muted-fg)]">Không có yêu cầu bổ sung.</p>;
    }
    return (
      <ul className="space-y-2 text-sm">
        {value.map((item: unknown, index: number) => (
          <li key={index} className="rounded-lg bg-[var(--background)]/70 px-3 py-2">
            <Breakdown value={item} />
          </li>
        ))}
      </ul>
    );
  }

  if (typeof value === 'object') {
    const labels: Record<string, string> = {
      grade: 'Điểm chữ',
      letter: 'Điểm chữ',
      credits: 'Số tín chỉ',
      points: 'Điểm hệ 4',
      count: 'Số học phần',
      requiredGpa: 'GPA cần đạt',
      targetGpa: 'GPA mục tiêu',
      remainingCredits: 'Tín chỉ còn lại',
      minCredits: 'Tín chỉ tối thiểu',
      maxCredits: 'Tín chỉ tối đa',
      description: 'Chi tiết',
      message: 'Nhận xét',
      feasible: 'Khả thi',
    };
    return (
      <dl className="space-y-1.5 text-sm">
        {Object.entries(value).map(([key, item]) => (
          <div key={key} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
            <dt className="text-[var(--muted-fg)]">{labels[key] ?? key}</dt>
            <dd className="min-w-0 font-medium tabular-nums"><Breakdown value={item} /></dd>
          </div>
        ))}
      </dl>
    );
  }

  if (typeof value === 'boolean') return <span>{value ? 'Có' : 'Không'}</span>;
  return <span className="whitespace-pre-line break-words">{String(value)}</span>;
}

export function ImprovementTab({ data, summary, onUpdateData }: ImprovementTabProps) {
  const id = useId();
  const [maxRetakeCredits, setMaxRetakeCredits] = useState(10);
  const [excludedName, setExcludedName] = useState('');
  const [retakeGrade, setRetakeGrade] = useState(4);

  const {
    retakeUsedCredits,
    retakeQuotaCredits,
  } = summary;
  const remainingCredits = Math.max(0, data.programTotalCredits - summary.completedCredits);

  const quotaExceeded = retakeUsedCredits > retakeQuotaCredits;
  const quotaPercent = retakeQuotaCredits > 0
    ? clamp((retakeUsedCredits / retakeQuotaCredits) * 100, 0, 100)
    : retakeUsedCredits > 0 ? 100 : 0;
  const safeCreditsLeft = Math.max(0, retakeQuotaCredits - retakeUsedCredits);

  const targetBreakdown = useMemo(
    () => calculateRequiredTargetBreakdown(summary, data.programTotalCredits, data.targetGpa).message,
    [summary, data.programTotalCredits, data.targetGpa],
  );

  const targetLetter: 'A' | 'B+' | 'B' =
    retakeGrade >= 4 ? 'A' : retakeGrade >= 3.5 ? 'B+' : 'B';

  const recommendations = useMemo(
    () => adviseRetakeImprovements(
      data.subjects,
      data.programTotalCredits,
      maxRetakeCredits,
      excludedName.trim(),
      targetLetter,
    ),
    [data.subjects, data.programTotalCredits, maxRetakeCredits, excludedName, targetLetter],
  );

  const scenarios = useMemo(
    () => buildDegreeScenarios(summary, data.programTotalCredits, data.hasDisciplineWarning),
    [summary, data.programTotalCredits, data.hasDisciplineWarning],
  );

  function update<K extends keyof GpaData>(key: K, value: GpaData[K]) {
    onUpdateData({ ...data, [key]: value });
  }

  return (
    <div className="space-y-5 text-[var(--foreground)]">
      <section className={panelClass} aria-labelledby={`${id}-program`}>
        <header className="mb-6 flex items-start gap-3">
          <div className="rounded-xl bg-[var(--primary)]/10 p-2.5 text-[var(--primary)]">
            <GraduationCap aria-hidden="true" className="size-5" />
          </div>
          <div>
            <h2 id={`${id}-program`} className="text-lg font-semibold">Chương trình đào tạo & mục tiêu</h2>
            <p className="mt-1 text-sm text-[var(--muted-fg)]">
              Thiết lập số tín chỉ toàn khóa và GPA mong muốn khi tốt nghiệp.
            </p>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Tổng tín chỉ chương trình</h3>
              <PresetGroup
                label="Chọn chương trình đào tạo"
                options={PROGRAM_PRESETS}
                value={data.programTotalCredits}
                onChange={(value) => update('programTotalCredits', value)}
              />
            </div>

            <NumberField
              label="Tổng tín chỉ tùy chỉnh (TC)"
              value={data.programTotalCredits}
              min={1}
              max={1000}
              step={1}
              onCommit={(value) => update('programTotalCredits', value)}
            />

            <div className="space-y-3 rounded-xl border border-[var(--border)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium">Quỹ học lại an toàn 5%</span>
                <span className={`font-semibold tabular-nums ${quotaExceeded ? 'text-[var(--destructive)]' : 'text-[var(--primary)]'}`}>
                  {retakeUsedCredits} / {retakeQuotaCredits} TC
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Quỹ học lại đã sử dụng"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(quotaPercent)}
                aria-valuetext={`${retakeUsedCredits} trên ${retakeQuotaCredits} tín chỉ`}
                className="h-2.5 overflow-hidden rounded-full bg-[var(--muted)]"
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${quotaExceeded ? 'bg-[var(--destructive)]' : 'bg-[var(--primary)]'}`}
                  style={{ width: `${quotaPercent}%` }}
                />
              </div>
              <p className={`text-xs leading-5 ${quotaExceeded ? 'text-[var(--destructive)]' : 'text-[var(--muted-fg)]'}`}>
                {quotaExceeded
                  ? `Đã vượt quỹ học lại ${retakeUsedCredits - retakeQuotaCredits} TC. Có nguy cơ bị hạ hạng tốt nghiệp.`
                  : `Còn ${safeCreditsLeft} TC trong giới hạn 5% của chương trình.`}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--muted)]/60 px-4 py-3">
              <span className="flex items-center gap-2 text-sm">
                <BookOpen aria-hidden="true" className="size-4 text-[var(--muted-fg)]" />
                Tín chỉ còn lại
              </span>
              <strong className="text-lg tabular-nums">{remainingCredits} TC</strong>
            </div>

            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
              <input
                type="checkbox"
                checked={data.hasDisciplineWarning}
                onChange={(event) => update('hasDisciplineWarning', event.target.checked)}
                className="size-4 shrink-0 rounded accent-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              />
              Có kỷ luật &gt;= Cảnh cáo
            </label>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Target aria-hidden="true" className="size-4 text-[var(--primary)]" />
                GPA mục tiêu
              </h3>
              <PresetGroup
                label="Chọn GPA mục tiêu"
                options={TARGET_PRESETS}
                value={data.targetGpa}
                onChange={(value) => update('targetGpa', value)}
              />
            </div>

            <NumberField
              label="GPA mục tiêu tùy chỉnh (hệ 4)"
              value={data.targetGpa}
              min={0}
              max={4}
              step={0.01}
              onCommit={(value) => update('targetGpa', value)}
            />

            <div
              role="status"
              aria-live="polite"
              className="space-y-3 rounded-xl border border-[var(--primary)]/25 bg-[var(--primary)]/5 p-4"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--primary)]">
                <Calculator aria-hidden="true" className="size-4" />
                Điểm cần đạt cho các học phần còn lại
              </h3>
              <Breakdown value={targetBreakdown} />
            </div>

            {(quotaExceeded || data.hasDisciplineWarning) && (
              <div className="flex items-start gap-3 rounded-xl border border-[var(--destructive)]/25 bg-[var(--destructive)]/5 p-4 text-sm leading-6 text-[var(--destructive)]">
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                <p>
                  Hạng tốt nghiệp Xuất sắc hoặc Giỏi có thể bị giảm một bậc do
                  {quotaExceeded && data.hasDisciplineWarning
                    ? ' vượt quỹ học lại 5% và có kỷ luật.'
                    : quotaExceeded ? ' vượt quỹ học lại 5%.' : ' có kỷ luật từ mức Cảnh cáo.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className={panelClass} aria-labelledby={`${id}-advisor`}>
        <header className="mb-5 flex items-start gap-3">
          <div className="rounded-xl bg-[var(--primary)]/10 p-2.5 text-[var(--primary)]">
            <Lightbulb aria-hidden="true" className="size-5" />
          </div>
          <div>
            <h2 id={`${id}-advisor`} className="text-lg font-semibold">Tư vấn môn nên học cải thiện</h2>
            <p className="mt-1 text-sm text-[var(--muted-fg)]">
              So sánh mức tăng GPA dự kiến và hiệu quả trên mỗi tín chỉ.
            </p>
          </div>
        </header>

        <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_2fr_1fr]">
          <NumberField
            label="Tối đa (TC)"
            value={maxRetakeCredits}
            min={0}
            max={1000}
            step={1}
            onCommit={setMaxRetakeCredits}
          />
          <label className={labelClass}>
            <span>Loại môn theo tên (vd: tiếng Nhật)</span>
            <input
              type="search"
              value={excludedName}
              onChange={(event) => setExcludedName(event.target.value)}
              placeholder="Nhập tên học phần cần loại..."
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span>Điểm mục tiêu</span>
            <select
              value={retakeGrade}
              onChange={(event) => setRetakeGrade(Number(event.target.value))}
              className={inputClass}
            >
              {RETAKE_GRADES.map((grade) => (
                <option key={grade.value} value={grade.value}>{grade.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="w-full min-w-[760px] text-sm">
            <caption className="sr-only">Danh sách học phần xếp theo hiệu quả cải thiện GPA</caption>
            <thead className="bg-[var(--muted)] text-[var(--muted-fg)]">
              <tr>
                <th scope="col" className="px-3 py-3 text-left font-medium">Học phần</th>
                <th scope="col" className={`${cellClass} font-medium`}>TC</th>
                <th scope="col" className={`${cellClass} font-medium`}>Điểm hiện tại</th>
                <th scope="col" className={`${cellClass} font-medium`}>Mức tăng GPA</th>
                <th scope="col" className={`${cellClass} font-medium`}>Hiệu quả / TC</th>
                <th scope="col" className="px-3 py-3 text-center font-medium">Đề xuất</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {recommendations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[var(--muted-fg)]">
                    Không có học phần phù hợp. Hãy kiểm tra bảng điểm hoặc điều chỉnh bộ lọc.
                  </td>
                </tr>
              ) : recommendations.map((item, index) => (
                <tr key={`${item.subject.id}-${index}`} className="transition-colors hover:bg-[var(--muted)]/40">
                  <th scope="row" className="min-w-48 px-3 py-3 text-left font-medium">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 min-w-5 text-xs tabular-nums text-[var(--muted-fg)]">{index + 1}.</span>
                      <span>{item.subject.name}</span>
                    </div>
                  </th>
                  <td className={cellClass}>{item.subject.credits}</td>
                  <td className={cellClass}>{item.currentGrade4.toFixed(1)}</td>
                  <td className={`${cellClass} font-semibold text-[var(--primary)]`}>{signedGpa(item.gpaGain)}</td>
                  <td className={cellClass}>{signedGpa(item.gainPerCredit, 4)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-center">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                      item.recommended
                        ? 'bg-[var(--primary)]/10 text-[var(--primary)]'
                        : 'bg-[var(--muted)] text-[var(--muted-fg)]'
                    }`}>
                      {item.recommended ? 'Nên cải thiện' : 'Cân nhắc'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-5 text-[var(--muted-fg)]">
          Kết quả mang tính dự kiến theo điểm mục tiêu. Kiểm tra điều kiện đăng ký và quy định
          tính điểm học cải thiện trước khi lựa chọn học phần.
        </p>
      </section>

      <section className={panelClass} aria-labelledby={`${id}-scenarios`}>
        <header className="mb-5 flex items-start gap-3">
          <div className="rounded-xl bg-[var(--primary)]/10 p-2.5 text-[var(--primary)]">
            <TrendingUp aria-hidden="true" className="size-5" />
          </div>
          <div>
            <h2 id={`${id}-scenarios`} className="text-lg font-semibold">
              Kịch bản tốt nhất & sàn an toàn theo mốc bằng
            </h2>
            <p className="mt-1 text-sm text-[var(--muted-fg)]">
              Mở từng mốc bằng để xem phương án phân bổ điểm chi tiết.
            </p>
          </div>
        </header>

        {scenarios.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-fg)]">
            Chưa đủ dữ liệu để xây dựng kịch bản tốt nghiệp.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="hidden grid-cols-[1.2fr_1fr_1fr_1fr_1.5rem] gap-4 px-4 text-xs font-medium text-[var(--muted-fg)] md:grid">
              <span>Mốc bằng</span>
              <span>GPA mục tiêu</span>
              <span>Tốt nhất</span>
              <span>Sàn an toàn</span>
              <span className="sr-only">Chi tiết</span>
            </div>
            {scenarios.map((scenario, index) => (
              <details
                key={`${scenario.label}-${index}`}
                className="group overflow-hidden rounded-xl border border-[var(--border)] open:border-[var(--primary)]/40"
              >
                <summary className="grid cursor-pointer list-none grid-cols-[1fr_1fr_1.5rem] items-center gap-3 p-4 text-sm transition-colors hover:bg-[var(--muted)]/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--primary)] md:grid-cols-[1.2fr_1fr_1fr_1fr_1.5rem] md:gap-4 [&::-webkit-details-marker]:hidden">
                  <span className="font-semibold">{scenario.label}</span>
                  <span className="tabular-nums">
                    <span className="block text-xs text-[var(--muted-fg)] md:hidden">Mục tiêu</span>
                    {scenario.targetGpa.toFixed(2)}
                  </span>
                  <span className="font-medium tabular-nums text-[var(--primary)]">
                    <span className="block text-xs text-[var(--muted-fg)] md:hidden">Tốt nhất</span>
                    {scenario.bestCaseGpa.toFixed(2)}
                  </span>
                  <span className="tabular-nums">
                    <span className="block text-xs text-[var(--muted-fg)] md:hidden">Sàn an toàn</span>
                    {!scenario.feasible ? 'Không khả thi' : scenario.safeFloorGpa.toFixed(2)}
                  </span>
                  <ChevronDown aria-hidden="true" className="col-start-3 row-start-1 size-5 justify-self-end text-[var(--muted-fg)] transition-transform group-open:rotate-180 md:col-start-auto md:row-start-auto" />
                </summary>
                <div className="space-y-3 border-t border-[var(--border)] bg-[var(--muted)]/30 p-4">
                  <h3 className="text-sm font-semibold">Phân bổ điểm theo kịch bản</h3>
                  <Breakdown value={scenario.breakdown} />
                </div>
              </details>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

'use client';

import { useId, useMemo } from 'react';
import {
  BarChart3,
  BookOpenCheck,
  CircleAlert,
  GraduationCap,
  LineChart,
  TrendingUp,
} from 'lucide-react';
import {
  computeLetterDistribution,
  computeSemesterTrends,
} from '@/lib/gpa-calculator';
import type { GpaData, GpaSummary } from '@/lib/types';

export interface ChartsTabProps {
  data: GpaData;
  summary: GpaSummary;
}

const LETTER_ORDER = ['A+', 'A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'F'] as const;
const GPA_TICKS = [0, 1, 2, 3, 4] as const;
const panelClass =
  'min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-6';

function clampPercent(value: number) {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
}

function percentOf(value: number, total: number) {
  return total > 0 ? clampPercent((value / total) * 100) : 0;
}

function formatPercent(value: number) {
  return `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
}

interface ProgressBarProps {
  label: string;
  value: number;
  valueText?: string;
  danger?: boolean;
  compact?: boolean;
}

function ProgressBar({ label, value, valueText, danger = false, compact = false }: ProgressBarProps) {
  const percent = clampPercent(value);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Number(percent.toFixed(1))}
      aria-valuetext={valueText ?? formatPercent(percent)}
      className={`w-full overflow-hidden rounded-full bg-[var(--muted)] ${compact ? 'h-2' : 'h-2.5'}`}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${
          danger ? 'bg-[var(--destructive)]' : 'bg-[var(--primary)]'
        }`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

interface SemesterChartProps {
  trends: ReturnType<typeof computeSemesterTrends>;
}

function SemesterChart({ trends }: SemesterChartProps) {
  const chartId = useId();
  const width = Math.max(620, trends.length * 94 + 90);
  const height = 300;
  const padding = { top: 28, right: 28, bottom: 54, left: 44 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const baseline = padding.top + plotHeight;
  const slotWidth = plotWidth / Math.max(trends.length, 1);
  const barWidth = Math.min(42, slotWidth * 0.48);

  function yScale(value: number) {
    return padding.top + (1 - Math.min(4, Math.max(0, value)) / 4) * plotHeight;
  }

  let runningPoints = 0;
  let runningCredits = 0;
  const points = trends.map((trend, index) => {
    runningPoints += trend.gpa4 * trend.credits;
    runningCredits += trend.credits;
    const cumulativeGpa = runningCredits > 0 ? runningPoints / runningCredits : trend.gpa4;
    return {
      ...trend,
      gpa: trend.gpa4,
      cumulativeGpa,
      x: padding.left + slotWidth * (index + 0.5),
      semesterY: yScale(trend.gpa4),
      cumulativeY: yScale(cumulativeGpa),
    };
  });

  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.cumulativeY}`)
    .join(' ');

  if (trends.length === 0) {
    return (
      <div className="flex min-h-60 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[var(--border)] px-6 py-10 text-center">
        <LineChart aria-hidden="true" className="size-9 text-[var(--muted-fg)]" />
        <div>
          <p className="font-medium">Chưa có dữ liệu học kỳ</p>
          <p className="mt-1 max-w-sm text-sm leading-6 text-[var(--muted-fg)]">
            Bổ sung thông tin học kỳ cho các học phần để xem xu hướng GPA theo thời gian.
          </p>
        </div>
      </div>
    );
  }

  return (
    <figure className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--muted-fg)]">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-sm bg-[var(--primary)]/25" />
          GPA học kỳ
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="relative h-0.5 w-5 rounded-full bg-[var(--primary)]">
            <span className="absolute left-1/2 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--primary)]" />
          </span>
          GPA tích lũy
        </span>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Biểu đồ GPA theo học kỳ, cuộn ngang để xem thêm"
        className="overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
      >
        <svg
          role="img"
          aria-labelledby={`${chartId}-title ${chartId}-description`}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="xMidYMid meet"
          className="block h-auto w-full"
          style={{ minWidth: `${width}px` }}
        >
          <title id={`${chartId}-title`}>Xu hướng GPA theo từng học kỳ</title>
          <desc id={`${chartId}-description`}>
            Biểu đồ cột GPA học kỳ và đường GPA tích lũy trên thang điểm từ 0 đến 4.
            {points.map((point) => ` ${point.semester}: GPA học kỳ ${point.gpa.toFixed(2)}, GPA tích lũy ${point.cumulativeGpa.toFixed(2)}.`).join('')}
          </desc>

          {GPA_TICKS.map((tick) => {
            const y = yScale(tick);
            return (
              <g key={tick}>
                <line
                  x1={padding.left}
                  x2={width - padding.right}
                  y1={y}
                  y2={y}
                  stroke="var(--border)"
                  strokeWidth={1}
                  strokeDasharray={tick === 0 ? undefined : '4 5'}
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={padding.left - 12}
                  y={y + 4}
                  textAnchor="end"
                  fontSize={12}
                  fill="var(--muted-fg)"
                >
                  {tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {points.map((point, index) => {
            const barHeight = Math.max(0, baseline - point.semesterY);
            return (
              <g key={`bar-${point.semester}-${index}`}>
                <title>{`${point.semester}: GPA học kỳ ${point.gpa.toFixed(2)}`}</title>
                <rect
                  x={point.x - barWidth / 2}
                  y={point.semesterY}
                  width={barWidth}
                  height={barHeight}
                  rx={Math.min(6, barHeight / 2)}
                  fill="var(--primary)"
                  fillOpacity={0.2}
                  className="transition-[fill-opacity] hover:fill-opacity-40"
                />
                <text
                  x={point.x}
                  y={baseline + 23}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--muted-fg)"
                >
                  <title>{point.semester}</title>
                  {point.semester.length > 15 ? `${point.semester.slice(0, 14)}…` : point.semester}
                </text>
                <text
                  x={point.x}
                  y={baseline + 40}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--muted-fg)"
                >
                  {point.gpa.toFixed(2)}
                </text>
              </g>
            );
          })}

          {points.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {points.map((point, index) => (
            <g key={`point-${point.semester}-${index}`}>
              <title>{`${point.semester}: GPA tích lũy ${point.cumulativeGpa.toFixed(2)}`}</title>
              <circle
                cx={point.x}
                cy={point.cumulativeY}
                r={4.5}
                fill="var(--card)"
                stroke="var(--primary)"
                strokeWidth={2.5}
                vectorEffect="non-scaling-stroke"
              />
              <text
                x={point.x}
                y={point.cumulativeY - 12}
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                fill="var(--primary)"
              >
                {point.cumulativeGpa.toFixed(2)}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <figcaption className="text-xs leading-5 text-[var(--muted-fg)]">
        Cột biểu thị GPA từng học kỳ. Đường nối biểu thị GPA tích lũy đến cuối mỗi học kỳ.
      </figcaption>
    </figure>
  );
}

export function ChartsTab({ data, summary }: ChartsTabProps) {
  const id = useId();

  const trends = useMemo(
    () => computeSemesterTrends(data.subjects).filter((trend) => trend.semester.trim().length > 0),
    [data.subjects],
  );

  const distribution = useMemo(
    () => computeLetterDistribution(data.subjects),
    [data.subjects],
  );

  const letterRows = useMemo(() => {
    const counts = new Map(distribution.map((item) => [item.letter, item.count] as const));
    const total = distribution.reduce((sum, item) => sum + item.count, 0);
    return LETTER_ORDER.map((letter) => {
      const count = counts.get(letter) ?? 0;
      return { letter, count, percentage: percentOf(count, total) };
    });
  }, [distribution]);

  const totalSubjects = letterRows.reduce((sum, row) => sum + row.count, 0);
  const completedCredits = summary.completedCredits;
  const remainingCredits = Math.max(0, data.programTotalCredits - completedCredits);
  const completion = percentOf(completedCredits, data.programTotalCredits);
  const debtCredits = summary.failedCredits;
  const quotaExceeded = summary.retakeUsedCredits > summary.retakeQuotaCredits;
  const quotaProgress = summary.retakeQuotaCredits > 0
    ? percentOf(summary.retakeUsedCredits, summary.retakeQuotaCredits)
    : summary.retakeUsedCredits > 0 ? 100 : 0;

  return (
    <div className="space-y-5 text-[var(--foreground)]">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <article className={`${panelClass} flex flex-col gap-4`}>
          <header className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-[var(--muted-fg)]">Tiến độ hoàn thành CTĐT</h2>
            <BookOpenCheck aria-hidden="true" className="size-5 shrink-0 text-[var(--primary)]" />
          </header>
          <div>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">{formatPercent(completion)}</p>
            <p className="mt-1 text-sm tabular-nums text-[var(--muted-fg)]">
              {completedCredits} / {data.programTotalCredits} TC đã tích lũy
            </p>
          </div>
          <div className="mt-auto space-y-2">
            <ProgressBar
              label="Tiến độ hoàn thành chương trình đào tạo"
              value={completion}
              valueText={`${completedCredits} trên ${data.programTotalCredits} tín chỉ`}
            />
            <p className="text-xs text-[var(--muted-fg)]">
              {remainingCredits > 0
                ? `Còn ${remainingCredits} TC để hoàn thành chương trình.`
                : 'Đã đạt số tín chỉ yêu cầu của chương trình.'}
            </p>
          </div>
        </article>

        <article className={`${panelClass} flex flex-col gap-4`}>
          <header className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-[var(--muted-fg)]">Tín chỉ nợ (Điểm F)</h2>
            <CircleAlert
              aria-hidden="true"
              className={`size-5 shrink-0 ${debtCredits > 0 ? 'text-[var(--destructive)]' : 'text-[var(--primary)]'}`}
            />
          </header>
          <div>
            <p className={`text-3xl font-semibold tracking-tight tabular-nums ${debtCredits > 0 ? 'text-[var(--destructive)]' : ''}`}>
              {debtCredits} <span className="text-lg font-medium">TC</span>
            </p>
            <p className="mt-1 text-sm text-[var(--muted-fg)]">
              {debtCredits > 0 ? 'Tín chỉ chưa đạt yêu cầu' : 'Không còn tín chỉ nợ'}
            </p>
          </div>
          <div className="mt-auto space-y-2">
            <ProgressBar
              label="Tỷ lệ tín chỉ nợ trên tổng chương trình"
              value={percentOf(debtCredits, data.programTotalCredits)}
              danger={debtCredits > 0}
            />
            <p className="text-xs text-[var(--muted-fg)]">
              Chiếm {formatPercent(percentOf(debtCredits, data.programTotalCredits))} tổng tín chỉ CTĐT.
            </p>
          </div>
        </article>

        <article className={`${panelClass} flex flex-col gap-4 md:col-span-2 xl:col-span-1`}>
          <header className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-[var(--muted-fg)]">Hạng bằng dự kiến</h2>
            <GraduationCap aria-hidden="true" className="size-5 shrink-0 text-[var(--primary)]" />
          </header>
          <div>
            <p className="text-2xl font-semibold tracking-tight text-[var(--primary)]">
              {summary.rank || 'Chưa xác định'}
            </p>
            <p className="mt-1 text-sm tabular-nums text-[var(--muted-fg)]">
              GPA tích lũy: {summary.gpa4.toFixed(2)} / 4.00
            </p>
          </div>
          <div className="mt-auto space-y-2">
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <span className="font-medium">Quỹ học lại 5%</span>
              <span className={`font-medium tabular-nums ${quotaExceeded ? 'text-[var(--destructive)]' : 'text-[var(--muted-fg)]'}`}>
                {summary.retakeUsedCredits} / {summary.retakeQuotaCredits} TC
              </span>
            </div>
            <ProgressBar
              label="Quỹ học lại 5%"
              value={quotaProgress}
              danger={quotaExceeded}
              valueText={`${summary.retakeUsedCredits} trên ${summary.retakeQuotaCredits} tín chỉ`}
              compact
            />
            {quotaExceeded && (
              <p className="text-xs text-[var(--destructive)]">Đã vượt ngưỡng học lại 5%.</p>
            )}
          </div>
        </article>
      </div>

      <section className={panelClass} aria-labelledby={`${id}-trends`}>
        <header className="mb-5 flex items-start gap-3">
          <div className="rounded-xl bg-[var(--primary)]/10 p-2.5 text-[var(--primary)]">
            <TrendingUp aria-hidden="true" className="size-5" />
          </div>
          <div>
            <h2 id={`${id}-trends`} className="text-lg font-semibold">Xu hướng GPA theo từng học kỳ</h2>
            <p className="mt-1 text-sm text-[var(--muted-fg)]">
              Theo dõi sự thay đổi kết quả học tập trên thang điểm 4.
            </p>
          </div>
        </header>
        <SemesterChart trends={trends} />
      </section>

      <section className={panelClass} aria-labelledby={`${id}-distribution`}>
        <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-[var(--primary)]/10 p-2.5 text-[var(--primary)]">
              <BarChart3 aria-hidden="true" className="size-5" />
            </div>
            <div>
              <h2 id={`${id}-distribution`} className="text-lg font-semibold">Phân bố điểm chữ (A+ → F)</h2>
              <p className="mt-1 text-sm text-[var(--muted-fg)]">
                Tỷ lệ học phần theo từng mức điểm chữ.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[var(--muted)] px-3 py-1.5 text-xs font-medium tabular-nums">
            {totalSubjects} học phần
          </span>
        </header>

        {totalSubjects === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-10 text-center text-sm text-[var(--muted-fg)]">
            Chưa có học phần được quy đổi điểm chữ.
          </div>
        ) : (
          <div className="space-y-4">
            {letterRows.map((row) => (
              <div key={row.letter} className="grid grid-cols-[2.25rem_minmax(0,1fr)_2.5rem_3.75rem] items-center gap-3 sm:grid-cols-[3rem_minmax(0,1fr)_6rem_4.5rem] sm:gap-4">
                <span className={`text-sm font-semibold ${row.letter === 'F' ? 'text-[var(--destructive)]' : ''}`}>
                  {row.letter}
                </span>
                <ProgressBar
                  label={`Tỷ lệ điểm ${row.letter}`}
                  value={row.percentage}
                  valueText={`${row.count} học phần, ${formatPercent(row.percentage)}`}
                  danger={row.letter === 'F'}
                />
                <span className="whitespace-nowrap text-right text-sm tabular-nums text-[var(--muted-fg)]">
                  {row.count}<span className="hidden sm:inline"> học phần</span>
                </span>
                <span className="text-right text-sm font-medium tabular-nums">
                  {formatPercent(row.percentage)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

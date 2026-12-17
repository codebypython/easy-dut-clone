'use client';

import { useMemo, type RefObject } from 'react';
import { AlertTriangle, Clock3, MapPin, UserRound } from 'lucide-react';
import { PERIOD_TIMES } from '@/lib/schedule-parser';
import type { ScheduleConflict, ScheduleCourse, ScheduleSlot } from '@/lib/types';

interface ScheduleGridProps {
  courses: ScheduleCourse[];
  conflicts: ScheduleConflict[];
  filterWeek: number | null;
  gridRef: RefObject<HTMLDivElement | null>;
}

interface GridEntry {
  key: string;
  course: ScheduleCourse;
  slot: ScheduleSlot;
}

interface GridCell {
  entries: GridEntry[];
  rowSpan: number;
  hidden: boolean;
}

const DAYS = [2, 3, 4, 5, 6, 7] as const;
const PERIODS = Array.from({ length: 10 }, (_, index) => index + 1);

function getPeriodTime(period: number): string {
  const times: unknown = PERIOD_TIMES;

  if (typeof times !== 'object' || times === null) return '';

  const index = Array.isArray(times) && times.length === 10 ? period - 1 : period;
  const value: unknown = (times as Record<number, unknown>)[index];

  if (typeof value === 'string') return value;

  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string').join(' – ');
  }

  if (typeof value === 'object' && value !== null) {
    const time = value as Record<string, unknown>;
    const start = time.start ?? time.startTime;
    const end = time.end ?? time.endTime;

    if (typeof start === 'string' && typeof end === 'string') {
      return `${start} – ${end}`;
    }
  }

  return '';
}

function getSlotWeeks(course: ScheduleCourse, _slot: ScheduleSlot): readonly number[] | null {
  return Array.isArray(course.weeks) ? course.weeks : null;
}

function hasSameEntries(first: GridEntry[], second: GridEntry[]): boolean {
  return (
    first.length === second.length &&
    first.every((entry, index) => entry.key === second[index]?.key)
  );
}

function buildGrid(courses: ScheduleCourse[], filterWeek: number | null): GridCell[][] {
  const grid: GridCell[][] = PERIODS.map(() =>
    DAYS.map(() => ({ entries: [], rowSpan: 1, hidden: false })),
  );

  courses.forEach((course, courseIndex) => {
    course.schedules.forEach((slot, slotIndex) => {
      const weeks = getSlotWeeks(course, slot);

      if (filterWeek !== null && weeks !== null && !weeks.includes(filterWeek)) {
        return;
      }

      const dayIndex = DAYS.findIndex((day) => day === slot.day);
      if (dayIndex === -1) return;

      const entry: GridEntry = {
        key: `${courseIndex}-${slotIndex}`,
        course,
        slot,
      };

      PERIODS.forEach((period, periodIndex) => {
        if (period >= slot.startPeriod && period <= slot.endPeriod) {
          grid[periodIndex][dayIndex].entries.push(entry);
        }
      });
    });
  });

  DAYS.forEach((_, dayIndex) => {
    let periodIndex = 0;

    while (periodIndex < PERIODS.length) {
      const cell = grid[periodIndex][dayIndex];

      if (cell.entries.length === 0) {
        periodIndex += 1;
        continue;
      }

      let nextIndex = periodIndex + 1;

      while (
        nextIndex < PERIODS.length &&
        hasSameEntries(cell.entries, grid[nextIndex][dayIndex].entries)
      ) {
        grid[nextIndex][dayIndex].hidden = true;
        cell.rowSpan += 1;
        nextIndex += 1;
      }

      periodIndex = nextIndex;
    }
  });

  return grid;
}

interface CourseCardProps {
  entry: GridEntry;
  isConflict: boolean;
}

function CourseCard({ entry, isConflict }: CourseCardProps) {
  const { course, slot } = entry;
  const room = 'room' in slot && typeof slot.room === 'string'
    ? slot.room
    : 'room' in course && typeof course.room === 'string'
      ? course.room
      : '';
  const periodRange = slot.startPeriod === slot.endPeriod
    ? `Tiết ${slot.startPeriod}`
    : `Tiết ${slot.startPeriod}–${slot.endPeriod}`;

  return (
    <article
      className={`${isConflict ? 'course-conflict' : `course-${course.color}`} flex min-w-0 flex-1 flex-col gap-1.5 rounded-lg border p-2 text-left text-xs leading-5`}
      title={[course.name, room, periodRange, course.lecturer].filter(Boolean).join(' · ')}
    >
      <div className="flex items-start gap-1.5">
        {isConflict && (
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-label="Trùng lịch" />
        )}
        <h3 className="min-w-0 font-semibold leading-5 [overflow-wrap:anywhere]">
          {course.name}
        </h3>
      </div>

      <div className="flex items-start gap-1.5">
        <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {room || 'Chưa có phòng'}
        </span>
      </div>

      <div className="flex items-start gap-1.5">
        <Clock3 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>{periodRange}</span>
      </div>

      <div className="flex items-start gap-1.5">
        <UserRound className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {course.lecturer || 'Chưa có giảng viên'}
        </span>
      </div>
    </article>
  );
}

export function ScheduleGrid({ courses, conflicts, filterWeek, gridRef }: ScheduleGridProps) {
  const grid = useMemo(() => buildGrid(courses, filterWeek), [courses, filterWeek]);

  const hasVisibleConflicts = grid.some((row) =>
    row.some((cell) => !cell.hidden && cell.entries.length > 1),
  );

  return (
    <div
      ref={gridRef}
      className="overflow-x-auto bg-[var(--card)] p-4 rounded-xl border border-[var(--border)]"
    >
      {hasVisibleConflicts && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-lg border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-3 py-2 text-sm text-[var(--destructive)]"
        >
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          <span>
            {filterWeek === null && conflicts.length > 0
              ? `Phát hiện ${conflicts.length} trường hợp trùng lịch.`
              : 'Có học phần trùng tiết trong thời khóa biểu.'}
          </span>
        </div>
      )}

      <table className="w-full min-w-[1100px] table-fixed border-collapse text-sm text-[var(--foreground)]">
        <caption className="sr-only">
          {filterWeek === null ? 'Thời khóa biểu tất cả các tuần' : `Thời khóa biểu tuần ${filterWeek}`}
        </caption>

        <colgroup>
          <col className="w-28" />
          {DAYS.map((day) => (
            <col key={day} />
          ))}
        </colgroup>

        <thead>
          <tr className="bg-[var(--muted)]">
            <th
              scope="col"
              className="border border-[var(--border)] px-3 py-3 text-center font-semibold"
            >
              Tiết
            </th>
            {DAYS.map((day) => (
              <th
                key={day}
                scope="col"
                className="border border-[var(--border)] px-3 py-3 text-center font-semibold"
              >
                Thứ {day}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {PERIODS.map((period, periodIndex) => (
            <tr key={period} className="h-24">
              <th
                scope="row"
                className="border border-[var(--border)] bg-[var(--muted)]/50 px-2 py-3 text-center align-middle"
              >
                <span className="block font-semibold">Tiết {period}</span>
                <span className="mt-1 block text-xs font-normal tabular-nums text-[var(--muted-foreground)]">
                  {getPeriodTime(period)}
                </span>
              </th>

              {DAYS.map((day, dayIndex) => {
                const cell = grid[periodIndex][dayIndex];

                if (cell.hidden) return null;

                const isConflict = cell.entries.length > 1;

                return (
                  <td
                    key={day}
                    rowSpan={cell.rowSpan}
                    className="border border-[var(--border)] p-1 align-top"
                  >
                    {cell.entries.length > 0 && (
                      <div
                        className="flex items-stretch gap-1"
                        style={{ minHeight: `calc(${cell.rowSpan * 6}rem - 0.5rem)` }}
                      >
                        {cell.entries.map((entry) => (
                          <CourseCard
                            key={entry.key}
                            entry={entry}
                            isConflict={isConflict}
                          />
                        ))}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

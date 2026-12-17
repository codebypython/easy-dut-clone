import { createEvents, type EventAttributes } from 'ics';
import { PERIOD_TIMES } from './schedule-parser';
import type { ExamItem, ScheduleCourse } from './types';

type CalendarDate = [number, number, number];
type CalendarDateTime = [number, number, number, number, number];

type PeriodTime = {
  start: string;
  end: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const VIETNAM_UTC_OFFSET_MINUTES = 7 * 60;
const SCHEDULE_CALENDAR_NAME = 'Thời khóa biểu DUT';
const EXAM_CALENDAR_NAME = 'Lịch thi DUT';

function parseDate(value: string): CalendarDate {
  const input = value.trim();
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(input);
  const localMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(input);

  let year: number;
  let month: number;
  let day: number;

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (localMatch) {
    year = Number(localMatch[3]);
    month = Number(localMatch[2]);
    day = Number(localMatch[1]);
  } else {
    throw new Error(`Ngày không hợp lệ: ${value}.`);
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Ngày không hợp lệ: ${value}.`);
  }

  return [year, month, day];
}

function parseTime(value: string): [number, number] {
  const match = /^(\d{1,2})\s*[:hH]\s*(\d{2})(?::00)?$/.exec(
    value.trim(),
  );

  if (!match) {
    throw new Error(`Giờ không hợp lệ: ${value}.`);
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);

  if (hour > 23 || minute > 59) {
    throw new Error(`Giờ không hợp lệ: ${value}.`);
  }

  return [hour, minute];
}

function getDateTimestamp(date: CalendarDate): number {
  const [year, month, day] = date;
  return Date.UTC(year, month - 1, day);
}

function dateFromTimestamp(timestamp: number): CalendarDate {
  const date = new Date(timestamp);

  return [
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
  ];
}

function toUtcDateTime(
  date: CalendarDate,
  time: string,
): CalendarDateTime {
  const [year, month, day] = date;
  const [hour, minute] = parseTime(time);

  // DUT uses Vietnam time (UTC+07:00), independently of the browser timezone.
  const utc = new Date(
    Date.UTC(
      year,
      month - 1,
      day,
      hour,
      minute - VIETNAM_UTC_OFFSET_MINUTES,
    ),
  );

  return [
    utc.getUTCFullYear(),
    utc.getUTCMonth() + 1,
    utc.getUTCDate(),
    utc.getUTCHours(),
    utc.getUTCMinutes(),
  ];
}

function getEventTimes(
  date: CalendarDate,
  startTime: string,
  endTime: string,
): {
  start: CalendarDateTime;
  end: CalendarDateTime;
  startInputType: 'utc';
  startOutputType: 'utc';
  endInputType: 'utc';
  endOutputType: 'utc';
} {
  const [startHour, startMinute] = parseTime(startTime);
  const [endHour, endMinute] = parseTime(endTime);

  if (endHour * 60 + endMinute <= startHour * 60 + startMinute) {
    throw new Error(
      `Giờ kết thúc phải sau giờ bắt đầu: ${startTime} - ${endTime}.`,
    );
  }

  return {
    start: toUtcDateTime(date, startTime),
    end: toUtcDateTime(date, endTime),
    startInputType: 'utc',
    startOutputType: 'utc',
    endInputType: 'utc',
    endOutputType: 'utc',
  };
}

function getPeriodTime(period: number): PeriodTime {
  if (!Number.isInteger(period) || period < 1) {
    throw new Error(`Số tiết học không hợp lệ: ${period}.`);
  }

  const times: unknown = PERIOD_TIMES;
  let entry: unknown;

  if (Array.isArray(times)) {
    const entries: readonly unknown[] = times;
    const first = entries[0];
    const zeroBased = first !== undefined && first !== null;
    entry = entries[zeroBased ? period - 1 : period];
  } else if (typeof times === 'object' && times !== null) {
    entry = (times as Record<number, unknown>)[period];
  }

  if (
    typeof entry === 'object' &&
    entry !== null &&
    'start' in entry &&
    'end' in entry &&
    typeof entry.start === 'string' &&
    typeof entry.end === 'string'
  ) {
    return { start: entry.start, end: entry.end };
  }

  if (Array.isArray(entry)) {
    const pair: readonly unknown[] = entry;
    const [start, end] = pair;

    if (typeof start === 'string' && typeof end === 'string') {
      return { start, end };
    }
  }

  throw new Error(`Không tìm thấy khung giờ của tiết ${period}.`);
}

function getSlotNumber(
  slot: object,
  keys: readonly string[],
  label: string,
): number {
  const fields = slot as Record<string, unknown>;

  for (const key of keys) {
    const value = fields[key];

    if (typeof value === 'number' && Number.isInteger(value)) {
      return value;
    }
  }

  throw new Error(`Thiếu hoặc sai thông tin ${label} trong lịch học.`);
}

function getDayOffset(slot: object): number {
  const day = getSlotNumber(slot, ['day', 'dayOfWeek', 'weekday'], 'thứ');

  // DUT convention: 2 = Monday, ..., 7 = Saturday, 8 or 0 = Sunday.
  if (day === 0 || day === 8) return 6;
  if (day >= 2 && day <= 7) return day - 2;

  throw new Error(`Thứ trong tuần không hợp lệ: ${day}.`);
}

function serializeEvents(
  events: EventAttributes[],
  emptyMessage: string,
): string {
  if (events.length === 0) {
    throw new Error(emptyMessage);
  }

  const { error, value } = createEvents(events);

  if (error || !value) {
    throw new Error(
      `Không thể tạo tệp lịch ICS: ${error?.message ?? 'Dữ liệu lịch không hợp lệ.'}`,
    );
  }

  return value;
}

export function buildScheduleIcs(
  courses: ScheduleCourse[],
  week1MondayIso: string,
): string {
  if (courses.length === 0) {
    throw new Error('Không có lịch học để xuất.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(week1MondayIso)) {
    throw new Error('Ngày bắt đầu tuần 1 phải có định dạng YYYY-MM-DD.');
  }

  const firstMonday = getDateTimestamp(parseDate(week1MondayIso));

  if (new Date(firstMonday).getUTCDay() !== 1) {
    throw new Error('Ngày bắt đầu tuần 1 phải là thứ Hai.');
  }

  const events: EventAttributes[] = [];

  for (const course of courses) {
    if (course.weeks.length === 0) continue;
    for (const slot of course.schedules) {
      const dayOffset = getDayOffset(slot);
      const startPeriod = getSlotNumber(
        slot,
        ['startPeriod', 'periodStart', 'start'],
        'tiết bắt đầu',
      );
      const endPeriod = getSlotNumber(
        slot,
        ['endPeriod', 'periodEnd', 'end'],
        'tiết kết thúc',
      );

      if (endPeriod < startPeriod) {
        throw new Error(
          `Khoảng tiết học không hợp lệ của môn ${course.name}.`,
        );
      }

      const startTime = getPeriodTime(startPeriod).start;
      const endTime = getPeriodTime(endPeriod).end;

      for (const week of new Set<number>(course.weeks)) {
        if (!Number.isSafeInteger(week) || week < 1) {
          throw new Error(
            `Tuần học không hợp lệ của môn ${course.name}: ${week}.`,
          );
        }

        const offset = (week - 1) * 7 + dayOffset;
        const date = dateFromTimestamp(firstMonday + offset * DAY_MS);

        events.push({
          ...getEventTimes(date, startTime, endTime),
          title: `${course.name} (${course.code})`,
          location: slot.room,
          description: `Giảng viên: ${course.lecturer}`,
          calName: SCHEDULE_CALENDAR_NAME,
        });
      }
    }
  }

  return serializeEvents(events, 'Không có lịch học để xuất.');
}

function addMinutesToTime(time: string, deltaMinutes: number): string {
  const [h, m] = parseTime(time);
  const total = Math.min(23 * 60 + 59, h * 60 + m + deltaMinutes);
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function buildExamsIcs(exams: ExamItem[]): string {
  const events: EventAttributes[] = exams.map((exam) => {
    const start = exam.start?.trim() || '07:00';
    const end = exam.end?.trim() || addMinutesToTime(start, 120);
    return {
      ...getEventTimes(parseDate(exam.date), start, end),
      title: `Thi: ${exam.name}`,
      location: exam.room,
      calName: EXAM_CALENDAR_NAME,
    };
  });

  return serializeEvents(events, 'Không có lịch thi để xuất.');
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/calendar;charset=utf-8',
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  try {
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

import type {
  CourseColor,
  ScheduleConflict,
  ScheduleCourse,
  ScheduleSlot,
} from './types';

export const PERIOD_TIMES: Record<number, { start: string; end: string }> = {
  1: { start: '07:00', end: '07:50' },
  2: { start: '08:00', end: '08:50' },
  3: { start: '09:00', end: '09:50' },
  4: { start: '10:00', end: '10:50' },
  5: { start: '11:00', end: '11:50' },
  6: { start: '12:30', end: '13:20' },
  7: { start: '13:30', end: '14:20' },
  8: { start: '14:30', end: '15:20' },
  9: { start: '15:30', end: '16:20' },
  10: { start: '16:30', end: '17:20' },
};

export const COURSE_COLORS: CourseColor[] = [
  'blue',
  'emerald',
  'violet',
  'amber',
  'rose',
];

const DAY_SOURCE = String.raw`(?:th[ứu]\s*[2-8]|t\s*[2-8]|ch[ủu]\s*nh[ậa]t|cn)`;
const DAY_PATTERN = new RegExp(`\\b${DAY_SOURCE}(?=\\s*[:,.\\-]|\\s+\\d)`, 'iu');
const WEEK_SOURCE = String.raw`\d{1,2}(?:\s*-\s*\d{1,2})?(?:\s*[,;]\s*\d{1,2}(?:\s*-\s*\d{1,2})?)*`;

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function clean(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/[–—−]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function hash(value: string): string {
  let result = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    result = Math.imul(result ^ value.charCodeAt(i), 16777619);
  }
  return (result >>> 0).toString(36);
}

export function expandWeeks(weeksRaw: string): number[] {
  const weeks = new Set<number>();
  const input = clean(weeksRaw).replace(/^(?:tuần|tuan|weeks?)\s*:?\s*/iu, '');

  for (const token of input.split(/[,;]/)) {
    const match = token.trim().match(/^(\d{1,3})(?:\s*-\s*(\d{1,3}))?$/);
    if (!match) continue;

    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (start < 1 || end < start) continue;

    for (let week = start; week <= end; week += 1) {
      weeks.add(week);
    }
  }

  return [...weeks].sort((a, b) => a - b);
}

export function parseScheduleSlots(raw: string): ScheduleSlot[] {
  const text = clean(raw);
  const pattern = new RegExp(
    `\\b(${DAY_SOURCE})\\s*[:,.\\-]?\\s*(?:tiết|tiet)?\\s*(\\d{1,2})(?:\\s*(?:-|đến|den)\\s*(\\d{1,2}))?`,
    'giu',
  );
  const matches = [...text.matchAll(pattern)];
  const slots: ScheduleSlot[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < matches.length; i += 1) {
    const match = matches[i];
    if (!match) continue;

    const dayText = normalize(match[1] ?? '');
    const dayOfWeek = dayText === 'cn' || dayText === 'chu nhat'
      ? 8
      : Number(dayText.match(/\d/)?.[0]);
    const startPeriod = Number(match[2]);
    const endPeriod = Number(match[3] ?? match[2]);

    if (
      dayOfWeek < 2 || dayOfWeek > 8 ||
      !Number.isInteger(dayOfWeek) ||
      !PERIOD_TIMES[startPeriod] || !PERIOD_TIMES[endPeriod] ||
      endPeriod < startPeriod
    ) continue;

    const offset = (match.index ?? 0) + match[0].length;
    const nextOffset = matches[i + 1]?.index ?? text.length;
    const suffix = text.slice(offset, nextOffset)
      .replace(/^\s*[,.:\-]?\s*/, '')
      .replace(/^(?:phòng|phong|room)\s*:?\s*/iu, '');
    const roomMatch = suffix.match(/^\(([^)]+)\)|^([\p{L}\d][\p{L}\d._\/-]*)/u);
    const candidate = clean(roomMatch?.[1] ?? roomMatch?.[2] ?? '');
    const room = /^(?:tuan|weeks?|trang|da|chua)$/.test(normalize(candidate))
      ? ''
      : candidate;
    const key = `${dayOfWeek}:${startPeriod}:${endPeriod}:${normalize(room)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const slot = {
      dayOfWeek,
      day: dayOfWeek,
      startPeriod,
      endPeriod,
      room,
      startTime: PERIOD_TIMES[startPeriod]!.start,
      endTime: PERIOD_TIMES[endPeriod]!.end,
    };
    slots.push(slot);
  }

  return slots;
}

interface ScheduleRow {
  code: string;
  name: string;
  credits: number;
  teacher: string;
  scheduleRaw: string;
  weeksRaw: string;
  status: string;
}

type ScheduleColumn = keyof ScheduleRow;
type ScheduleHeader = Partial<Record<ScheduleColumn, number>>;

function readHeader(cells: string[]): ScheduleHeader | null {
  const header: ScheduleHeader = {};
  cells.forEach((cell, index) => {
    const label = normalize(cell);
    if (/^(ma lhp|ma lop hoc phan|ma hp|ma hoc phan|course code)/.test(label)) {
      header.code = index;
    } else if (/^(ten lhp|ten lop hoc phan|ten hp|ten hoc phan|hoc phan|course name)/.test(label)) {
      header.name = index;
    } else if (/^(so tc|stc|tc|so tin chi|tin chi|credits)/.test(label)) {
      header.credits = index;
    } else if (/^(giang vien|giao vien|gv|lecturer|teacher)/.test(label)) {
      header.teacher = index;
    } else if (/^(thoi khoa bieu|tkb|lich hoc|schedule)/.test(label)) {
      header.scheduleRaw = index;
    } else if (/^(tuan hoc|tuan|weeks)/.test(label)) {
      header.weeksRaw = index;
    } else if (/^(trang thai|status)/.test(label)) {
      header.status = index;
    }
  });
  return header.name !== undefined && header.scheduleRaw !== undefined ? header : null;
}

function parseCredits(raw: string): number {
  const value = Number(raw.replace(',', '.').replace(/\s*(?:TC|tín chỉ)$/iu, ''));
  return Number.isFinite(value) && value >= 0 && value <= 30 ? value : 0;
}

function parseTsvRow(cells: string[], header: ScheduleHeader | null): ScheduleRow | null {
  const scheduleIndex = header?.scheduleRaw ?? cells.findIndex((cell) => DAY_PATTERN.test(cell));
  if (scheduleIndex < 0) return null;

  const hasIndex = /^\d{1,3}[.)]?$/.test(cells[0] ?? '') && scheduleIndex >= 4;
  const offset = hasIndex ? 1 : 0;
  const codeIndex = header?.code ?? offset;
  const nameIndex = header?.name ?? offset + 1;
  const creditsIndex = header?.credits ?? offset + 2;
  const teacherIndex = header?.teacher ?? offset + 3;
  const weeksIndex = header?.weeksRaw ?? scheduleIndex + 1;
  const statusIndex = header?.status ?? weeksIndex + 1;
  const name = cells[nameIndex] ?? '';
  const scheduleRaw = cells[scheduleIndex] ?? '';
  if (!name || !scheduleRaw) return null;

  return {
    code: cells[codeIndex] ?? '',
    name,
    credits: creditsIndex < scheduleIndex ? parseCredits(cells[creditsIndex] ?? '') : 0,
    teacher: teacherIndex < scheduleIndex ? cells[teacherIndex] ?? '' : '',
    scheduleRaw,
    weeksRaw: cells[weeksIndex] ?? '',
    status: cells[statusIndex] ?? '',
  };
}

function parseOcrRow(raw: string): ScheduleRow | null {
  const line = clean(raw.replace(/\|/g, ' '));
  const dayMatch = DAY_PATTERN.exec(line);
  if (!dayMatch || dayMatch.index === 0) return null;

  let prefix = line.slice(0, dayMatch.index)
    .replace(/^\s*\d{1,3}[.)]?\s+/, '')
    .replace(/[,;:\-\s]+$/, '')
    .trim();
  let suffix = line.slice(dayMatch.index);
  let weeksRaw = '';
  let status = '';

  const explicitWeeks = new RegExp(`(?:tuần(?: học)?|tuan(?: hoc)?|weeks?)\\s*:?\\s*(${WEEK_SOURCE})`, 'iu').exec(suffix);
  const trailingWeeks = new RegExp(`\\s+(${WEEK_SOURCE})(?=\\s+(?:đã|chưa|da|chua|hủy|huy|đăng|dang)\\b|\\s*$)`, 'iu').exec(suffix);
  const weekMatch = explicitWeeks ?? trailingWeeks;
  if (weekMatch) {
    weeksRaw = clean(weekMatch[1] ?? '');
    status = clean(suffix.slice(weekMatch.index + weekMatch[0].length));
    suffix = suffix.slice(0, weekMatch.index).trim();
  }

  const codeMatch = prefix.match(/^([\p{L}\d][\p{L}\d._\/-]*\d[\p{L}\d._\/-]*)\s+/u);
  const code = codeMatch?.[1] ?? '';
  if (codeMatch) prefix = prefix.slice(codeMatch[0].length).trim();

  let name = prefix;
  let teacher = '';
  let credits = 0;
  const creditMatch = /\s+(\d{1,2}(?:[.,]\d+)?)\s*(?:TC|tín chỉ)?(?:\s+|$)/iu.exec(prefix);
  if (creditMatch) {
    name = prefix.slice(0, creditMatch.index).trim();
    credits = parseCredits(creditMatch[1] ?? '');
    teacher = prefix.slice(creditMatch.index + creditMatch[0].length).trim();
  }

  if (!name || !/\p{L}/u.test(name)) return null;
  return { code, name, credits, teacher, scheduleRaw: suffix, weeksRaw, status };
}

export function parseScheduleText(rawText: string): ScheduleCourse[] {
  if (!rawText.trim()) {
    throw new Error('Vui lòng nhập dữ liệu thời khóa biểu.');
  }

  const courses: ScheduleCourse[] = [];
  const seen = new Set<string>();
  let header: ScheduleHeader | null = null;
  const lines = rawText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');

  for (const line of lines) {
    if (!line.trim()) continue;
    const cells = line.split('\t').map(clean);
    const detectedHeader = readHeader(cells);
    if (detectedHeader) {
      header = detectedHeader;
      continue;
    }

    const row = cells.length >= 4
      ? parseTsvRow(cells, header) ?? parseOcrRow(line)
      : parseOcrRow(line);
    if (!row || !row.name) continue;

    const slots = parseScheduleSlots(row.scheduleRaw);
    if (slots.length === 0) continue;
    const weeks = expandWeeks(row.weeksRaw);
    const identity = [
      normalize(row.code),
      normalize(row.name),
      normalize(row.teacher),
      JSON.stringify(slots),
      weeks.join(','),
    ].join('|');
    if (seen.has(identity)) continue;
    seen.add(identity);

    const color = COURSE_COLORS[courses.length % COURSE_COLORS.length]!;
    const course: ScheduleCourse = {
      id: `course-${hash(identity)}`,
      code: row.code,
      name: row.name,
      credits: row.credits,
      lecturer: row.teacher,
      schedules: slots,
      weeksRaw: row.weeksRaw,
      weeks,
      status: row.status,
      color,
    };
    courses.push(course);
  }

  if (courses.length === 0) {
    throw new Error('Không tìm thấy học phần hợp lệ. Vui lòng kiểm tra tên học phần, thứ, tiết học và định dạng dữ liệu từ dk.dut.udn.vn.');
  }
  return courses;
}

function slotDay(slot: ScheduleSlot): number {
  if ('dayOfWeek' in slot && typeof slot.dayOfWeek === 'number') return slot.dayOfWeek;
  if ('day' in slot && typeof slot.day === 'number') return slot.day;
  return 0;
}

export function detectScheduleConflicts(
  courses: ScheduleCourse[],
  filterWeek?: number | null,
): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];

  for (let i = 0; i < courses.length; i += 1) {
    const courseA = courses[i]!;
    const weeksA = new Set(courseA.weeks);
    for (let j = i + 1; j < courses.length; j += 1) {
      const courseB = courses[j]!;
      const sharedWeeks = [...new Set(courseB.weeks)]
        .filter((week) => weeksA.has(week) && (filterWeek == null || week === filterWeek))
        .sort((a, b) => a - b);
      if (sharedWeeks.length === 0) continue;

      const seen = new Set<string>();
      for (const slotA of courseA.schedules) {
        for (const slotB of courseB.schedules) {
          const dayOfWeek = slotDay(slotA);
          if (!dayOfWeek || dayOfWeek !== slotDay(slotB)) continue;
          const startPeriod = Math.max(slotA.startPeriod, slotB.startPeriod);
          const endPeriod = Math.min(slotA.endPeriod, slotB.endPeriod);
          if (startPeriod > endPeriod) continue;

          const key = `${dayOfWeek}:${startPeriod}:${endPeriod}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const conflict: ScheduleConflict = {
            courseA,
            courseB,
            day: dayOfWeek,
            startPeriod,
            endPeriod,
            sharedWeeks,
          };
          conflicts.push(conflict);
        }
      }
    }
  }
  return conflicts;
}

export function getAllWeeks(courses: ScheduleCourse[]): number[] {
  const weeks = new Set<number>();
  for (const course of courses) {
    for (const week of course.weeks) weeks.add(week);
  }
  return [...weeks].sort((a, b) => a - b);
}

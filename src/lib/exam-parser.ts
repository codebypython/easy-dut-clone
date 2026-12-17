import type { ExamItem } from './types';

const DATE_PATTERN = /\b(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[\/-]\d{1,2}[\/-]\d{4})\b/;
const TIME_PATTERN = /\b([01]?\d|2[0-3])[:h]([0-5]\d)(?:\s*(?:-|đến|den|to)\s*([01]?\d|2[0-3])[:h]([0-5]\d))?\b/iu;
const DAY_MS = 86_400_000;

function normalize(value: string): string {
  return value.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function clean(value: string): string {
  return value.replace(/\u00a0/g, ' ')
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

function pad(value: number | string): string {
  return String(value).padStart(2, '0');
}

export function normalizeExamDate(raw: string): string {
  const value = raw.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const local = /^(\d{1,2})([\/-])(\d{1,2})\2(\d{4})$/.exec(value);
  if (!iso && !local) return '';

  const year = Number(iso?.[1] ?? local?.[4]);
  const month = Number(iso?.[2] ?? local?.[3]);
  const day = Number(iso?.[3] ?? local?.[1]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return '';

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) return '';

  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`;
}

interface ExamHeader {
  name?: number;
  code?: number;
  date?: number;
  time?: number;
  start?: number;
  end?: number;
  room?: number;
}

function readHeader(cells: string[]): ExamHeader | null {
  const header: ExamHeader = {};
  cells.forEach((cell, index) => {
    const label = normalize(cell);
    if (/^(ten (lop )?(hoc phan|lhp|hp)|ten mon|mon hoc|hoc phan|course name)/.test(label)) {
      header.name = index;
    } else if (/^(ma (lop )?(hoc phan|lhp|hp)|ma mon|course code)/.test(label)) {
      header.code = index;
    } else if (/^(ngay thi|ngay|date)/.test(label)) {
      header.date = index;
    } else if (/^(gio bat dau|bat dau|start)/.test(label)) {
      header.start = index;
    } else if (/^(gio ket thuc|ket thuc|end)/.test(label)) {
      header.end = index;
    } else if (/^(gio thi|thoi gian|gio|ca thi|time)/.test(label)) {
      header.time = index;
    } else if (/^(phong thi|phong|dia diem|room)/.test(label)) {
      header.room = index;
    }
  });
  return header.name !== undefined && header.date !== undefined ? header : null;
}

function readTime(raw: string): { start: string; end: string } {
  const match = TIME_PATTERN.exec(clean(raw));
  if (!match) return { start: '', end: '' };
  const start = `${pad(match[1]!)}:${match[2]}`;
  const end = match[3] && match[4] ? `${pad(match[3])}:${match[4]}` : '';
  return { start, end };
}

function readRoom(raw: string): string {
  const text = clean(raw).replace(/^[,;:|\s-]+|[,;:|\s-]+$/g, '');
  const labeled = /(?:phòng(?: thi)?|phong(?: thi)?|room|địa điểm|dia diem)\s*[:.-]?\s*([^,;|]+)/iu.exec(text);
  if (labeled?.[1]) return labeled[1].trim();
  const parenthesized = /\(([^)]+)\)/.exec(text);
  if (parenthesized?.[1]) return parenthesized[1].trim();
  const token = /(?:^|\s)([A-Za-z]{1,6}[.-]?\d{1,5}[A-Za-z]?|\d{2,4})(?=\s|$)/.exec(text);
  return token?.[1] ?? '';
}

function looksLikeCode(value: string): boolean {
  return /^(?=.*\d)[A-Za-z\d][A-Za-z\d._\/-]{3,}$/.test(value);
}

interface ParsedExam {
  code: string;
  name: string;
  date: string;
  start: string;
  end: string;
  room: string;
}

function parseExamLine(line: string, header: ExamHeader | null): ParsedExam | null {
  const cells = line.split('\t').map(clean);
  const text = clean(line.replace(/\|/g, ' '));
  const dateMatch = DATE_PATTERN.exec(text);
  if (!dateMatch) return null;
  const date = normalizeExamDate(dateMatch[0]);
  if (!date) return null;

  const before = text.slice(0, dateMatch.index).trim();
  const after = text.slice(dateMatch.index + dateMatch[0].length).trim();
  const dateIndex = cells.findIndex((cell) => DATE_PATTERN.test(cell));
  const cell = (index: number | undefined): string => index === undefined ? '' : cells[index] ?? '';
  let code = cell(header?.code);
  let name = cell(header?.name);
  let room = cell(header?.room);

  if (!name && cells.length > 1 && dateIndex > 0) {
    const fields = cells.slice(0, dateIndex).filter(Boolean);
    if (/^\d{1,3}[.)]?$/.test(fields[0] ?? '')) fields.shift();
    if (fields.length > 1 && looksLikeCode(fields[0] ?? '')) code = fields.shift() ?? '';
    name = fields.find((field) => /\p{L}/u.test(field) && !TIME_PATTERN.test(field)) ?? '';
  }

  if (!name) {
    let prefix = before.replace(/^\d{1,3}[.)]?\s+/, '')
      .replace(/(?:ngày thi|ngay thi|ngày|ngay)\s*:?\s*$/iu, '')
      .replace(/[,;:\-\s]+$/, '')
      .trim();
    const first = prefix.split(/\s+/)[0] ?? '';
    if (looksLikeCode(first) && prefix.length > first.length) {
      code = first;
      prefix = prefix.slice(first.length).trim();
    }
    name = prefix.replace(TIME_PATTERN, '').trim();
  }

  if (!name || !/\p{L}/u.test(name)) return null;
  const timeText = cell(header?.time) || cell(header?.start) || text;
  const parsedTime = readTime(timeText);
  const start = parsedTime.start;
  let end = readTime(cell(header?.end)).start || parsedTime.end;

  if (!end && cells.length > 1) {
    const timeCells = cells.map(readTime).filter((time) => time.start !== '');
    if (timeCells.length >= 2) end = timeCells[1]?.start ?? '';
  }

  if (!room) {
    const remaining = after.replace(TIME_PATTERN, ' ').replace(TIME_PATTERN, ' ');
    room = readRoom(remaining);
    if (!room && cells.length > 1 && dateIndex >= 0) {
      const candidates = cells.slice(dateIndex + 1).filter((value) =>
        value !== '' && !TIME_PATTERN.test(value) && !DATE_PATTERN.test(value),
      );
      room = candidates.find((value) => readRoom(value) !== '') ?? '';
    }
  }

  return { code, name, date, start, end, room };
}

export function parseExamText(rawText: string): ExamItem[] {
  if (!rawText.trim()) throw new Error('Vui lòng nhập dữ liệu lịch thi.');
  const exams: ExamItem[] = [];
  const seen = new Set<string>();
  let header: ExamHeader | null = null;
  const lines = rawText.replace(/^\uFEFF/, '').split(/\r\n?|\n/);

  for (const line of lines) {
    if (!line.trim()) continue;
    const cells = line.split('\t').map(clean);
    const detectedHeader = readHeader(cells);
    if (detectedHeader) {
      header = detectedHeader;
      continue;
    }
    const row = parseExamLine(line, header);
    if (!row) continue;

    const identity = [
      normalize(row.code), normalize(row.name), row.date,
      row.start, row.end, normalize(row.room),
    ].join('|');
    if (seen.has(identity)) continue;
    seen.add(identity);

    const exam = {
      id: `exam-${hash(identity)}`,
      code: row.code,
      courseCode: row.code,
      name: row.name,
      courseName: row.name,
      subject: row.name,
      date: row.date,
      start: row.start,
      end: row.end,
      startTime: row.start,
      endTime: row.end,
      room: row.room,
      note: '',
      notes: '',
    };
    exams.push(exam);
  }

  if (exams.length === 0) {
    throw new Error('Không tìm thấy lịch thi hợp lệ. Vui lòng kiểm tra tên học phần và ngày thi theo định dạng DD/MM/YYYY, DD-MM-YYYY hoặc YYYY-MM-DD.');
  }
  return sortExams(exams);
}

export function getExamCountdown(
  dateStr: string,
  now: Date = new Date(),
): { days: number; label: string; tone: 'upcoming' | 'soon' | 'today' | 'past' } {
  const date = normalizeExamDate(dateStr);
  if (!date) throw new Error('Ngày thi không hợp lệ.');
  if (!Number.isFinite(now.getTime())) throw new Error('Ngày hiện tại không hợp lệ.');

  const today = new Date(0);
  today.setUTCFullYear(now.getFullYear(), now.getMonth(), now.getDate());
  const examTime = Date.parse(`${date}T00:00:00.000Z`);
  const days = Math.round((examTime - today.getTime()) / DAY_MS);

  if (days < 0) return { days, label: `Đã qua ${Math.abs(days)} ngày`, tone: 'past' };
  if (days === 0) return { days: 0, label: 'Hôm nay', tone: 'today' };
  return {
    days,
    label: `Còn ${days} ngày`,
    tone: days <= 3 ? 'soon' : 'upcoming',
  };
}

function examStart(exam: ExamItem): string {
  if ('start' in exam && typeof exam.start === 'string') return exam.start;
  if ('startTime' in exam && typeof exam.startTime === 'string') return exam.startTime;
  return '';
}

export function sortExams(exams: ExamItem[]): ExamItem[] {
  return [...exams].sort((a, b) => {
    const dateOrder = a.date.localeCompare(b.date);
    if (dateOrder !== 0) return dateOrder;
    return examStart(a).localeCompare(examStart(b));
  });
}

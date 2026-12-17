import { describe, expect, it } from 'vitest';
import {
  getExamCountdown,
  normalizeExamDate,
  parseExamText,
  sortExams,
} from '@/lib/exam-parser';
import { buildExamsIcs } from '@/lib/ics-export';

// The TSV column order, parser result fields and countdown signature below
// are inferred contracts pending verification against the local source.

const EXAM_TSV = [
  'Mã học phần\tTên học phần\tNgày thi\tGiờ thi\tPhòng thi',
  'IT101\tLập trình cơ bản\t20/06/2025\t13:00\tA101',
  'MA102\tGiải tích\t15/06/2025\t07:00\tB202',
  'PH103\tVật lý đại cương\t18/06/2025\t09:30\tC303',
].join('\n');

const TODAY = new Date(2025, 5, 15, 12, 0, 0);

describe('normalizeExamDate', () => {
  it.each([
    ['15/06/2025', '2025-06-15'],
    ['15-06-2025', '2025-06-15'],
    ['2025-06-15', '2025-06-15'],
    ['01/01/2025', '2025-01-01'],
    ['31-12-2025', '2025-12-31'],
    ['29/02/2024', '2024-02-29'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizeExamDate(input)).toBe(expected);
  });

  it.each([
    '',
    'not-a-date',
    '31/02/2025',
    '29/02/2025',
    '31-04-2025',
    '2025-13-01',
    '2025-00-10',
    '00/06/2025',
  ])('rejects invalid date %j', (input) => {
    expect(normalizeExamDate(input)).toBeFalsy();
  });
});

describe('parseExamText', () => {
  it('parses every exam in a multi-line TSV schedule', () => {
    const exams = parseExamText(EXAM_TSV);

    expect(exams).toHaveLength(3);
    expect(exams).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Lập trình cơ bản',
          date: '2025-06-20',
          start: '13:00',
          room: 'A101',
        }),
        expect.objectContaining({
          name: 'Giải tích',
          date: '2025-06-15',
          start: '07:00',
          room: 'B202',
        }),
        expect.objectContaining({
          name: 'Vật lý đại cương',
          date: '2025-06-18',
          start: '09:30',
          room: 'C303',
        }),
      ]),
    );
  });

  it('handles Windows line endings and surrounding blank lines', () => {
    const windowsText = `\r\n${EXAM_TSV.replace(/\n/g, '\r\n')}\r\n`;
    const exams = parseExamText(windowsText);

    expect(exams).toHaveLength(3);
    expect(exams.map((exam) => exam.date).sort()).toEqual([
      '2025-06-15',
      '2025-06-18',
      '2025-06-20',
    ]);
  });
});

describe('getExamCountdown', () => {
  it('reports an exam scheduled for today', () => {
    const countdown = getExamCountdown('2025-06-15', TODAY);

    expect(countdown.label).toBe('Hôm nay');
  });

  it('reports an exam two days away as soon', () => {
    const countdown = getExamCountdown('2025-06-17', TODAY);

    expect(countdown).toMatchObject({
      label: 'Còn 2 ngày',
      tone: 'soon',
    });
  });

  it('reports an exam ten days away as upcoming', () => {
    const countdown = getExamCountdown('2025-06-25', TODAY);

    expect(countdown).toMatchObject({
      label: 'Còn 10 ngày',
      tone: 'upcoming',
    });
  });

  it('reports an exam three days ago as past', () => {
    const countdown = getExamCountdown('2025-06-12', TODAY);

    expect(countdown).toMatchObject({
      label: 'Đã qua 3 ngày',
      tone: 'past',
    });
  });
});

describe('sortExams', () => {
  it('sorts exams chronologically regardless of input order', () => {
    const exams = parseExamText(EXAM_TSV);
    const descending = [...exams].sort((a, b) => b.date.localeCompare(a.date));
    const sorted = sortExams(descending);

    expect(sorted).toHaveLength(3);
    expect(sorted.map((exam) => exam.date)).toEqual([
      '2025-06-15',
      '2025-06-18',
      '2025-06-20',
    ]);
  });

  it('returns an empty array for an empty exam schedule', () => {
    expect(sortExams([])).toEqual([]);
  });
});

describe('buildExamsIcs', () => {
  it('generates a DUT exam calendar with one event per exam', () => {
    const exams = parseExamText(EXAM_TSV);
    const ics = buildExamsIcs(exams);
    const lines = ics.trim().split(/\r?\n/);

    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines).toContain('X-WR-CALNAME:Lịch thi DUT');
    expect(lines[lines.length - 1]).toBe('END:VCALENDAR');
    expect(lines.filter((line) => line === 'BEGIN:VEVENT')).toHaveLength(exams.length);
    expect(lines.filter((line) => line === 'END:VEVENT')).toHaveLength(exams.length);
  });

  it('prefixes event summaries with Thi: and includes event timing', () => {
    const exams = parseExamText(EXAM_TSV);
    const ics = buildExamsIcs(exams);
    const events = ics.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? [];

    expect(events).toHaveLength(3);

    for (const event of events) {
      expect(event).toMatch(/^SUMMARY:Thi: .+/m);
      expect(event).toMatch(/^UID:.+/m);
      expect(event).toMatch(/^DTSTART(?:;[^:\r\n]+)?:\d{8}T\d{6}Z?\r?$/m);
      expect(event).toMatch(/^DTEND(?:;[^:\r\n]+)?:\d{8}T\d{6}Z?\r?$/m);
    }
  });
});

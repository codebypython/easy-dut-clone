import { describe, expect, it } from 'vitest';
import {
  detectScheduleConflicts,
  expandWeeks,
  parseScheduleText,
} from '@/lib/schedule-parser';
import { SAMPLE_SCHEDULE_TSV } from '@/lib/sample-data';
import { buildScheduleIcs } from '@/lib/ics-export';

// The local src/lib implementations were not available for inspection.
// These tests assume the inferred contracts and have not been run.

describe('expandWeeks', () => {
  it('expands comma-separated weeks and inclusive ranges', () => {
    expect(expandWeeks('1-3, 5, 7-8')).toEqual([1, 2, 3, 5, 7, 8]);
  });

  it('expands a single week', () => {
    expect(expandWeeks('5')).toEqual([5]);
  });

  it('includes both endpoints of a range', () => {
    expect(expandWeeks('10-13')).toEqual([10, 11, 12, 13]);
  });
});

describe('parseScheduleText', () => {
  it('parses all courses in the sample schedule', () => {
    const courses = parseScheduleText(SAMPLE_SCHEDULE_TSV);
    const rows = SAMPLE_SCHEDULE_TSV.trim().split(/\r?\n/).filter(Boolean);
    const hasHeader = /tên học phần|mã học phần|tên môn học/i.test(rows[0] ?? '');
    const dataRows = hasHeader ? rows.slice(1) : rows;

    expect(courses).toHaveLength(dataRows.length);
    expect(courses.length).toBeGreaterThan(0);
  });

  it('preserves course names and parses positive numeric credits', () => {
    const courses = parseScheduleText(SAMPLE_SCHEDULE_TSV);

    expect(courses.length).toBeGreaterThan(0);

    for (const course of courses) {
      expect(course.name.trim().length).toBeGreaterThan(0);
      expect(SAMPLE_SCHEDULE_TSV).toContain(course.name);
      expect(Number.isFinite(course.credits)).toBe(true);
      expect(course.credits).toBeGreaterThan(0);
    }
  });

  it('parses meeting slots and their teaching weeks', () => {
    const courses = parseScheduleText(SAMPLE_SCHEDULE_TSV);

    expect(courses.length).toBeGreaterThan(0);

    for (const course of courses) {
      expect(course.schedules.length).toBeGreaterThan(0);
      expect(course.weeks.length).toBeGreaterThan(0);
      expect(course.weeks.every((week) => Number.isInteger(week) && week > 0)).toBe(true);
      expect(course.weeks).toEqual([...new Set(course.weeks)].sort((a, b) => a - b));

      for (const slot of course.schedules) {
        expect(slot.startPeriod).toBeGreaterThan(0);
        expect(slot.endPeriod).toBeGreaterThanOrEqual(slot.startPeriod);
      }
    }
  });

  it.each(['', '   ', '\n\t\r\n'])('rejects empty input: %j', (input) => {
    expect(() => parseScheduleText(input)).toThrow();
  });
});

describe('detectScheduleConflicts', () => {
  it('detects the deliberate conflict in the sample schedule', () => {
    const courses = parseScheduleText(SAMPLE_SCHEDULE_TSV);
    const conflicts = detectScheduleConflicts(courses);

    expect(conflicts.length).toBeGreaterThan(0);
  });

  it('returns no conflicts for an empty schedule', () => {
    expect(detectScheduleConflicts([])).toEqual([]);
  });

  it('returns no conflicts when only one course is present', () => {
    const courses = parseScheduleText(SAMPLE_SCHEDULE_TSV);

    expect(courses.length).toBeGreaterThan(0);
    expect(detectScheduleConflicts(courses.slice(0, 1))).toEqual([]);
  });

  it('returns no conflicts outside the teaching weeks', () => {
    const courses = parseScheduleText(SAMPLE_SCHEDULE_TSV);
    const weeks = courses.flatMap((course) => course.weeks);

    expect(weeks.length).toBeGreaterThan(0);

    const inactiveWeek = Math.max(...weeks) + 1;

    expect(detectScheduleConflicts(courses, inactiveWeek)).toEqual([]);
  });

  it('returns no conflicts for a teaching week with only one active course, when available', (context) => {
    const courses = parseScheduleText(SAMPLE_SCHEDULE_TSV);
    const weeks = new Set(courses.flatMap((course) => course.weeks));

    const nonOverlappingWeek = [...weeks].find((week) => {
      const activeCourses = courses.filter((course) => course.weeks.includes(week));

      return activeCourses.length === 1;
    });

    if (nonOverlappingWeek === undefined) {
      context.skip();
      return;
    }

    expect(detectScheduleConflicts(courses, nonOverlappingWeek)).toEqual([]);
  });
});

describe('buildScheduleIcs', () => {
  it('generates a VCALENDAR containing schedule events', () => {
    const courses = parseScheduleText(SAMPLE_SCHEDULE_TSV);
    const ics = buildScheduleIcs(courses, '2025-09-01');
    const lines = ics.trim().split(/\r?\n/);

    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines[lines.length - 1]).toBe('END:VCALENDAR');
    expect(lines).toContain('BEGIN:VEVENT');
    expect(lines).toContain('END:VEVENT');

    const starts = lines.filter((line) => line === 'BEGIN:VEVENT');
    const ends = lines.filter((line) => line === 'END:VEVENT');

    expect(starts.length).toBeGreaterThan(0);
    expect(ends).toHaveLength(starts.length);
  });

  it('includes an identifier, summary and date range for each event', () => {
    const courses = parseScheduleText(SAMPLE_SCHEDULE_TSV);
    const ics = buildScheduleIcs(courses, '2025-09-01');
    const events = ics.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? [];

    expect(events.length).toBeGreaterThan(0);

    for (const event of events) {
      expect(event).toMatch(/^UID:.+/m);
      expect(event).toMatch(/^SUMMARY:.+/m);
      expect(event).toMatch(/^DTSTART(?:;[^:\r\n]+)?:\d{8}T\d{6}Z?\r?$/m);
      expect(event).toMatch(/^DTEND(?:;[^:\r\n]+)?:\d{8}T\d{6}Z?\r?$/m);
    }
  });
});

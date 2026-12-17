import { describe, expect, it } from 'vitest';
import {
  adviseRetakeImprovements,
  calculateGpaSummary,
  getDegreeRank,
  letterToScore4,
  mergeTranscriptSubjects,
  score10ToLetter,
} from '@/lib/gpa-calculator';
import { SAMPLE_GPA_SUBJECTS } from '@/lib/sample-data';
import { parseAndValidateBackup } from '@/lib/storage';

// The local GPA options, subject fields, result shapes and backup schema
// must be verified against src/lib before these tests can be considered final.

const DUT_GRADES = [
  { score10: 9.5, letter: 'A+', score4: 4.0 },
  { score10: 8.5, letter: 'A', score4: 4.0 },
  { score10: 8.0, letter: 'B+', score4: 3.5 },
  { score10: 7.0, letter: 'B', score4: 3.0 },
  { score10: 6.5, letter: 'C+', score4: 2.5 },
  { score10: 5.5, letter: 'C', score4: 2.0 },
  { score10: 5.0, letter: 'D+', score4: 1.5 },
  { score10: 4.0, letter: 'D', score4: 1.0 },
  { score10: 3.9, letter: 'F', score4: 0.0 },
] as const;

const NORMAL_RANK_OPTIONS = {
  hasDisciplineWarning: false,
  retakeRatioExceeded: false,
};

const VALID_BACKUP = {
  app: 'easy-dut',
  version: 1,
  exportedAt: '2025-06-15T12:00:00.000Z',
  data: {
    schedule: { rawText: '', courses: [], updatedAt: '2025-06-15T12:00:00.000Z' },
    gpa: {
      subjects: SAMPLE_GPA_SUBJECTS,
      programTotalCredits: 130,
      hasDisciplineWarning: false,
      targetGpa: 3.2,
      updatedAt: '2025-06-15T12:00:00.000Z',
    },
    exams: { exams: [] },
  },
};

describe('score10ToLetter', () => {
  it.each(DUT_GRADES)('converts $score10 to $letter', ({ score10, letter }) => {
    expect(score10ToLetter(score10)).toBe(letter);
  });

  it.each([
    [10, 'A+'],
    [9.4, 'A'],
    [8.4, 'B+'],
    [7.9, 'B'],
    [6.9, 'C+'],
    [6.4, 'C'],
    [5.4, 'D+'],
    [4.9, 'D'],
    [0, 'F'],
  ] as const)('converts %s to %s below or at grade boundaries', (score, letter) => {
    expect(score10ToLetter(score)).toBe(letter);
  });
});

describe('letterToScore4', () => {
  it.each(DUT_GRADES)('converts $letter to $score4', ({ letter, score4 }) => {
    expect(letterToScore4(letter)).toBe(score4);
  });

  it.each(DUT_GRADES)(
    'converts $score10 through $letter to $score4',
    ({ score10, score4 }) => {
      expect(letterToScore4(score10ToLetter(score10))).toBe(score4);
    },
  );
});

describe('getDegreeRank', () => {
  it.each([
    [4.0, 'Xuất sắc'],
    [3.6, 'Xuất sắc'],
    [3.59, 'Giỏi'],
    [3.2, 'Giỏi'],
    [3.19, 'Khá'],
    [2.5, 'Khá'],
    [2.49, 'Trung bình'],
    [2.0, 'Trung bình'],
  ] as const)('classifies GPA %s as %s', (gpa, expected) => {
    expect(getDegreeRank(gpa, false, false)).toBe(expected);
  });

  it.each([
    { hasDisciplineWarning: true, retakeRatioExceeded: false },
    { hasDisciplineWarning: false, retakeRatioExceeded: true },
    { hasDisciplineWarning: true, retakeRatioExceeded: true },
  ])('downgrades excellent and very good ranks once with %o', (options) => {
    expect(getDegreeRank(3.8, options.hasDisciplineWarning, options.retakeRatioExceeded)).toBe('Giỏi');
    expect(getDegreeRank(3.4, options.hasDisciplineWarning, options.retakeRatioExceeded)).toBe('Khá');
  });

  it('does not downgrade a Khá degree for a discipline warning', () => {
    expect(getDegreeRank(2.8, true, false)).toBe('Khá');
  });
});

function makeGpaData(subjects: typeof SAMPLE_GPA_SUBJECTS, programTotalCredits = 130) {
  return {
    subjects,
    programTotalCredits,
    hasDisciplineWarning: false,
    targetGpa: 3.2,
    updatedAt: '2025-06-15T12:00:00.000Z',
  };
}

describe('calculateGpaSummary', () => {
  it('excludes physical education courses marked included=false', () => {
    const excludedPe = SAMPLE_GPA_SUBJECTS.filter(
      (subject) => !subject.included && /thể chất|thể dục|GDTC/i.test(subject.name),
    );

    expect(excludedPe.length).toBeGreaterThan(0);

    const included = SAMPLE_GPA_SUBJECTS.filter((subject) => subject.included);
    const fullSummary = calculateGpaSummary(makeGpaData(SAMPLE_GPA_SUBJECTS));
    const includedSummary = calculateGpaSummary(makeGpaData(included));

    expect(fullSummary.gpa4).toBeCloseTo(includedSummary.gpa4, 6);
    expect(fullSummary.completedCredits).toBe(includedSummary.completedCredits);
  });

  it('computes the credit-weighted GPA and completed credits', () => {
    const included = SAMPLE_GPA_SUBJECTS.filter((subject) => subject.included && !subject.isProjected && subject.letter !== null);
    const totalCredits = included.reduce((sum, subject) => sum + subject.credits, 0);
    const weightedPoints = included.reduce(
      (sum, subject) => sum + subject.credits * letterToScore4(subject.letter!),
      0,
    );
    const completedCredits = included.reduce(
      (sum, subject) => sum + (subject.letter === 'F' ? 0 : subject.credits),
      0,
    );

    expect(totalCredits).toBeGreaterThan(0);

    const summary = calculateGpaSummary(makeGpaData(SAMPLE_GPA_SUBJECTS));

    expect(summary.gpa4).toBeCloseTo(weightedPoints / totalCredits, 2);
    expect(summary.completedCredits).toBe(completedCredits);
  });

  it('calculates the five-percent retake credit quota', () => {
    const summary = calculateGpaSummary(makeGpaData(SAMPLE_GPA_SUBJECTS, 130));

    expect(summary.retakeQuotaCredits).toBeCloseTo(130 * 0.05, 6);
  });
});

describe('adviseRetakeImprovements', () => {
  it('does not recommend more credits than the requested maximum', () => {
    const maxCredits = 3;
    const suggestions = adviseRetakeImprovements(SAMPLE_GPA_SUBJECTS, 130, maxCredits, '', 'A');
    const recommendedCredits = suggestions
      .filter((s) => s.recommended)
      .reduce((sum, s) => sum + s.subject.credits, 0);

    expect(recommendedCredits).toBeLessThanOrEqual(maxCredits);
  });

  it('respects the five-percent quota even when maxCredits is larger', () => {
    const summary = calculateGpaSummary(makeGpaData(SAMPLE_GPA_SUBJECTS, 130));
    const suggestions = adviseRetakeImprovements(SAMPLE_GPA_SUBJECTS, 130, 100, '', 'A');
    const recommendedCredits = suggestions
      .filter((s) => s.recommended)
      .reduce((sum, s) => sum + s.subject.credits, 0);

    expect(recommendedCredits).toBeLessThanOrEqual(summary.retakeQuotaCredits);
  });

  it('excludes recommendations matching excludeKeyword', () => {
    const baseline = adviseRetakeImprovements(SAMPLE_GPA_SUBJECTS, 130, 100, '', 'A');
    const candidate = baseline[0];

    if (!candidate) {
      throw new Error('The sample GPA data must contain an eligible retake candidate.');
    }

    const excludeKeyword = candidate.subject.name;
    const filtered = adviseRetakeImprovements(SAMPLE_GPA_SUBJECTS, 130, 100, excludeKeyword, 'A');

    expect(filtered.some((s) => s.subject.name.includes(excludeKeyword))).toBe(false);
  });
});

describe('mergeTranscriptSubjects', () => {
  it('deduplicates overlapping transcript entries in merge mode', () => {
    expect(SAMPLE_GPA_SUBJECTS.length).toBeGreaterThanOrEqual(3);

    const existing = SAMPLE_GPA_SUBJECTS.slice(0, 2);
    const incoming = SAMPLE_GPA_SUBJECTS.slice(1, 3).map((subject) => ({ ...subject }));
    const merged = mergeTranscriptSubjects(existing, incoming, 'merge');

    expect(merged).toHaveLength(3);
    expect(merged.map((subject) => subject.name).sort()).toEqual(
      SAMPLE_GPA_SUBJECTS.slice(0, 3).map((subject) => subject.name).sort(),
    );
  });

  it('does not duplicate subjects when importing the same transcript twice', () => {
    const existing = SAMPLE_GPA_SUBJECTS.map((subject) => ({ ...subject }));
    const incoming = SAMPLE_GPA_SUBJECTS.map((subject) => ({ ...subject }));
    const merged = mergeTranscriptSubjects(existing, incoming, 'merge');

    expect(merged).toHaveLength(SAMPLE_GPA_SUBJECTS.length);
    expect(merged.map((subject) => subject.name).sort()).toEqual(
      SAMPLE_GPA_SUBJECTS.map((subject) => subject.name).sort(),
    );
  });
});

describe('parseAndValidateBackup', () => {
  it('accepts a valid version 1 JSON backup', () => {
    const result = parseAndValidateBackup(JSON.stringify(VALID_BACKUP));

    expect(result).toBeDefined();
    expect(result).not.toBeNull();
  });

  it('rejects a backup belonging to another application', () => {
    const invalidBackup = { ...VALID_BACKUP, app: 'another-application' };

    expect(() => parseAndValidateBackup(JSON.stringify(invalidBackup))).toThrow();
  });

  it.each([0, 2, 999])('rejects unsupported backup version %i', (version) => {
    const invalidBackup = { ...VALID_BACKUP, version };

    expect(() => parseAndValidateBackup(JSON.stringify(invalidBackup))).toThrow();
  });

  it('rejects malformed JSON', () => {
    expect(() => parseAndValidateBackup('{invalid json')).toThrow();
  });
});

import type {
  DegreeScenario,
  GpaData,
  GpaSubject,
  GpaSummary,
  ImprovementSuggestion,
  LetterGrade,
} from './types';

const LETTERS: readonly LetterGrade[] = [
  'A+', 'A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'F',
];

const SCORE_4: Record<LetterGrade, number> = {
  'A+': 4,
  A: 4,
  'B+': 3.5,
  B: 3,
  'C+': 2.5,
  C: 2,
  'D+': 1.5,
  D: 1,
  F: 0,
};

const MIN_SCORE_10: Record<LetterGrade, number> = {
  'A+': 9.5,
  A: 8.5,
  'B+': 8,
  B: 7,
  'C+': 6.5,
  C: 5.5,
  'D+': 5,
  D: 4,
  F: 0,
};

const EPSILON = 1e-9;

function normalize(value: string): string {
  return value.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizedKey(value: string): string {
  return normalize(value).replace(/[^a-z0-9]+/g, '');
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

function validCredits(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function validScore10(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10;
}

function isLetter(value: string): value is LetterGrade {
  return Object.prototype.hasOwnProperty.call(SCORE_4, value);
}

function formatNumber(value: number, decimals = 2): string {
  return Number(value.toFixed(decimals)).toString().replace('.', ',');
}

function formatGpa(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

export function score10ToLetter(score10: number): LetterGrade {
  if (!validScore10(score10)) throw new RangeError('Điểm hệ 10 phải nằm trong khoảng từ 0 đến 10.');
  if (score10 >= 9.5) return 'A+';
  if (score10 >= 8.5) return 'A';
  if (score10 >= 8) return 'B+';
  if (score10 >= 7) return 'B';
  if (score10 >= 6.5) return 'C+';
  if (score10 >= 5.5) return 'C';
  if (score10 >= 5) return 'D+';
  if (score10 >= 4) return 'D';
  return 'F';
}

export function letterToScore4(letter: LetterGrade): number {
  return SCORE_4[letter];
}

export function letterToMinScore10(letter: LetterGrade): number {
  return MIN_SCORE_10[letter];
}

export function getDegreeRank(
  gpa4: number,
  hasDisciplineWarning = false,
  retakeRatioExceeded = false,
): string {
  const downgrade = hasDisciplineWarning || retakeRatioExceeded;
  if (gpa4 >= 3.6) return downgrade ? 'Giỏi' : 'Xuất sắc';
  if (gpa4 >= 3.2) return downgrade ? 'Khá' : 'Giỏi';
  if (gpa4 >= 2.5) return 'Khá';
  if (gpa4 >= 2) return 'Trung bình';
  return 'Chưa đạt';
}

function effectiveLetter(subject: GpaSubject): LetterGrade | null {
  if (subject.letter !== null && isLetter(subject.letter)) return subject.letter;
  if (subject.isProjected && validScore10(subject.score10)) {
    return score10ToLetter(subject.score10);
  }
  return null;
}

function disciplineWarning(data: GpaData): boolean {
  return 'hasDisciplineWarning' in data && data.hasDisciplineWarning === true;
}

export function calculateGpaSummary(data: GpaData): GpaSummary {
  let completedCredits = 0;
  let failedCredits = 0;
  let gpaCredits = 0;
  let projectedCredits = 0;
  let retakeUsedCredits = 0;
  let weighted4 = 0;
  let weighted10 = 0;
  let projectedWeighted4 = 0;
  let projectedWeighted10 = 0;

  for (const subject of data.subjects) {
    const credits = validCredits(subject.credits);
    if (subject.isRetake) retakeUsedCredits += credits;
    if (!subject.included || credits === 0) continue;
    const letter = effectiveLetter(subject);
    if (letter === null) continue;

    const score4 = letterToScore4(letter);
    const score10 = validScore10(subject.score10)
      ? subject.score10
      : letterToMinScore10(letter);
    projectedCredits += credits;
    projectedWeighted4 += score4 * credits;
    projectedWeighted10 += score10 * credits;

    if (subject.isProjected) continue;
    gpaCredits += credits;
    weighted4 += score4 * credits;
    weighted10 += score10 * credits;
    if (letter === 'F') {
      failedCredits += credits;
    } else {
      completedCredits += credits;
    }
  }

  const gpa4 = gpaCredits > 0 ? weighted4 / gpaCredits : 0;
  const gpa10 = gpaCredits > 0 ? weighted10 / gpaCredits : 0;
  const projectedGpa4 = projectedCredits > 0 ? projectedWeighted4 / projectedCredits : 0;
  const projectedGpa10 = projectedCredits > 0 ? projectedWeighted10 / projectedCredits : 0;
  const programTotalCredits = validCredits(data.programTotalCredits);
  const retakeQuotaCredits = programTotalCredits * 0.05;
  const retakeRatioExceeded = retakeUsedCredits > retakeQuotaCredits + EPSILON;
  const hasDisciplineWarning = disciplineWarning(data);
  const degreeRank = getDegreeRank(gpa4, hasDisciplineWarning, retakeRatioExceeded);
  const projectedDegreeRank = getDegreeRank(projectedGpa4, hasDisciplineWarning, retakeRatioExceeded);

  const summary: GpaSummary = {
    completedCredits,
    failedCredits,
    progressPercent: programTotalCredits > 0 ? Math.min(100, (completedCredits / programTotalCredits) * 100) : 0,
    gpa4,
    gpa10,
    projectedCredits,
    projectedGpa4,
    projectedDelta: projectedGpa4 - gpa4,
    retakeQuotaCredits,
    retakeUsedCredits,
    rank: degreeRank,
  };
  return summary;
}

interface TargetAnalysis {
  feasible: boolean;
  remainingCredits: number;
  requiredGpa: number;
  maximumGpa: number;
  aCredits: number;
  bPlusCredits: number;
  bCredits: number;
  message: string;
}

function countedCredits(summary: GpaSummary): number {
  if ('gpaCredits' in summary && typeof summary.gpaCredits === 'number') {
    return validCredits(summary.gpaCredits);
  }
  if ('countedCredits' in summary && typeof summary.countedCredits === 'number') {
    return validCredits(summary.countedCredits);
  }
  return validCredits(summary.completedCredits);
}

function analyzeTarget(
  summary: GpaSummary,
  programTotalCredits: number,
  targetGpa: number,
): TargetAnalysis {
  const completed = validCredits(summary.completedCredits);
  const remainingCredits = Math.max(0, programTotalCredits - completed);
  const currentCredits = countedCredits(summary);
  const currentPoints = currentCredits * summary.gpa4;
  const finalCredits = currentCredits + remainingCredits;
  const maximumGpa = finalCredits > 0
    ? (currentPoints + 4 * remainingCredits) / finalCredits
    : 0;
  const base = {
    remainingCredits,
    maximumGpa,
    aCredits: 0,
    bPlusCredits: 0,
    bCredits: 0,
  };

  if (!Number.isFinite(programTotalCredits) || programTotalCredits < 0 ||
      !Number.isFinite(targetGpa) || targetGpa < 0 || targetGpa > 4) {
    return {
      ...base,
      feasible: false,
      requiredGpa: 0,
      message: 'Tổng số tín chỉ hoặc GPA mục tiêu không hợp lệ.',
    };
  }

  if (remainingCredits === 0) {
    const feasible = summary.gpa4 + EPSILON >= targetGpa;
    return {
      ...base,
      feasible,
      requiredGpa: 0,
      message: feasible
        ? `Bạn đã đạt GPA mục tiêu ${formatGpa(targetGpa)} và không còn tín chỉ cần tích lũy.`
        : `Không còn tín chỉ cần tích lũy. GPA hiện tại là ${formatGpa(summary.gpa4)}; bạn cần cải thiện điểm để đạt ${formatGpa(targetGpa)}.`,
    };
  }

  const neededPoints = targetGpa * finalCredits - currentPoints;
  const requiredGpa = Math.max(0, neededPoints / remainingCredits);
  if (requiredGpa > 4 + EPSILON) {
    return {
      ...base,
      feasible: false,
      requiredGpa,
      message: `Cần GPA trung bình ${formatGpa(requiredGpa)} cho ${formatNumber(remainingCredits)} tín chỉ còn lại, vượt quá 4,00. Nếu tất cả đều đạt A, GPA tối đa là ${formatGpa(maximumGpa)}. Hãy cân nhắc học cải thiện.`,
    };
  }

  // Start with B and upgrade credits in half-point increments.
  // Prefer adjacent grades to avoid unnecessary A/B combinations.
  const unit = Number.isInteger(remainingCredits) ? 1 : 0.01;
  const roundUp = (value: number): number => Math.ceil((value - EPSILON) / unit) * unit;
  let aCredits = 0;
  let bPlusCredits = 0;
  let bCredits = 0;

  if (requiredGpa <= 3 + EPSILON) {
    bCredits = remainingCredits;
  } else if (requiredGpa <= 3.5 + EPSILON) {
    bPlusCredits = Math.min(remainingCredits, Math.max(0, roundUp((neededPoints - 3 * remainingCredits) / 0.5)));
    bCredits = Math.max(0, remainingCredits - bPlusCredits);
  } else {
    aCredits = Math.min(remainingCredits, Math.max(0, roundUp((neededPoints - 3.5 * remainingCredits) / 0.5)));
    bPlusCredits = Math.max(0, remainingCredits - aCredits);
  }

  const mix = [
    aCredits > EPSILON ? `${formatNumber(aCredits)} TC A` : '',
    bPlusCredits > EPSILON ? `${formatNumber(bPlusCredits)} TC B+` : '',
    bCredits > EPSILON ? `${formatNumber(bCredits)} TC B` : '',
  ].filter(Boolean).join(', ');
  const requiredDisplay = Math.ceil((Math.min(4, requiredGpa) - EPSILON) * 100) / 100;
  const message = requiredGpa <= EPSILON
    ? `Bạn đã tích lũy đủ điểm cho mục tiêu ${formatGpa(targetGpa)}. Cần hoàn thành ${formatNumber(remainingCredits)} tín chỉ còn lại. Gợi ý: ${mix}.`
    : `Cần GPA trung bình tối thiểu ${formatGpa(requiredDisplay)} cho ${formatNumber(remainingCredits)} tín chỉ còn lại. Gợi ý: ${mix}.`;

  return {
    ...base,
    feasible: true,
    requiredGpa: Math.min(4, requiredGpa),
    aCredits,
    bPlusCredits,
    bCredits,
    message,
  };
}

export function calculateRequiredTargetBreakdown(
  summary: GpaSummary,
  programTotalCredits: number,
  targetGpa: number,
): { feasible: boolean; message: string } {
  const { feasible, message } = analyzeTarget(summary, programTotalCredits, targetGpa);
  return { feasible, message };
}

export function adviseRetakeImprovements(
  subjects: GpaSubject[],
  programTotalCredits: number,
  maxCredits: number,
  excludeKeyword: string,
  targetLetter: 'A' | 'B+' | 'B',
): ImprovementSuggestion[] {
  const keyword = normalize(excludeKeyword);
  const targetGrade4 = letterToScore4(targetLetter);
  const quota = validCredits(programTotalCredits) * 0.05;
  const limit = Math.min(maxCredits === Infinity ? quota : validCredits(maxCredits), quota);
  let usedCredits = 0;
  const candidates = subjects.flatMap((subject) => {
    if (!subject.included || subject.isProjected || subject.letter === null) return [];
    if (keyword && normalize(subject.name).includes(keyword)) return [];
    const credits = validCredits(subject.credits);
    if (credits === 0) return [];
    const currentGrade4 = letterToScore4(subject.letter);
    const gainPerCredit = targetGrade4 - currentGrade4;
    if (gainPerCredit <= 0) return [];
    const totalGain = gainPerCredit * credits;
    return [{
      id: subject.id,
      subjectId: subject.id,
      subject,
      code: subject.code,
      name: subject.name,
      subjectName: subject.name,
      credits,
      currentLetter: subject.letter,
      fromLetter: subject.letter,
      targetLetter,
      toLetter: targetLetter,
      currentGrade4,
      currentScore4: currentGrade4,
      targetGrade4,
      targetScore4: targetGrade4,
      gainPerCredit,
      totalGain,
      gain: totalGain,
      gainPoints: totalGain,
      gpaGain: programTotalCredits > 0 ? totalGain / programTotalCredits : 0,
      recommended: false,
    }];
  });

  candidates.sort((a, b) =>
    b.gainPerCredit - a.gainPerCredit ||
    b.totalGain - a.totalGain ||
    a.name.localeCompare(b.name, 'vi') ||
    a.subjectId.localeCompare(b.subjectId),
  );

  return candidates.map((candidate) => {
    const recommended = usedCredits + candidate.credits <= limit + EPSILON;
    if (recommended) usedCredits += candidate.credits;
    return { ...candidate, recommended };
  });
}

export function buildDegreeScenarios(
  summary: GpaSummary,
  programTotalCredits: number,
  hasDisciplineWarning: boolean,
): DegreeScenario[] {
  const targets = [
    { rank: 'Xuất sắc', targetGpa: 3.6 },
    { rank: 'Giỏi', targetGpa: 3.2 },
    { rank: 'Khá', targetGpa: 2.5 },
  ] as const;
  const retakeRatioExceeded = summary.retakeUsedCredits > validCredits(programTotalCredits) * 0.05 + EPSILON;
  const downgrade = hasDisciplineWarning || retakeRatioExceeded;

  return targets.map(({ rank, targetGpa }) => {
    const blocked = downgrade && rank === 'Xuất sắc';
    const effectiveTarget = downgrade && rank === 'Giỏi' ? 3.6 : targetGpa;
    const result = analyzeTarget(summary, programTotalCredits, effectiveTarget);
    const feasible = !blocked && result.feasible;
    const message = blocked
      ? 'Không thể xếp loại Xuất sắc do cảnh báo kỷ luật hoặc vượt hạn mức học cải thiện 5%.'
      : downgrade && rank === 'Giỏi'
        ? `Cần đạt GPA từ 3,60 trước khi bị hạ một bậc xếp loại. ${result.message}`
        : result.message;
    const remaining = result.remainingCredits;
    const bestCaseGpa =
      summary.completedCredits + remaining > 0
        ? (summary.gpa4 * summary.completedCredits + 4.0 * remaining) /
          (summary.completedCredits + remaining)
        : summary.gpa4;
    const safeFloorGpa =
      summary.completedCredits + remaining > 0
        ? (summary.gpa4 * summary.completedCredits + 2.5 * remaining) /
          (summary.completedCredits + remaining)
        : summary.gpa4;
    return {
      label: rank,
      targetGpa,
      bestCaseGpa,
      bestCaseLabel: getDegreeRank(bestCaseGpa, hasDisciplineWarning, retakeRatioExceeded),
      safeFloorGpa,
      safeFloorLabel: getDegreeRank(safeFloorGpa, hasDisciplineWarning, retakeRatioExceeded),
      feasible,
      breakdown: message,
    };
  });
}

export function computeSemesterTrends(
  subjects: GpaSubject[],
): Array<{ semester: string; gpa4: number; credits: number }> {
  const groups = new Map<string, { points: number; credits: number }>();
  for (const subject of subjects) {
    if (!subject.included || subject.isProjected || subject.letter === null) continue;
    const credits = validCredits(subject.credits);
    if (credits === 0) continue;
    const semester = subject.semester?.trim() || 'Chưa xác định';
    const group = groups.get(semester) ?? { points: 0, credits: 0 };
    group.points += credits * letterToScore4(subject.letter);
    group.credits += credits;
    groups.set(semester, group);
  }

  const semesterKey = (value: string): number | null => {
    const text = normalize(value);
    const year = /(?:19|20)\d{2}/.exec(text);
    const term = /(?:hoc ky|hk|ky|semester)\s*[:.-]?\s*([1-3])/.exec(text);
    if (!year) return null;
    const trailingTerm = /(?:19|20)\d{2}[-./\s]+([1-3])$/.exec(text);
    return Number(year[0]) * 10 + Number(term?.[1] ?? trailingTerm?.[1] ?? 0);
  };

  return [...groups.entries()].map(([semester, group]) => ({
    semester,
    gpa4: group.points / group.credits,
    credits: group.credits,
  })).sort((a, b) => {
    if (a.semester === 'Chưa xác định') return 1;
    if (b.semester === 'Chưa xác định') return -1;
    const aKey = semesterKey(a.semester);
    const bKey = semesterKey(b.semester);
    if (aKey !== null && bKey !== null && aKey !== bKey) return aKey - bKey;
    return a.semester.localeCompare(b.semester, 'vi', { numeric: true });
  });
}

export function computeLetterDistribution(
  subjects: GpaSubject[],
): Array<{ letter: LetterGrade; count: number; percent: number }> {
  const counts = new Map<LetterGrade, number>();
  let total = 0;
  for (const subject of subjects) {
    if (!subject.included || subject.isProjected || subject.letter === null) continue;
    counts.set(subject.letter, (counts.get(subject.letter) ?? 0) + 1);
    total += 1;
  }
  return LETTERS.map((letter) => {
    const count = counts.get(letter) ?? 0;
    return { letter, count, percent: total > 0 ? count * 100 / total : 0 };
  });
}

interface TranscriptHeader {
  code?: number;
  name?: number;
  credits?: number;
  score10?: number;
  score4?: number;
  letter?: number;
  semester?: number;
  retake?: number;
}

function readTranscriptHeader(cells: string[]): TranscriptHeader | null {
  const header: TranscriptHeader = {};
  cells.forEach((cell, index) => {
    const value = normalize(cell);
    if (/^(ma (lop )?(hoc phan|hp|lhp)|ma mon|course code)/.test(value)) {
      header.code = index;
    } else if (/^(ten (lop )?(hoc phan|hp|lhp)|ten mon|mon hoc|hoc phan|course name)/.test(value)) {
      header.name = index;
    } else if (/^(so tc|stc|tc|so tin chi|tin chi|credits)/.test(value)) {
      header.credits = index;
    } else if (/^(diem chu|chu|letter|diem he chu)/.test(value)) {
      header.letter = index;
    } else if (/(?:he\s*4|diem\s*4|thang\s*4|score\s*4)/.test(value)) {
      header.score4 = index;
    } else if (/(?:he\s*10|diem\s*10|thang\s*10|score\s*10|diem tong ket|diem hoc phan|diem tk|^diem$|^tk$)/.test(value)) {
      header.score10 = index;
    } else if (/^(hoc ky|hoc ki|hk|semester)/.test(value)) {
      header.semester = index;
    } else if (/^(hoc lai|cai thien|retake|lan hoc)/.test(value)) {
      header.retake = index;
    }
  });
  return header.name !== undefined && header.credits !== undefined ? header : null;
}

function parseDecimal(raw: string): number | null {
  const text = raw.trim().replace(',', '.');
  if (!/^\d{1,3}(?:\.\d+)?$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function parseLetter(raw: string): LetterGrade | null {
  const value = raw.toUpperCase().replace(/\s+/g, '').replace(/＋/g, '+');
  return isLetter(value) ? value : null;
}

function excludedByDefault(code: string, name: string): boolean {
  const text = normalize(`${code} ${name}`);
  const compactCode = normalizedKey(code);
  return /\b(?:giao duc the chat|giao duc quoc phong|quoc phong(?: va)? an ninh|the duc|gd[t]?c|gdqp(?:an)?|gdqp[- ]an|qp[- ]an|physical education|national defense)\b/.test(text)
    || /^(?:gdtc|gdqp|qpan|pe\d)/.test(compactCode)
    || /^(?:pe|gdtc|gdqp)(?:\s|\d|$)/.test(normalize(name));
}

function isSemesterHeading(line: string): boolean {
  const text = normalize(line);
  return /^(?:hoc ky|hoc ki|hk|ky|semester)\s*[:.-]?\s*(?:[1-3]|i{1,3}|he)(?:\s|[-:/.]|$)/.test(text)
    || /^(?:nam hoc\s*)?\d{4}\s*-\s*\d{4}\s*[,;:-]?\s*(?:hoc ky|hoc ki|hk|ky)\s*[1-3]/.test(text);
}

function isRetakeValue(raw: string): boolean {
  const value = normalize(raw);
  return /^(?:true|yes|co|x|hoc lai|cai thien|hoc cai thien|retake)$/.test(value)
    || (/^\d+$/.test(value) && Number(value) > 1);
}

interface TranscriptRow {
  code: string;
  name: string;
  credits: number;
  score10: number | null;
  letter: LetterGrade | null;
  semester: string;
  isRetake: boolean;
}

function parseTranscriptTsv(
  cells: string[],
  header: TranscriptHeader | null,
  semester: string,
): TranscriptRow | null {
  const cell = (index: number | undefined): string => index === undefined ? '' : cells[index] ?? '';
  const hasIndex = /^\d{1,3}[.)]?$/.test(cells[0] ?? '') && cells.length >= 5;
  const offset = hasIndex ? 1 : 0;
  const hasCode = header
    ? header.code !== undefined
    : /^(?=.*\d)[\p{L}\d._\/-]{3,}$/u.test(cells[offset] ?? '');
  const nameIndex = header?.name ?? offset + (hasCode ? 1 : 0);
  const creditsIndex = header?.credits ?? nameIndex + 1;
  const code = header ? cell(header.code) : hasCode ? cell(offset) : '';
  const name = cell(nameIndex);
  const credits = parseDecimal(cell(creditsIndex).replace(/\s*(?:TC|tín chỉ)$/iu, ''));
  if (!name || !/\p{L}/u.test(name) || credits === null || credits <= 0 || credits > 30) return null;

  let letter = parseLetter(cell(header?.letter));
  let score10: number | null = null;
  const gradeCells = cells.slice(creditsIndex + 1);
  if (!letter && header?.letter === undefined) {
    for (let i = gradeCells.length - 1; i >= 0; i -= 1) {
      const candidate = parseLetter(gradeCells[i] ?? '');
      if (candidate) {
        letter = candidate;
        break;
      }
    }
  }

  if (header?.score10 !== undefined) {
    const value = parseDecimal(cell(header.score10));
    score10 = validScore10(value) ? value : null;
  } else if (!header || (header.score4 === undefined && header.letter === undefined)) {
    const numericScores = gradeCells.map(parseDecimal).filter(validScore10);
    if (letter !== null) {
      const matching = numericScores.filter((value) => score10ToLetter(value) === letter);
      score10 = matching[matching.length - 1] ?? null;
      if (score10 === null && numericScores.length === 1 && numericScores[0]! > 4) {
        score10 = numericScores[0]!;
      }
    } else {
      score10 = numericScores[0] ?? null;
    }
  }

  if (letter === null && score10 !== null) letter = score10ToLetter(score10);
  if (letter === null && score10 === null) return null;

  return {
    code,
    name,
    credits,
    score10,
    letter,
    semester: cell(header?.semester) || semester,
    isRetake: isRetakeValue(cell(header?.retake)) || gradeCells.some((value) => /^(?:hoc lai|cai thien|hoc cai thien)$/.test(normalize(value))),
  };
}

function parseTranscriptOcr(raw: string, semester: string): TranscriptRow | null {
  let text = clean(raw.replace(/\|/g, ' '));
  const isRetake = /\b(?:hoc lai|cai thien|retake)\b/.test(normalize(text));
  text = text.replace(/\s+(?:học lại|học cải thiện|cải thiện|retake)\s*$/iu, '').trim();
  text = text.replace(/^\d{1,3}[.)]?\s+/, '');

  const codeMatch = /^((?=[\p{L}\d._\/-]*\d)[\p{L}\d._\/-]{3,})\s+/u.exec(text);
  const code = codeMatch?.[1] ?? '';
  if (codeMatch) text = text.slice(codeMatch[0].length).trim();

  const tokens = text.split(/\s+/);
  let letter: LetterGrade | null = null;
  let letterIndex = -1;
  for (let i = tokens.length - 1; i >= 0; i -= 1) {
    const candidate = parseLetter(tokens[i] ?? '');
    if (candidate && i >= 2) {
      letter = candidate;
      letterIndex = i;
      break;
    }
  }

  const endIndex = letterIndex >= 0 ? letterIndex : tokens.length;
  let numericStart = endIndex;
  while (numericStart > 0 && parseDecimal(tokens[numericStart - 1] ?? '') !== null) {
    numericStart -= 1;
  }
  if (numericStart === 0 || numericStart === endIndex) return null;
  const numericTokens = tokens.slice(numericStart, endIndex);
  const numbers = numericTokens.map(parseDecimal).filter((value): value is number => value !== null);
  if (numbers.length === 0 || (numbers.length === 1 && letter === null)) return null;

  let creditOffset = 0;
  // A trailing course-name number can precede the actual credit count.
  if (numbers.length >= 3 && letter !== null) {
    const last = numbers[numbers.length - 1]!;
    const expected4 = letterToScore4(letter);
    const hasScore4 = Math.abs(last - expected4) < EPSILON;
    const gradeCount = hasScore4 ? 2 : 1;
    if (numbers.length > gradeCount + 1) {
      const proposed = numbers.length - gradeCount - 1;
      const previous = numbers[proposed - 1];
      const candidate = numbers[proposed];
      if (previous !== undefined && candidate !== undefined &&
          Number.isInteger(previous) && previous <= 3 &&
          Number.isInteger(candidate) && candidate > 0 && candidate <= 10) {
        creditOffset = proposed;
      }
    }
  }

  const credits = numbers[creditOffset] ?? 0;
  if (credits <= 0 || credits > 30) return null;
  const name = tokens.slice(0, numericStart + creditOffset).join(' ').trim();
  if (!name || !/\p{L}/u.test(name)) return null;
  if (/^(?:tong|diem trung binh|gpa|xep loai|so tin chi|ket qua hoc tap)\b/.test(normalize(name))) return null;

  const scores = numbers.slice(creditOffset + 1).filter(validScore10);
  let score10: number | null = null;
  if (letter !== null) {
    const matching = scores.filter((score) => score10ToLetter(score) === letter);
    score10 = matching[matching.length - 1] ?? null;
    if (score10 === null && scores.length === 1 && scores[0]! > 4) score10 = scores[0]!;
  } else {
    score10 = scores[0] ?? null;
    if (score10 !== null) letter = score10ToLetter(score10);
  }
  if (letter === null) return null;
  return { code, name, credits, score10, letter, semester, isRetake };
}

export function parseTranscriptText(rawText: string): GpaSubject[] {
  if (!rawText.trim()) throw new Error('Vui lòng nhập dữ liệu bảng điểm.');
  const subjects: GpaSubject[] = [];
  const seen = new Set<string>();
  let header: TranscriptHeader | null = null;
  let semester = '';
  const lines = rawText.replace(/^\uFEFF/, '').split(/\r\n?|\n/);

  for (const line of lines) {
    if (!line.trim()) continue;
    const cells = line.split('\t').map(clean);
    const detectedHeader = readTranscriptHeader(cells);
    if (detectedHeader) {
      header = detectedHeader;
      continue;
    }
    const text = clean(line);
    if (isSemesterHeading(text) && cells.filter(Boolean).length <= 2) {
      semester = text;
      continue;
    }
    if (/^(?:tong cong|diem trung binh|gpa|xep loai|tong so tin chi|ket qua hoc tap)\b/.test(normalize(text))) continue;

    const row = cells.length >= 3
      ? parseTranscriptTsv(cells, header, semester) ?? parseTranscriptOcr(line, semester)
      : parseTranscriptOcr(line, semester);
    if (!row) continue;
    const identity = [
      normalizedKey(row.code) || normalizedKey(row.name),
      normalizedKey(row.semester),
      row.credits,
      row.letter ?? '',
      row.score10 ?? '',
    ].join('|');
    if (seen.has(identity)) continue;
    seen.add(identity);

    const subject = {
      id: `subject-${hash(identity)}`,
      code: row.code,
      name: row.name,
      semester: row.semester,
      credits: row.credits,
      score10: row.score10,
      letter: row.letter,
      included: !excludedByDefault(row.code, row.name),
      isProjected: false,
      isRetake: row.isRetake,
      note: '',
      notes: '',
    };
    subjects.push(subject);
  }

  if (subjects.length === 0) {
    throw new Error('Không tìm thấy học phần có điểm hợp lệ. Vui lòng kiểm tra mã học phần, tên học phần, số tín chỉ và điểm từ sv.dut.udn.vn.');
  }
  return subjects;
}

export function mergeTranscriptSubjects(
  existing: GpaSubject[],
  incoming: GpaSubject[],
  mode: 'merge' | 'replace',
): GpaSubject[] {
  const result: GpaSubject[] = [];
  const codeIndexes = new Map<string, number>();
  const nameIndexes = new Map<string, number>();

  const rebuildIndexes = (): void => {
    codeIndexes.clear();
    nameIndexes.clear();
    result.forEach((subject, index) => {
      const code = normalizedKey(subject.code ?? '');
      const name = normalizedKey(subject.name);
      if (code) codeIndexes.set(code, index);
      if (name) nameIndexes.set(name, index);
    });
  };

  const upsert = (subject: GpaSubject): void => {
    const code = normalizedKey(subject.code ?? '');
    const name = normalizedKey(subject.name);
    const byCode = code ? codeIndexes.get(code) : undefined;
    const byName = name ? nameIndexes.get(name) : undefined;
    const index = byCode ?? byName;

    if (index === undefined) {
      const nextIndex = result.length;
      result.push({ ...subject });
      if (code) codeIndexes.set(code, nextIndex);
      if (name) nameIndexes.set(name, nextIndex);
      return;
    }

    const previous = result[index]!;
    const merged = {
      ...previous,
      ...subject,
      id: previous.id,
      code: subject.code?.trim() || previous.code,
      name: subject.name.trim() || previous.name,
      semester: subject.semester?.trim() || previous.semester,
    };
    result[index] = merged;

    if (byCode !== undefined && byName !== undefined && byCode !== byName) {
      result.splice(byName, 1);
    }
    rebuildIndexes();
  };

  if (mode === 'merge') existing.forEach(upsert);
  incoming.forEach(upsert);
  return result;
}

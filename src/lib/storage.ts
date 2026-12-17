import type {
  AccentTheme,
  BackupPayload,
  BackupPayloadAny,
  BackupPayloadV2,
  CourseColor,
  ExamData,
  ExamItem,
  GpaData,
  GpaSubject,
  HomeWidgetConfig,
  ItNote,
  ItTask,
  ItTaskPriority,
  ItTaskStatus,
  LetterGrade,
  MusicData,
  PomodoroData,
  ScheduleCourse,
  ScheduleData,
  ScheduleSlot,
  ThemeMode,
  UserProfile,
  YouTubePlaylistItem,
} from './types';

const STORAGE_KEYS = {
  schedule: 'easy_dut_schedule_v1',
  gpa: 'easy_dut_gpa_v1',
  exams: 'easy_dut_exams_v1',
  theme: 'easy_dut_theme_v1',
  profile: 'easy_dut_profile_v1',
  accent: 'easy_dut_accent_v1',
  widgets: 'easy_dut_widgets_v1',
  pomodoro: 'easy_dut_pomodoro_v1',
  music: 'easy_dut_music_v1',
  itTasks: 'easy_dut_it_tasks_v1',
  itNotes: 'easy_dut_it_notes_v1',
} as const;

const COURSE_COLORS: readonly CourseColor[] = [
  'blue',
  'emerald',
  'violet',
  'amber',
  'rose',
];

const ACCENT_THEMES: readonly AccentTheme[] = [
  'blue',
  'emerald',
  'violet',
  'amber',
  'rose',
];

const LETTER_GRADES: readonly LetterGrade[] = [
  'A+',
  'A',
  'B+',
  'B',
  'C+',
  'C',
  'D+',
  'D',
  'F',
];

const IT_TASK_PRIORITIES: readonly ItTaskPriority[] = [
  'low',
  'medium',
  'high',
];

const IT_TASK_STATUSES: readonly ItTaskStatus[] = [
  'todo',
  'doing',
  'done',
];

type Validator<T> = (value: unknown) => value is T;

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isPositiveInteger(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isInteger(value) && value > 0;
}

function isNonNegativeNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

function isArrayOf<T>(value: unknown, validator: Validator<T>): value is T[] {
  return Array.isArray(value) && value.every(validator);
}

function isCourseColor(value: unknown): value is CourseColor {
  return COURSE_COLORS.some((color) => color === value);
}

function isAccentTheme(value: unknown): value is AccentTheme {
  return ACCENT_THEMES.some((accent) => accent === value);
}

function isLetterGrade(value: unknown): value is LetterGrade {
  return LETTER_GRADES.some((grade) => grade === value);
}

function isScheduleSlot(value: unknown): value is ScheduleSlot {
  return (
    isRecord(value) &&
    isPositiveInteger(value.day) &&
    value.day >= 2 &&
    value.day <= 7 &&
    isPositiveInteger(value.startPeriod) &&
    isPositiveInteger(value.endPeriod) &&
    value.endPeriod >= value.startPeriod &&
    typeof value.room === 'string'
  );
}

function isScheduleCourse(value: unknown): value is ScheduleCourse {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.code === 'string' &&
    typeof value.name === 'string' &&
    isNonNegativeNumber(value.credits) &&
    typeof value.lecturer === 'string' &&
    isArrayOf(value.schedules, isScheduleSlot) &&
    isArrayOf(value.weeks, isPositiveInteger) &&
    typeof value.weeksRaw === 'string' &&
    typeof value.status === 'string' &&
    isCourseColor(value.color)
  );
}

function isScheduleData(value: unknown): value is ScheduleData {
  return (
    isRecord(value) &&
    typeof value.rawText === 'string' &&
    isArrayOf(value.courses, isScheduleCourse) &&
    typeof value.updatedAt === 'string'
  );
}

function isGpaSubject(value: unknown): value is GpaSubject {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.code === 'string' &&
    typeof value.name === 'string' &&
    isNonNegativeNumber(value.credits) &&
    (value.score10 === null ||
      (isNonNegativeNumber(value.score10) && value.score10 <= 10)) &&
    (value.letter === null || isLetterGrade(value.letter)) &&
    (value.semester === undefined || typeof value.semester === 'string') &&
    typeof value.included === 'boolean' &&
    typeof value.isRetake === 'boolean' &&
    typeof value.isProjected === 'boolean'
  );
}

function isGpaData(value: unknown): value is GpaData {
  return (
    isRecord(value) &&
    isArrayOf(value.subjects, isGpaSubject) &&
    isNonNegativeNumber(value.programTotalCredits) &&
    typeof value.hasDisciplineWarning === 'boolean' &&
    isNonNegativeNumber(value.targetGpa) &&
    value.targetGpa <= 4 &&
    typeof value.updatedAt === 'string'
  );
}

function isExamItem(value: unknown): value is ExamItem {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.date === 'string' &&
    typeof value.start === 'string' &&
    typeof value.end === 'string' &&
    typeof value.room === 'string'
  );
}

function isExamData(value: unknown): value is ExamData {
  return isRecord(value) && isArrayOf(value.exams, isExamItem);
}

function isUserProfile(value: unknown): value is UserProfile {
  return (
    isRecord(value) &&
    typeof value.displayName === 'string' &&
    typeof value.studentId === 'string' &&
    typeof value.className === 'string' &&
    typeof value.semesterGoal === 'string'
  );
}

function isHomeWidgetConfig(value: unknown): value is HomeWidgetConfig {
  return (
    isRecord(value) &&
    typeof value.showSchedule === 'boolean' &&
    typeof value.showExams === 'boolean' &&
    typeof value.showGpa === 'boolean' &&
    typeof value.showFocusMusic === 'boolean' &&
    typeof value.showItWorkspace === 'boolean' &&
    typeof value.showQuickStats === 'boolean'
  );
}

function isPomodoroData(value: unknown): value is PomodoroData {
  return (
    isRecord(value) &&
    isPositiveInteger(value.focusMinutes) &&
    isPositiveInteger(value.shortBreakMinutes) &&
    isPositiveInteger(value.longBreakMinutes) &&
    isNonNegativeNumber(value.completedSessions) &&
    Number.isInteger(value.completedSessions) &&
    isNonNegativeNumber(value.totalFocusMinutes) &&
    typeof value.activeCourseCode === 'string'
  );
}

function isYouTubePlaylistItem(value: unknown): value is YouTubePlaylistItem {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.url === 'string' &&
    typeof value.embedUrl === 'string' &&
    (value.kind === 'video' || value.kind === 'playlist')
  );
}

function isAmbientVolumes(
  value: unknown,
): value is MusicData['ambientVolumes'] {
  return (
    isRecord(value) &&
    isNonNegativeNumber(value.rain) &&
    isNonNegativeNumber(value.ocean) &&
    isNonNegativeNumber(value.brown) &&
    isNonNegativeNumber(value.pink) &&
    isNonNegativeNumber(value.cafe)
  );
}

function isMusicData(value: unknown): value is MusicData {
  return (
    isRecord(value) &&
    isAmbientVolumes(value.ambientVolumes) &&
    typeof value.masterMuted === 'boolean' &&
    isArrayOf(value.youtubePlaylists, isYouTubePlaylistItem) &&
    (value.activeYoutubeId === null ||
      typeof value.activeYoutubeId === 'string')
  );
}

function isItTaskPriority(value: unknown): value is ItTaskPriority {
  return IT_TASK_PRIORITIES.some((priority) => priority === value);
}

function isItTaskStatus(value: unknown): value is ItTaskStatus {
  return IT_TASK_STATUSES.some((status) => status === value);
}

function isItTask(value: unknown): value is ItTask {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.courseCode === 'string' &&
    typeof value.deadlineIso === 'string' &&
    isItTaskPriority(value.priority) &&
    isItTaskStatus(value.status) &&
    typeof value.notes === 'string'
  );
}

function isItTasks(value: unknown): value is ItTask[] {
  return isArrayOf(value, isItTask);
}

function isItNote(value: unknown): value is ItNote {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.courseCode === 'string' &&
    typeof value.content === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

function isItNotes(value: unknown): value is ItNote[] {
  return isArrayOf(value, isItNote);
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson<T>(
  key: string,
  fallback: () => T,
  validator: Validator<T>,
): T {
  const storage = getStorage();

  if (!storage) {
    return fallback();
  }

  try {
    const raw = storage.getItem(key);

    if (raw === null) {
      return fallback();
    }

    const parsed: unknown = JSON.parse(raw);
    return validator(parsed) ? parsed : fallback();
  } catch {
    return fallback();
  }
}

function writeValue(key: string, value: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  const storage = getStorage();

  if (!storage) {
    throw new Error(
      'Không thể truy cập bộ nhớ trình duyệt. Vui lòng kiểm tra quyền lưu trữ.',
    );
  }

  try {
    storage.setItem(key, value);
  } catch {
    throw new Error(
      'Không thể lưu dữ liệu. Bộ nhớ trình duyệt có thể đã đầy hoặc bị chặn.',
    );
  }
}

function writeJson<T>(key: string, data: T): void {
  if (typeof window === 'undefined') {
    return;
  }

  writeValue(key, JSON.stringify(data));
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function defaultScheduleData(): ScheduleData {
  return {
    rawText: '',
    courses: [],
    updatedAt: '',
  };
}

export function defaultGpaData(): GpaData {
  return {
    subjects: [],
    programTotalCredits: 150,
    hasDisciplineWarning: false,
    targetGpa: 3.2,
    updatedAt: '',
  };
}

export function defaultExamData(): ExamData {
  return {
    exams: [],
  };
}

export function defaultProfile(): UserProfile {
  return {
    displayName: '',
    studentId: '',
    className: '',
    semesterGoal: '',
  };
}

export function defaultWidgetConfig(): HomeWidgetConfig {
  return {
    showSchedule: true,
    showExams: true,
    showGpa: true,
    showFocusMusic: true,
    showItWorkspace: true,
    showQuickStats: true,
  };
}

export function defaultPomodoroData(): PomodoroData {
  return {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    completedSessions: 0,
    totalFocusMinutes: 0,
    activeCourseCode: '',
  };
}

export function defaultMusicData(): MusicData {
  return {
    ambientVolumes: {
      rain: 0,
      ocean: 0,
      brown: 0,
      pink: 0,
      cafe: 0,
    },
    masterMuted: false,
    youtubePlaylists: [],
    activeYoutubeId: null,
  };
}

export function loadScheduleData(): ScheduleData {
  return readJson(
    STORAGE_KEYS.schedule,
    defaultScheduleData,
    isScheduleData,
  );
}

export function saveScheduleData(data: ScheduleData): void {
  writeJson(STORAGE_KEYS.schedule, data);
}

export function loadGpaData(): GpaData {
  return readJson(STORAGE_KEYS.gpa, defaultGpaData, isGpaData);
}

export function saveGpaData(data: GpaData): void {
  writeJson(STORAGE_KEYS.gpa, data);
}

export function loadExamData(): ExamData {
  return readJson(STORAGE_KEYS.exams, defaultExamData, isExamData);
}

export function saveExamData(data: ExamData): void {
  writeJson(STORAGE_KEYS.exams, data);
}

export function loadTheme(): ThemeMode {
  const storage = getStorage();

  if (!storage) {
    return 'dark';
  }

  try {
    const mode = storage.getItem(STORAGE_KEYS.theme);
    return mode === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(mode: ThemeMode): void {
  writeValue(STORAGE_KEYS.theme, mode);
}

export function loadProfile(): UserProfile {
  return readJson(STORAGE_KEYS.profile, defaultProfile, isUserProfile);
}

export function saveProfile(p: UserProfile): void {
  writeJson(STORAGE_KEYS.profile, p);
}

export function loadAccentTheme(): AccentTheme {
  const storage = getStorage();

  if (!storage) {
    return 'blue';
  }

  try {
    const accent = storage.getItem(STORAGE_KEYS.accent);
    return isAccentTheme(accent) ? accent : 'blue';
  } catch {
    return 'blue';
  }
}

export function saveAccentTheme(a: AccentTheme): void {
  writeValue(STORAGE_KEYS.accent, a);
}

export function loadWidgetConfig(): HomeWidgetConfig {
  return readJson(
    STORAGE_KEYS.widgets,
    defaultWidgetConfig,
    isHomeWidgetConfig,
  );
}

export function saveWidgetConfig(w: HomeWidgetConfig): void {
  writeJson(STORAGE_KEYS.widgets, w);
}

export function loadPomodoroData(): PomodoroData {
  return readJson(
    STORAGE_KEYS.pomodoro,
    defaultPomodoroData,
    isPomodoroData,
  );
}

export function savePomodoroData(d: PomodoroData): void {
  writeJson(STORAGE_KEYS.pomodoro, d);
}

export function loadMusicData(): MusicData {
  return readJson(STORAGE_KEYS.music, defaultMusicData, isMusicData);
}

export function saveMusicData(d: MusicData): void {
  writeJson(STORAGE_KEYS.music, d);
}

export function loadItTasks(): ItTask[] {
  return readJson<ItTask[]>(STORAGE_KEYS.itTasks, () => [], isItTasks);
}

export function saveItTasks(t: ItTask[]): void {
  writeJson(STORAGE_KEYS.itTasks, t);
}

export function loadItNotes(): ItNote[] {
  return readJson<ItNote[]>(STORAGE_KEYS.itNotes, () => [], isItNotes);
}

export function saveItNotes(n: ItNote[]): void {
  writeJson(STORAGE_KEYS.itNotes, n);
}

export function createBackupPayload(): BackupPayloadV2 {
  return {
    app: 'easy-dut',
    version: 2,
    exportedAt: new Date().toISOString(),
    data: {
      schedule: loadScheduleData(),
      gpa: loadGpaData(),
      exams: loadExamData(),
      profile: loadProfile(),
      accent: loadAccentTheme(),
      widgets: loadWidgetConfig(),
      pomodoro: loadPomodoroData(),
      music: loadMusicData(),
      itTasks: loadItTasks(),
      itNotes: loadItNotes(),
    },
  };
}

export function downloadBackupJson(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const payload = createBackupPayload();
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], {
    type: 'application/json;charset=utf-8',
  });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  try {
    const date = formatLocalDate(new Date(payload.exportedAt));

    anchor.href = url;
    anchor.download = `easydut-backup-${date}.json`;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  }
}

function validateBackupPayload(value: unknown): BackupPayloadAny {
  if (!isRecord(value) || value.app !== 'easy-dut') {
    throw new Error(
      'Tệp sao lưu không thuộc Easy DUT. Vui lòng chọn đúng tệp sao lưu của ứng dụng.',
    );
  }

  if (value.version !== 1 && value.version !== 2) {
    throw new Error(
      'Phiên bản sao lưu không được hỗ trợ. Easy DUT hiện chỉ hỗ trợ phiên bản 1 và 2.',
    );
  }

  if (
    typeof value.exportedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.exportedAt))
  ) {
    throw new Error('Thời gian xuất tệp sao lưu không hợp lệ.');
  }

  if (!isRecord(value.data)) {
    throw new Error('Tệp sao lưu thiếu dữ liệu cần khôi phục.');
  }

  const { schedule, gpa, exams } = value.data;

  if (!isScheduleData(schedule)) {
    throw new Error(
      'Dữ liệu thời khóa biểu trong tệp sao lưu không hợp lệ.',
    );
  }

  if (!isGpaData(gpa)) {
    throw new Error(
      'Dữ liệu điểm học tập trong tệp sao lưu không hợp lệ.',
    );
  }

  if (!isExamData(exams)) {
    throw new Error('Dữ liệu lịch thi trong tệp sao lưu không hợp lệ.');
  }

  if (value.version === 1) {
    const payload: BackupPayload = {
      app: 'easy-dut',
      version: 1,
      exportedAt: value.exportedAt,
      data: {
        schedule,
        gpa,
        exams,
      },
    };

    return payload;
  }

  const {
    profile,
    accent,
    widgets,
    pomodoro,
    music,
    itTasks,
    itNotes,
  } = value.data;

  if (!isUserProfile(profile)) {
    throw new Error(
      'Dữ liệu hồ sơ cá nhân trong tệp sao lưu không hợp lệ.',
    );
  }

  if (!isAccentTheme(accent)) {
    throw new Error(
      'Dữ liệu màu chủ đề trong tệp sao lưu không hợp lệ.',
    );
  }

  if (!isHomeWidgetConfig(widgets)) {
    throw new Error(
      'Dữ liệu cấu hình tiện ích trang chủ trong tệp sao lưu không hợp lệ.',
    );
  }

  if (!isPomodoroData(pomodoro)) {
    throw new Error(
      'Dữ liệu Pomodoro trong tệp sao lưu không hợp lệ.',
    );
  }

  if (!isMusicData(music)) {
    throw new Error(
      'Dữ liệu âm nhạc trong tệp sao lưu không hợp lệ.',
    );
  }

  if (!isItTasks(itTasks)) {
    throw new Error(
      'Dữ liệu công việc IT trong tệp sao lưu không hợp lệ.',
    );
  }

  if (!isItNotes(itNotes)) {
    throw new Error(
      'Dữ liệu ghi chú IT trong tệp sao lưu không hợp lệ.',
    );
  }

  return {
    app: 'easy-dut',
    version: 2,
    exportedAt: value.exportedAt,
    data: {
      schedule,
      gpa,
      exams,
      profile,
      accent,
      widgets,
      pomodoro,
      music,
      itTasks,
      itNotes,
    },
  };
}

export function parseAndValidateBackup(rawJson: string): BackupPayloadAny {
  let parsed: unknown;

  try {
    parsed = JSON.parse(rawJson.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error(
      'Tệp sao lưu không phải JSON hợp lệ. Vui lòng kiểm tra lại nội dung tệp.',
    );
  }

  return validateBackupPayload(parsed);
}

export function restoreBackupPayload(payload: BackupPayloadAny): void {
  const validated = validateBackupPayload(payload);

  if (typeof window === 'undefined') {
    return;
  }

  const storage = getStorage();

  if (!storage) {
    throw new Error(
      'Không thể truy cập bộ nhớ trình duyệt để khôi phục dữ liệu.',
    );
  }

  const entries: Array<readonly [string, string]> = [
    [STORAGE_KEYS.schedule, JSON.stringify(validated.data.schedule)],
    [STORAGE_KEYS.gpa, JSON.stringify(validated.data.gpa)],
    [STORAGE_KEYS.exams, JSON.stringify(validated.data.exams)],
  ];

  // V1 backups leave existing V2-only data untouched. Missing keys use
  // the same defaults as a fresh installation through the load helpers.
  if (validated.version === 2) {
    const { data } = validated;

    entries.push(
      [STORAGE_KEYS.profile, JSON.stringify(data.profile)],
      [STORAGE_KEYS.accent, data.accent],
      [STORAGE_KEYS.widgets, JSON.stringify(data.widgets)],
      [STORAGE_KEYS.pomodoro, JSON.stringify(data.pomodoro)],
      [STORAGE_KEYS.music, JSON.stringify(data.music)],
      [STORAGE_KEYS.itTasks, JSON.stringify(data.itTasks)],
      [STORAGE_KEYS.itNotes, JSON.stringify(data.itNotes)],
    );
  }

  const previousValues = new Map<string, string | null>();
  const writtenKeys: string[] = [];

  try {
    for (const [key] of entries) {
      previousValues.set(key, storage.getItem(key));
    }

    for (const [key, value] of entries) {
      storage.setItem(key, value);
      writtenKeys.push(key);
    }
  } catch {
    // localStorage has no transactions. Roll back successful writes.
    let rollbackFailed = false;

    for (const key of writtenKeys.reverse()) {
      try {
        const previous = previousValues.get(key);

        if (previous === null || previous === undefined) {
          storage.removeItem(key);
        } else {
          storage.setItem(key, previous);
        }
      } catch {
        rollbackFailed = true;
      }
    }

    if (rollbackFailed) {
      throw new Error(
        'Khôi phục thất bại và không thể hoàn tác đầy đủ. Vui lòng kiểm tra dữ liệu và dung lượng bộ nhớ trình duyệt.',
      );
    }

    throw new Error(
      'Không thể khôi phục dữ liệu. Vui lòng kiểm tra dung lượng và quyền lưu trữ của trình duyệt.',
    );
  }
}

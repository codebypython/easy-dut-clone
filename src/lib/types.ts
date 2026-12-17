export type CourseColor = 'blue' | 'emerald' | 'violet' | 'amber' | 'rose';

export type ScheduleSlot = {
  /** 2 = Thứ 2, ..., 7 = Thứ 7. */
  day: number;
  startPeriod: number;
  endPeriod: number;
  room: string;
};

export type ScheduleCourse = {
  id: string;
  code: string;
  name: string;
  credits: number;
  lecturer: string;
  schedules: ScheduleSlot[];
  weeks: number[];
  weeksRaw: string;
  status: string;
  color: CourseColor;
};

export type ScheduleData = {
  rawText: string;
  courses: ScheduleCourse[];
  updatedAt: string;
};

export type ScheduleConflict = {
  courseA: ScheduleCourse;
  courseB: ScheduleCourse;
  day: number;
  startPeriod: number;
  endPeriod: number;
  sharedWeeks: number[];
};

export type LetterGrade =
  | 'A+'
  | 'A'
  | 'B+'
  | 'B'
  | 'C+'
  | 'C'
  | 'D+'
  | 'D'
  | 'F';

export type GpaSubject = {
  id: string;
  code: string;
  name: string;
  credits: number;
  score10: number | null;
  letter: LetterGrade | null;
  semester?: string;
  included: boolean;
  isRetake: boolean;
  isProjected: boolean;
};

export type GpaData = {
  subjects: GpaSubject[];
  programTotalCredits: number;
  hasDisciplineWarning: boolean;
  targetGpa: number;
  updatedAt: string;
};

export type ExamItem = {
  id: string;
  name: string;
  date: string;
  start: string;
  end: string;
  room: string;
};

export type ExamData = {
  exams: ExamItem[];
};

export type BackupPayload = {
  app: 'easy-dut';
  version: 1;
  exportedAt: string;
  data: {
    schedule: ScheduleData;
    gpa: GpaData;
    exams: ExamData;
  };
};

export type ThemeMode = 'dark' | 'light';

export type ImprovementSuggestion = {
  subject: GpaSubject;
  currentGrade4: number;
  targetGrade4: number;
  gpaGain: number;
  gainPerCredit: number;
  recommended: boolean;
};

export type DegreeScenario = {
  label: string;
  targetGpa: number;
  bestCaseGpa: number;
  bestCaseLabel: string;
  safeFloorGpa: number;
  safeFloorLabel: string;
  feasible: boolean;
  breakdown: string;
};

export type GpaSummary = {
  gpa4: number;
  gpa10: number;
  completedCredits: number;
  projectedGpa4: number;
  projectedDelta: number;
  projectedCredits: number;
  rank: string;
  failedCredits: number;
  retakeUsedCredits: number;
  retakeQuotaCredits: number;
  progressPercent: number;
};

export type AccentTheme = 'blue' | 'emerald' | 'violet' | 'amber' | 'rose';

export type UserProfile = {
  displayName: string;
  studentId: string;
  className: string;
  semesterGoal: string;
};

export type HomeWidgetConfig = {
  showSchedule: boolean;
  showExams: boolean;
  showGpa: boolean;
  showFocusMusic: boolean;
  showItWorkspace: boolean;
  showQuickStats: boolean;
};

export type PomodoroMode = 'focus' | 'shortBreak' | 'longBreak';

export type PomodoroData = {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  completedSessions: number;
  totalFocusMinutes: number;
  activeCourseCode: string;
};

export type AmbientChannelId = 'rain' | 'ocean' | 'brown' | 'pink' | 'cafe';

export type YouTubePlaylistItem = {
  id: string;
  title: string;
  url: string;
  embedUrl: string;
  kind: 'video' | 'playlist';
};

export type MusicData = {
  ambientVolumes: Record<AmbientChannelId, number>;
  masterMuted: boolean;
  youtubePlaylists: YouTubePlaylistItem[];
  activeYoutubeId: string | null;
};

export type ItTaskPriority = 'low' | 'medium' | 'high';

export type ItTaskStatus = 'todo' | 'doing' | 'done';

export type ItTask = {
  id: string;
  title: string;
  courseCode: string;
  deadlineIso: string;
  priority: ItTaskPriority;
  status: ItTaskStatus;
  notes: string;
};

export type ItNote = {
  id: string;
  title: string;
  courseCode: string;
  content: string;
  updatedAt: string;
};

export type BackupPayloadV2 = {
  app: 'easy-dut';
  version: 2;
  exportedAt: string;
  data: {
    schedule: ScheduleData;
    gpa: GpaData;
    exams: ExamData;
    profile: UserProfile;
    accent: AccentTheme;
    widgets: HomeWidgetConfig;
    pomodoro: PomodoroData;
    music: MusicData;
    itTasks: ItTask[];
    itNotes: ItNote[];
  };
};

export type BackupPayloadAny = BackupPayload | BackupPayloadV2;

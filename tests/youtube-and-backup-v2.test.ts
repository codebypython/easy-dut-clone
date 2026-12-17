import { describe, expect, it } from 'vitest';
import { parseYouTubeUrl } from '@/lib/youtube';
import {
  defaultGpaData,
  defaultMusicData,
  defaultPomodoroData,
  defaultWidgetConfig,
  parseAndValidateBackup,
} from '@/lib/storage';
import type {
  BackupPayload,
  BackupPayloadAny,
  BackupPayloadV2,
} from '@/lib/types';

const VIDEO_ID = 'jfKfPfyJRdk';
const OTHER_VIDEO_ID = '4xDzrJKXOOY';
const PLAYLIST_ID = 'PL_easyDUT-StudyMusic_123456789';
const EMBED_BASE = 'https://www.youtube-nocookie.com/embed/';
const EXPORTED_AT = '2025-09-15T08:30:00.000Z';

function createV1Backup(): BackupPayload {
  return {
    app: 'easy-dut',
    version: 1,
    exportedAt: EXPORTED_AT,
    data: {
      schedule: {
        rawText: '1023490\tKiểm thử phần mềm',
        updatedAt: EXPORTED_AT,
        courses: [
          {
            id: 'course-01',
            code: '1023490',
            name: 'Kiểm thử phần mềm',
            credits: 3,
            lecturer: 'Nguyễn Văn Minh',
            schedules: [
              {
                day: 2,
                startPeriod: 2,
                endPeriod: 4,
                room: 'A101',
              },
            ],
            weeks: [1, 2, 3, 4, 5],
            weeksRaw: '1-5',
            status: 'Đã đăng ký',
            color: 'blue',
          },
        ],
      },
      gpa: {
        ...defaultGpaData(),
        updatedAt: EXPORTED_AT,
        programTotalCredits: 150,
        targetGpa: 3.6,
        subjects: [
          {
            id: 'subject-01',
            code: '1023490',
            name: 'Kiểm thử phần mềm',
            credits: 3,
            score10: 8.8,
            letter: 'A',
            semester: 'HK1 2025-2026',
            included: true,
            isRetake: false,
            isProjected: false,
          },
          {
            id: 'subject-02',
            code: '1023410',
            name: 'Công nghệ phần mềm',
            credits: 3,
            score10: null,
            letter: null,
            included: true,
            isRetake: false,
            isProjected: true,
          },
        ],
      },
      exams: {
        exams: [
          {
            id: 'exam-01',
            name: 'Kiểm thử phần mềm',
            date: '2025-12-15',
            start: '07:00',
            end: '08:30',
            room: 'A101',
          },
        ],
      },
    },
  };
}

function createV2Backup(): BackupPayloadV2 {
  const v1 = createV1Backup();

  return {
    app: 'easy-dut',
    version: 2,
    exportedAt: EXPORTED_AT,
    data: {
      ...v1.data,
      profile: {
        displayName: 'Nguyễn Minh Anh',
        studentId: '102210123',
        className: '21TCLC_DT3',
        semesterGoal: 'Đạt GPA học kỳ từ 3.6',
      },
      accent: 'violet',
      widgets: {
        ...defaultWidgetConfig(),
        showFocusMusic: false,
        showQuickStats: false,
      },
      pomodoro: {
        ...defaultPomodoroData(),
        focusMinutes: 30,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        completedSessions: 4,
        totalFocusMinutes: 120,
        activeCourseCode: '1023490',
      },
      music: {
        ...defaultMusicData(),
        ambientVolumes: {
          rain: 0.4,
          ocean: 0.2,
          brown: 0,
          pink: 0.1,
          cafe: 0.6,
        },
        masterMuted: false,
        youtubePlaylists: [
          {
            id: 'music-video-01',
            title: 'Study Music',
            url: `https://www.youtube.com/watch?v=${VIDEO_ID}`,
            embedUrl: `${EMBED_BASE}${VIDEO_ID}`,
            kind: 'video',
          },
          {
            id: 'music-playlist-01',
            title: 'Focus Playlist',
            url: `https://www.youtube.com/playlist?list=${PLAYLIST_ID}`,
            embedUrl: `${EMBED_BASE}videoseries?list=${PLAYLIST_ID}`,
            kind: 'playlist',
          },
        ],
        activeYoutubeId: 'music-playlist-01',
      },
      itTasks: [
        {
          id: 'task-01',
          title: 'Hoàn thành kiểm thử đơn vị',
          courseCode: '1023490',
          deadlineIso: '2025-09-20T16:59:00.000Z',
          priority: 'high',
          status: 'doing',
          notes: 'Kiểm tra các trường hợp biên.',
        },
      ],
      itNotes: [
        {
          id: 'note-01',
          title: 'Vitest',
          courseCode: '1023490',
          content: '# Unit Testing\n\n- [x] Setup\n- [ ] Run coverage',
          updatedAt: EXPORTED_AT,
        },
      ],
    },
  };
}

function parseBackup(value: unknown): BackupPayloadAny {
  return parseAndValidateBackup(JSON.stringify(value));
}

describe('parseYouTubeUrl', () => {
  describe('video URLs', () => {
    it.each([
      ['standard watch URL', `https://www.youtube.com/watch?v=${VIDEO_ID}`],
      ['watch URL without www', `https://youtube.com/watch?v=${VIDEO_ID}`],
      ['short URL', `https://youtu.be/${VIDEO_ID}`],
      ['shorts URL', `https://www.youtube.com/shorts/${VIDEO_ID}`],
      ['mobile URL', `https://m.youtube.com/watch?v=${VIDEO_ID}`],
      ['music URL', `https://music.youtube.com/watch?v=${VIDEO_ID}`],
      ['live URL', `https://www.youtube.com/live/${VIDEO_ID}`],
      ['embed URL', `https://www.youtube.com/embed/${VIDEO_ID}`],
      ['HTTP URL', `http://www.youtube.com/watch?v=${VIDEO_ID}`],
      ['trailing slash', `https://youtu.be/${VIDEO_ID}/`],
      ['surrounding whitespace', `  https://youtu.be/${VIDEO_ID}  `],
      ['tracking parameters', `https://youtu.be/${VIDEO_ID}?si=abc123&t=90`],
      ['additional watch parameters', `https://www.youtube.com/watch?t=30&v=${VIDEO_ID}&feature=share`],
      ['URL fragment', `https://www.youtube.com/watch?v=${VIDEO_ID}#t=20`],
    ])('converts a %s to a privacy-enhanced video embed', (_label, url) => {
      expect(parseYouTubeUrl(url)).toEqual({
        kind: 'video',
        id: VIDEO_ID,
        embedUrl: `${EMBED_BASE}${VIDEO_ID}`,
      });
    });

    it('accepts an eleven-character video ID containing underscores and hyphens', () => {
      const id = 'aB_cD-12345';

      expect(parseYouTubeUrl(`https://youtu.be/${id}`)).toEqual({
        kind: 'video',
        id,
        embedUrl: `${EMBED_BASE}${id}`,
      });
    });
  });

  describe('playlist URLs', () => {
    it.each([
      ['standard playlist', `https://www.youtube.com/playlist?list=${PLAYLIST_ID}`],
      ['playlist without www', `https://youtube.com/playlist?list=${PLAYLIST_ID}`],
      ['music playlist', `https://music.youtube.com/playlist?list=${PLAYLIST_ID}`],
      ['embedded playlist', `https://www.youtube.com/embed/videoseries?list=${PLAYLIST_ID}`],
      ['root playlist', `https://www.youtube.com/?list=${PLAYLIST_ID}`],
      ['watch with video and playlist', `https://www.youtube.com/watch?v=${VIDEO_ID}&list=${PLAYLIST_ID}`],
      ['watch with playlist first', `https://www.youtube.com/watch?list=${PLAYLIST_ID}&v=${VIDEO_ID}`],
      ['short URL with playlist', `https://youtu.be/${VIDEO_ID}?list=${PLAYLIST_ID}`],
    ])('converts a %s to a privacy-enhanced playlist embed', (_label, url) => {
      expect(parseYouTubeUrl(url)).toEqual({
        kind: 'playlist',
        id: PLAYLIST_ID,
        embedUrl: `${EMBED_BASE}videoseries?list=${PLAYLIST_ID}`,
      });
    });

    it('gives the playlist precedence over a valid video ID', () => {
      const result = parseYouTubeUrl(
        `https://www.youtube.com/watch?v=${VIDEO_ID}&list=${PLAYLIST_ID}&index=5`,
      );

      expect(result.kind).toBe('playlist');
      expect(result.id).toBe(PLAYLIST_ID);
      expect(result.embedUrl).toBe(`${EMBED_BASE}videoseries?list=${PLAYLIST_ID}`);
      expect(result.embedUrl).not.toContain(VIDEO_ID);
      expect(result.embedUrl).not.toContain('index=');
    });

    it.each([2, 128])('accepts a playlist ID of %i valid characters', (length) => {
      const id = 'A'.repeat(length);

      expect(parseYouTubeUrl(`https://youtube.com/playlist?list=${id}`)).toEqual({
        kind: 'playlist',
        id,
        embedUrl: `${EMBED_BASE}videoseries?list=${id}`,
      });
    });
  });

  describe('invalid and unsupported URLs', () => {
    it.each(['', '   ', '\t\n'])('rejects empty input: %j', (url) => {
      expect(() => parseYouTubeUrl(url)).toThrow('Vui lòng nhập liên kết YouTube.');
    });

    it.each([
      'javascript:alert(1)',
      'data:text/html,example',
      `ftp://www.youtube.com/watch?v=${VIDEO_ID}`,
      `//www.youtube.com/watch?v=${VIDEO_ID}`,
      `www.youtube.com/watch?v=${VIDEO_ID}`,
    ])('rejects unsupported protocols or missing protocols: %s', (url) => {
      expect(() => parseYouTubeUrl(url)).toThrow(/HTTP hoặc HTTPS/);
    });

    it.each([
      'https://evil.com/watch?v=123',
      `https://evil.com/watch?v=${VIDEO_ID}`,
      `https://youtube.com.evil.com/watch?v=${VIDEO_ID}`,
      `https://notyoutube.com/watch?v=${VIDEO_ID}`,
      `https://www.youtube.com@evil.com/watch?v=${VIDEO_ID}`,
      `https://user:password@www.youtube.com/watch?v=${VIDEO_ID}`,
      `https://www.youtube.com:8080/watch?v=${VIDEO_ID}`,
      `https://unsupported.youtube.com/watch?v=${VIDEO_ID}`,
    ])('rejects untrusted hosts, credentials, or ports: %s', (url) => {
      expect(() => parseYouTubeUrl(url)).toThrow(/Tên miền hoặc cổng YouTube/);
    });

    it.each([
      'https://www.youtube.com/watch',
      'https://www.youtube.com/watch?v=',
      'https://www.youtube.com/watch?v=123',
      'https://www.youtube.com/watch?v=123456789012',
      'https://www.youtube.com/watch?v=abcde%21fghij',
      'https://youtu.be/',
      'https://youtu.be/short',
      `https://youtu.be/${VIDEO_ID}/extra`,
      'https://www.youtube.com/shorts/',
      'https://www.youtube.com/playlist',
      'https://www.youtube.com/playlist?list=',
      'https://www.youtube.com/playlist?list=A',
      'https://www.youtube.com/playlist?list=PL%2Finvalid',
      `https://www.youtube.com/playlist?list=${'A'.repeat(129)}`,
      `https://www.youtube.com/channel/${VIDEO_ID}`,
      `https://www.youtube.com/watch?v=123&list=${PLAYLIST_ID}`,
      `https://www.youtube.com/watch?v=${VIDEO_ID}&list=!`,
    ])('rejects invalid IDs, missing IDs, or unsupported paths: %s', (url) => {
      expect(() => parseYouTubeUrl(url)).toThrow(Error);
    });

    it('rejects duplicate video parameters', () => {
      const url = `https://www.youtube.com/watch?v=${VIDEO_ID}&v=${OTHER_VIDEO_ID}`;
      expect(() => parseYouTubeUrl(url)).toThrow(/nhiều tham số v/);
    });

    it('rejects duplicate playlist parameters even when their values match', () => {
      const url = `https://www.youtube.com/playlist?list=${PLAYLIST_ID}&list=${PLAYLIST_ID}`;
      expect(() => parseYouTubeUrl(url)).toThrow(/nhiều tham số list/);
    });

    it('rejects conflicting path and query video IDs', () => {
      const url = `https://youtu.be/${VIDEO_ID}?v=${OTHER_VIDEO_ID}`;
      expect(() => parseYouTubeUrl(url)).toThrow(/không trùng khớp/);
    });

    it.each([
      `https://www.youtube.com/other/../watch?v=${VIDEO_ID}`,
      `https://www.youtube.com/other/%2e%2e/watch?v=${VIDEO_ID}`,
      `https://www.youtube.com/./watch?v=${VIDEO_ID}`,
    ])('rejects path traversal segments: %s', (url) => {
      expect(() => parseYouTubeUrl(url)).toThrow(/Đường dẫn YouTube không hợp lệ/);
    });

    it.each([
      `https://www.youtube.com/watch?v=${VIDEO_ID}&x=a b`,
      `https://www.youtube.com/watch?v=${VIDEO_ID}\n&x=1`,
      `https://www.youtube.com\\watch?v=${VIDEO_ID}`,
    ])('rejects embedded whitespace, control characters, or backslashes: %j', (url) => {
      expect(() => parseYouTubeUrl(url)).toThrow(/chứa ký tự không hợp lệ/);
    });

    it('rejects URLs exceeding 8,192 characters', () => {
      const url = `https://www.youtube.com/watch?v=${VIDEO_ID}&extra=${'a'.repeat(8_192)}`;
      expect(() => parseYouTubeUrl(url)).toThrow(/quá dài/);
    });
  });
});

describe('parseAndValidateBackup', () => {
  describe('version 1 compatibility', () => {
    it('accepts a complete legacy BackupPayload without version 2 fields', () => {
      const payload = createV1Backup();
      const parsed = parseAndValidateBackup(JSON.stringify(payload));

      expect(parsed).toStrictEqual(payload);
      expect(parsed.version).toBe(1);
      expect(parsed.app).toBe('easy-dut');
      expect(parsed.exportedAt).toBe(EXPORTED_AT);
      expect(parsed.data.schedule.courses).toHaveLength(1);
      expect(parsed.data.gpa.subjects).toHaveLength(2);
      expect(parsed.data.exams.exams).toHaveLength(1);
    });

    it('accepts the minimal valid v1 schema with empty collections', () => {
      const payload: BackupPayload = {
        app: 'easy-dut',
        version: 1,
        exportedAt: EXPORTED_AT,
        data: {
          schedule: { rawText: '', courses: [], updatedAt: '' },
          gpa: {
            subjects: [],
            programTotalCredits: 150,
            hasDisciplineWarning: false,
            targetGpa: 3.2,
            updatedAt: '',
          },
          exams: { exams: [] },
        },
      };

      expect(parseBackup(payload)).toStrictEqual(payload);
    });

    it('preserves nullable grades and optional semester fields', () => {
      const parsed = parseBackup(createV1Backup());
      const projected = parsed.data.gpa.subjects[1];

      expect(projected).toMatchObject({
        score10: null,
        letter: null,
        isProjected: true,
      });
      expect(projected).not.toHaveProperty('semester');
    });

    it('does not promote v1 backups or include unexpected v2-only properties', () => {
      const original = createV1Backup();
      const payload = {
        ...original,
        data: {
          ...original.data,
          profile: { displayName: 'Unexpected profile' },
          accent: 'violet',
          itTasks: [],
          itNotes: [],
        },
      };

      const parsed = parseBackup(payload);

      expect(parsed).toStrictEqual(original);
      expect(parsed.data).not.toHaveProperty('profile');
      expect(parsed.data).not.toHaveProperty('accent');
      expect(parsed.data).not.toHaveProperty('itTasks');
      expect(parsed.data).not.toHaveProperty('itNotes');
    });
  });

  describe('version 2 payloads', () => {
    it('accepts a complete BackupPayloadV2 and preserves every data section', () => {
      const payload = createV2Backup();
      const parsed = parseAndValidateBackup(JSON.stringify(payload));

      expect(parsed).toStrictEqual(payload);
      expect(parsed.version).toBe(2);

      if (parsed.version !== 2) {
        throw new Error('Expected a version 2 backup.');
      }

      expect(parsed.data.schedule).toStrictEqual(payload.data.schedule);
      expect(parsed.data.gpa).toStrictEqual(payload.data.gpa);
      expect(parsed.data.exams).toStrictEqual(payload.data.exams);
      expect(parsed.data.profile).toStrictEqual(payload.data.profile);
      expect(parsed.data.accent).toBe('violet');
      expect(parsed.data.widgets).toStrictEqual(payload.data.widgets);
      expect(parsed.data.pomodoro).toStrictEqual(payload.data.pomodoro);
      expect(parsed.data.music).toStrictEqual(payload.data.music);
      expect(parsed.data.itTasks).toStrictEqual(payload.data.itTasks);
      expect(parsed.data.itNotes).toStrictEqual(payload.data.itNotes);
    });

    it('preserves Vietnamese profile text and Markdown note content', () => {
      const parsed = parseBackup(createV2Backup());

      if (parsed.version !== 2) {
        throw new Error('Expected a version 2 backup.');
      }

      expect(parsed.data.profile.displayName).toBe('Nguyễn Minh Anh');
      expect(parsed.data.profile.semesterGoal).toBe('Đạt GPA học kỳ từ 3.6');
      expect(parsed.data.itTasks[0]?.title).toBe('Hoàn thành kiểm thử đơn vị');
      expect(parsed.data.itNotes[0]?.content).toBe(
        '# Unit Testing\n\n- [x] Setup\n- [ ] Run coverage',
      );
    });

    it('accepts empty IT collections, empty playlists, and a null active YouTube ID', () => {
      const payload = createV2Backup();
      payload.data.itTasks = [];
      payload.data.itNotes = [];
      payload.data.music = defaultMusicData();

      expect(parseBackup(payload)).toStrictEqual(payload);
    });

    it.each(['blue', 'emerald', 'violet', 'amber', 'rose'] as const)(
      'accepts the supported accent theme %s',
      (accent) => {
        const payload = createV2Backup();
        payload.data.accent = accent;

        expect(parseBackup(payload)).toStrictEqual(payload);
      },
    );

    it.each([
      'profile',
      'accent',
      'widgets',
      'pomodoro',
      'music',
      'itTasks',
      'itNotes',
    ] as const)('rejects v2 when the required %s section is missing', (key) => {
      const payload = createV2Backup();
      const data: Partial<BackupPayloadV2['data']> = { ...payload.data };
      delete data[key];

      expect(() => parseBackup({ ...payload, data })).toThrow(/không hợp lệ/);
    });

    it('rejects a v1 data object labeled as version 2', () => {
      const payload = { ...createV1Backup(), version: 2 };
      expect(() => parseBackup(payload)).toThrow(/hồ sơ cá nhân/);
    });

    it('rejects an invalid profile field type', () => {
      const payload = createV2Backup();
      const data = {
        ...payload.data,
        profile: { ...payload.data.profile, studentId: 102210123 },
      };

      expect(() => parseBackup({ ...payload, data })).toThrow(/hồ sơ cá nhân/);
    });

    it('rejects an unsupported accent theme', () => {
      const payload = createV2Backup();
      const data = { ...payload.data, accent: 'orange' };

      expect(() => parseBackup({ ...payload, data })).toThrow(/màu chủ đề/);
    });

    it('rejects non-boolean widget settings', () => {
      const payload = createV2Backup();
      const data = {
        ...payload.data,
        widgets: { ...payload.data.widgets, showSchedule: 'true' },
      };

      expect(() => parseBackup({ ...payload, data })).toThrow(/cấu hình tiện ích/);
    });

    it.each([
      { focusMinutes: 0 },
      { shortBreakMinutes: -1 },
      { longBreakMinutes: 2.5 },
      { completedSessions: -1 },
      { completedSessions: 1.5 },
      { totalFocusMinutes: -10 },
      { activeCourseCode: 123 },
    ])('rejects invalid Pomodoro fields: %j', (invalidFields) => {
      const payload = createV2Backup();
      const data = {
        ...payload.data,
        pomodoro: { ...payload.data.pomodoro, ...invalidFields },
      };

      expect(() => parseBackup({ ...payload, data })).toThrow(/Pomodoro/);
    });

    it('rejects negative ambient channel volumes', () => {
      const payload = createV2Backup();
      payload.data.music.ambientVolumes.rain = -0.1;

      expect(() => parseBackup(payload)).toThrow(/âm nhạc/);
    });

    it('rejects an unsupported YouTube playlist item kind', () => {
      const payload = createV2Backup();
      const data = {
        ...payload.data,
        music: {
          ...payload.data.music,
          youtubePlaylists: payload.data.music.youtubePlaylists.map((item) => ({
            ...item,
            kind: 'channel',
          })),
        },
      };

      expect(() => parseBackup({ ...payload, data })).toThrow(/âm nhạc/);
    });

    it('rejects a non-string active YouTube ID', () => {
      const payload = createV2Backup();
      const data = {
        ...payload.data,
        music: { ...payload.data.music, activeYoutubeId: 42 },
      };

      expect(() => parseBackup({ ...payload, data })).toThrow(/âm nhạc/);
    });

    it.each([
      { priority: 'urgent' },
      { status: 'pending' },
      { deadlineIso: 123 },
      { notes: null },
    ])('rejects invalid IT task fields: %j', (invalidFields) => {
      const payload = createV2Backup();
      const data = {
        ...payload.data,
        itTasks: payload.data.itTasks.map((task) => ({ ...task, ...invalidFields })),
      };

      expect(() => parseBackup({ ...payload, data })).toThrow(/công việc IT/);
    });

    it('rejects IT notes with non-string content', () => {
      const payload = createV2Backup();
      const data = {
        ...payload.data,
        itNotes: payload.data.itNotes.map((note) => ({ ...note, content: 123 })),
      };

      expect(() => parseBackup({ ...payload, data })).toThrow(/ghi chú IT/);
    });
  });

  describe('shared backup validation', () => {
    it.each([1, 2] as const)('accepts a leading UTF-8 BOM for version %i', (version) => {
      const payload = version === 1 ? createV1Backup() : createV2Backup();
      const raw = `\uFEFF${JSON.stringify(payload, null, 2)}`;

      expect(parseAndValidateBackup(raw)).toStrictEqual(payload);
    });

    it.each([1, 2] as const)('rejects the wrong app identifier for version %i', (version) => {
      const payload = version === 1 ? createV1Backup() : createV2Backup();

      expect(() => parseBackup({ ...payload, app: 'other-app' })).toThrow(
        /Tệp sao lưu không thuộc Easy DUT/,
      );
    });

    it('rejects unsupported version 3 even when all v2 data is valid', () => {
      const payload = { ...createV2Backup(), version: 3 };

      expect(() => parseBackup(payload)).toThrow(
        'Phiên bản sao lưu không được hỗ trợ. Easy DUT hiện chỉ hỗ trợ phiên bản 1 và 2.',
      );
    });

    it.each([0, -1, 1.5, 4, '1', '2', null, false]) (
      'rejects unsupported or incorrectly typed backup version %j',
      (version) => {
        const payload = { ...createV2Backup(), version };
        expect(() => parseBackup(payload)).toThrow(/Phiên bản sao lưu không được hỗ trợ/);
      },
    );

    it('rejects a missing version', () => {
      const payload = createV1Backup();
      const raw = {
        app: payload.app,
        exportedAt: payload.exportedAt,
        data: payload.data,
      };

      expect(() => parseBackup(raw)).toThrow(/Phiên bản sao lưu không được hỗ trợ/);
    });

    it.each(['', 'not-json', '{', '{"app":"easy-dut",}', '[1,2,]']) (
      'rejects malformed backup JSON: %j',
      (raw) => {
        expect(() => parseAndValidateBackup(raw)).toThrow(
          /Tệp sao lưu không phải JSON hợp lệ/,
        );
      },
    );

    it.each(['null', '[]', '42', 'true', '"easy-dut"', '{}']) (
      'rejects JSON that is not an Easy DUT backup object: %s',
      (raw) => {
        expect(() => parseAndValidateBackup(raw)).toThrow(/không thuộc Easy DUT/);
      },
    );

    it.each(['', 'not-a-date', null, 1735689600000]) (
      'rejects an invalid exportedAt value: %j',
      (exportedAt) => {
        const payload = { ...createV1Backup(), exportedAt };
        expect(() => parseBackup(payload)).toThrow(/Thời gian xuất tệp sao lưu không hợp lệ/);
      },
    );

    it('rejects a missing data property', () => {
      expect(() => parseBackup({
        app: 'easy-dut',
        version: 1,
        exportedAt: EXPORTED_AT,
      })).toThrow(/thiếu dữ liệu cần khôi phục/);
    });

    it.each([null, false, 'invalid', 42])('rejects non-object data: %j', (data) => {
      expect(() => parseBackup({ ...createV1Backup(), data })).toThrow(
        /thiếu dữ liệu cần khôi phục/,
      );
    });

    it('rejects an array as the backup data object', () => {
      expect(() => parseBackup({ ...createV1Backup(), data: [] })).toThrow(
        /thiếu dữ liệu cần khôi phục/,
      );
    });

    it.each([1, 2] as const)('rejects an invalid schedule in version %i', (version) => {
      const payload = version === 1 ? createV1Backup() : createV2Backup();
      const data = {
        ...payload.data,
        schedule: { ...payload.data.schedule, courses: 'not-an-array' },
      };

      expect(() => parseBackup({ ...payload, data })).toThrow(/thời khóa biểu/);
    });

    it.each([
      { day: 1 },
      { day: 8 },
      { startPeriod: 0 },
      { startPeriod: 5, endPeriod: 4 },
      { endPeriod: 2.5 },
    ])('rejects invalid nested schedule slots: %j', (invalidFields) => {
      const payload = createV1Backup();
      const schedule = {
        ...payload.data.schedule,
        courses: payload.data.schedule.courses.map((course) => ({
          ...course,
          schedules: course.schedules.map((slot) => ({ ...slot, ...invalidFields })),
        })),
      };

      expect(() => parseBackup({
        ...payload,
        data: { ...payload.data, schedule },
      })).toThrow(/thời khóa biểu/);
    });

    it.each([1, 2] as const)('rejects out-of-range GPA targets in version %i', (version) => {
      const payload = version === 1 ? createV1Backup() : createV2Backup();
      payload.data.gpa.targetGpa = 4.1;

      expect(() => parseBackup(payload)).toThrow(/điểm học tập/);
    });

    it.each([
      { score10: -1 },
      { score10: 10.1 },
      { letter: 'Z' },
      { credits: -3 },
      { included: 'true' },
    ])('rejects invalid nested GPA subject fields: %j', (invalidFields) => {
      const payload = createV1Backup();
      const gpa = {
        ...payload.data.gpa,
        subjects: payload.data.gpa.subjects.map((subject) => ({
          ...subject,
          ...invalidFields,
        })),
      };

      expect(() => parseBackup({
        ...payload,
        data: { ...payload.data, gpa },
      })).toThrow(/điểm học tập/);
    });

    it.each([1, 2] as const)('rejects malformed exam data in version %i', (version) => {
      const payload = version === 1 ? createV1Backup() : createV2Backup();
      const exams = {
        exams: payload.data.exams.exams.map((exam) => ({ ...exam, room: null })),
      };

      expect(() => parseBackup({
        ...payload,
        data: { ...payload.data, exams },
      })).toThrow(/lịch thi/);
    });
  });
});

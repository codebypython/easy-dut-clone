# Kế hoạch triển khai nâng cấp Easy DUT Clone

## 1. Mục tiêu và phạm vi

Nâng cấp `easy-dut-clone` theo ba trụ cột, giữ nguyên kiến trúc Next.js App Router, TypeScript, Tailwind CSS v3 và mô hình lưu trữ dữ liệu tại trình duyệt.

| Trụ cột | Phạm vi | Kết quả nghiệm thu |
|---|---|---|
| Personalization & Backup v2 | Hồ sơ, màu nhấn, cấu hình Home, sao lưu và khôi phục | Đọc được backup v1 và v2; xuất v2; không mất dữ liệu hiện có |
| Focus Pomodoro & Music | `/focus-music`, bộ đếm giờ, âm thanh tổng hợp, nhạc cục bộ, YouTube | Chuyển route không làm mất phiên tập trung hoặc khởi tạo lại trình phát |
| IT Student Workspace | `/it-workspace`, deadline, ghi chú Markdown, công cụ IT | CRUD hoạt động offline; công cụ xử lý cục bộ; Markdown không thực thi HTML |

### 1.1. Nguyên tắc bắt buộc

- Không thay đổi cấu trúc dữ liệu hiện có của `ScheduleData`, `GpaData`, `ExamData`, `BackupPayload`, `ThemeMode` và `GpaSummary`.
- Không đổi tên hoặc xóa bốn storage key hiện có.
- Không yêu cầu backend, tài khoản, cơ sở dữ liệu từ xa hoặc dịch vụ phân tích hành vi.
- Không gửi hồ sơ, lịch học, điểm, ghi chú, nội dung công cụ IT hoặc tệp âm thanh cục bộ lên mạng.
- YouTube là tính năng trực tuyến tùy chọn. Chỉ tải trình phát bên thứ ba sau thao tác rõ ràng của người dùng.
- Không dùng `any`, ép kiểu dữ liệu không tin cậy trực tiếp thành domain type hoặc bỏ qua lỗi TypeScript để vượt qua build.
- Không sử dụng mã màu hex viết trực tiếp trong `.tsx`, emoji, gradient neon, KPI giả hoặc `backdrop-blur` trên nội dung đọc chính.
- Giữ Tailwind CSS v3. Không chuyển sang cú pháp cấu hình Tailwind v4.
- `tokens.json` là nguồn chuẩn của design token; `src/app/globals.css` phải ánh xạ nhất quán.
- Mọi tính năng phụ thuộc browser API phải an toàn khi SSR và trong quá trình hydration.

### 1.2. Giới hạn của phiên bản

- Không đồng bộ dữ liệu giữa các thiết bị qua máy chủ.
- Không lưu byte của MP3/WAV/OGG vào `localStorage` hoặc backup JSON.
- Không cam kết phát nhạc xuyên qua thao tác tải lại toàn bộ tài liệu, đóng tab hoặc trình duyệt giải phóng tài nguyên nền.
- Không tải xuống, trích xuất hay chuyển đổi âm thanh từ YouTube.
- Markdown chỉ hỗ trợ tập cú pháp được định nghĩa tại mục 8.4, không phải toàn bộ CommonMark.

---

## 2. Phân chia trách nhiệm theo tệp

Hai nhóm triển khai song song sau khi khóa hợp đồng tại mục 3. Mỗi tệp có đúng một nhóm chịu trách nhiệm chỉnh sửa chính.

### 2.1. Domain/Tests

| Tệp | Trạng thái | Trách nhiệm |
|---|---|---|
| `src/lib/types.ts` | Sửa | Các domain type mới, giữ nguyên toàn bộ export hiện có |
| `src/lib/storage.ts` | Sửa | Storage key, default factory, validator, load/save, backup v1/v2, rollback |
| `src/lib/storage-events.ts` | Mới | Hợp đồng sự kiện cập nhật dữ liệu cùng tab và khác tab |
| `src/lib/home-stats.ts` | Mới | Tổng hợp thống kê Home từ dữ liệu thật |
| `src/lib/pomodoro.ts` | Mới | State machine thuần, chuyển mode, tính thời gian, thống kê |
| `src/lib/ambient-audio.ts` | Mới | Web Audio graph, năm kênh tổng hợp, quản lý vòng đời |
| `src/lib/youtube.ts` | Mới | Phân tích URL, kiểm tra ID, tạo URL nhúng chuẩn |
| `src/lib/it-tools.ts` | Mới | JSON, Base64, URL, JWT, Regex, timestamp và Markdown AST |
| `src/lib/regex.worker.ts` | Mới | Thực thi Regex tách biệt UI thread |
| `src/lib/it-workspace.ts` | Mới | CRUD thuần, lọc, sắp xếp và phân loại deadline |
| `src/lib/__tests__/storage.test.ts` | Mới hoặc mở rộng | Storage, schema v1/v2, lỗi, rollback |
| `src/lib/__tests__/home-stats.test.ts` | Mới | Thống kê và ranh giới thời gian |
| `src/lib/__tests__/pomodoro.test.ts` | Mới | State machine, clock, hoàn thành phiên |
| `src/lib/__tests__/ambient-audio.test.ts` | Mới | Audio graph với browser API giả lập |
| `src/lib/__tests__/youtube.test.ts` | Mới | URL hợp lệ, bất hợp lệ, canonical URL |
| `src/lib/__tests__/it-tools.test.ts` | Mới | Vector chuyển đổi, dữ liệu lỗi, Markdown AST |
| `src/lib/__tests__/it-workspace.test.ts` | Mới | CRUD, deadline, thứ tự ưu tiên |
| `src/lib/__tests__/tokens.test.ts` | Mới | Token parity, đủ năm accent và hai mode |

Nếu repository đã đặt unit test tại vị trí khác, mở rộng test hiện tại theo quy ước đó thay vì tạo hai bộ test trùng chức năng.

### 2.2. UI

| Tệp | Trạng thái | Trách nhiệm |
|---|---|---|
| `tokens.json` | Sửa | Design token của năm accent cho Dark và Light |
| `src/app/globals.css` | Sửa | CSS variable, trạng thái tương tác, dock và responsive |
| `src/app/layout.tsx` | Sửa | Gắn provider và `MiniPlayer` vào layout gốc |
| `src/components/theme-provider.tsx` | Sửa | Bổ sung `accent`, `setAccent`, hydration và đồng bộ theme |
| `src/components/app-header.tsx` | Sửa | Điều hướng mới, mở `ProfileModal`, điều phối restore |
| `src/components/profile-modal.tsx` | Mới | Radix Dialog cá nhân hóa |
| `src/components/backup-modal.tsx` | Sửa | Preview v1/v2, xác nhận, xuất và khôi phục |
| `src/app/page.tsx` | Sửa | Home tùy chỉnh, giữ liên kết công cụ cũ |
| `src/components/home-dashboard.tsx` | Mới | Greeting, widget, thống kê trực tiếp |
| `src/components/music-provider.tsx` | Mới | Client context, audio engine, local audio, timer, trạng thái player |
| `src/components/mini-player.tsx` | Mới | Dock cố định và iframe YouTube duy nhất |
| `src/components/music/ambient-mixer.tsx` | Mới | Năm volume slider và trạng thái audio |
| `src/components/music/local-player-controls.tsx` | Mới | File picker và điều khiển phát nhạc cục bộ |
| `src/components/music/youtube-library.tsx` | Mới | Quản lý danh sách YouTube, yêu cầu tải embed |
| `src/components/music/pomodoro-panel.tsx` | Mới | Cấu hình, đồng hồ và thống kê Pomodoro |
| `src/app/focus-music/page.tsx` | Mới | Trang Focus và Music, tiêu thụ context |
| `src/app/it-workspace/page.tsx` | Mới | Điều phối bố cục workspace |
| `src/components/it/workspace-tabs.tsx` | Mới | Radix Tabs và trạng thái workspace |
| `src/components/it/task-panel.tsx` | Mới | Quản lý deadline và đồ án |
| `src/components/it/note-panel.tsx` | Mới | Editor, tìm kiếm, preview và lưu ghi chú |
| `src/components/it/markdown-preview.tsx` | Mới | React renderer từ Markdown AST |
| `src/components/it/tools-panel.tsx` | Mới | Các tiện ích IT, worker và xử lý lỗi |
| `src/components/ui/panel-state.tsx` | Mới nếu chưa có primitive tương đương | Skeleton, empty, error và retry dùng chung |

### 2.3. Tệp tích hợp dùng chung

- UI chịu trách nhiệm `package.json` và lockfile nếu thiếu `@radix-ui/react-dialog`, `@radix-ui/react-tabs` hoặc primitive thực sự cần thiết.
- Domain/Tests chịu trách nhiệm cấu hình Vitest nếu repository chưa có môi trường test cần thiết.
- Không cài trình phát nhạc bên ngoài, Markdown HTML renderer hoặc thư viện màu chỉ để triển khai các chức năng đã có browser API phù hợp.
- Trước khi sửa, kiểm tra các consumer của `createBackupPayload`, `parseAndValidateBackup`, `restoreBackupPayload`, `useTheme` và `easy-dut-storage-updated`; giữ tương thích với các route hiện hữu.

---

## 3. Hợp đồng TypeScript

### 3.1. Bổ sung vào `src/lib/types.ts`

Giữ nguyên khai báo `BackupPayload` hiện tại với `version: 1`. Thêm nguyên khối khai báo sau; không đổi `CourseColor` thành `AccentTheme` dù hai union hiện cùng tập giá trị.

```ts
export type AccentTheme = 'blue' | 'emerald' | 'violet' | 'amber' | 'rose';

export interface UserProfile {
  displayName: string;
  studentId: string;
  className: string;
  semesterGoal: string;
}

export interface HomeWidgetConfig {
  showSchedule: boolean;
  showExams: boolean;
  showGpa: boolean;
  showFocusMusic: boolean;
  showItWorkspace: boolean;
  showQuickStats: boolean;
}

export type PomodoroMode = 'focus' | 'shortBreak' | 'longBreak';

export interface PomodoroData {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  completedSessions: number;
  totalFocusMinutes: number;
  activeCourseCode: string | null;
}

export type AmbientChannelId = 'rain' | 'ocean' | 'brown' | 'pink' | 'cafe';

export interface YoutubePlaylist {
  id: string;
  title: string;
  url: string;
}

export interface MusicData {
  ambientVolumes: Record<AmbientChannelId, number>;
  masterMuted: boolean;
  youtubePlaylists: YoutubePlaylist[];
  activeYoutubeId: string | null;
}

export interface ItTask {
  id: string;
  title: string;
  courseCode: string;
  deadlineIso: string;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'doing' | 'done';
  notes: string;
}

export interface ItNote {
  id: string;
  title: string;
  courseCode: string;
  content: string;
  updatedAt: string;
}

export interface BackupPayloadV2 {
  app: 'easy-dut';
  version: 2;
  exportedAt: string;
  data: {
    schedule: ScheduleData;
    gpa: GpaData;
    exams: ExamData;
    theme: ThemeMode;
    accent: AccentTheme;
    profile: UserProfile;
    homeWidgets: HomeWidgetConfig;
    pomodoro: PomodoroData;
    music: MusicData;
    itTasks: ItTask[];
    itNotes: ItNote[];
  };
}

export type SupportedBackupPayload = BackupPayload | BackupPayloadV2;
```

### 3.2. Quy ước dữ liệu

- `studentId` là `string`; không chuyển thành số vì có thể có số `0` ở đầu.
- `semesterGoal` là mục tiêu dạng văn bản, không thay thế `GpaData.targetGpa`.
- `activeCourseCode` là `ScheduleCourse.code` hoặc `null`, không phải `ScheduleCourse.id`.
- `courseCode` của task và note có thể là chuỗi rỗng khi không liên kết môn học. Không cascade-delete khi môn học biến mất khỏi thời khóa biểu.
- `YoutubePlaylist.id` là ID nội bộ ổn định do ứng dụng tạo. `activeYoutubeId` tham chiếu ID này, không tham chiếu trực tiếp ID video trên YouTube.
- `YoutubePlaylist.url` lưu URL YouTube chuẩn hóa, không lưu mã iframe hoặc HTML.
- Các volume sử dụng khoảng `[0, 1]`; UI chuyển đổi sang phần trăm khi hiển thị.
- `completedSessions` và `totalFocusMinutes` là tổng tích lũy, không được gắn nhãn là thống kê hôm nay.
- `deadlineIso`, `ItNote.updatedAt`, `BackupPayloadV2.exportedAt` là thời điểm ISO 8601 có múi giờ; dữ liệu mới ghi bằng `Date.prototype.toISOString()`.
- ID của task, note và playlist mới tạo bằng `crypto.randomUUID()` trong thao tác người dùng; không tạo UUID trong render hoặc SSR.

---

## 4. Storage và Backup v2

### 4.1. Storage key

Mở rộng `STORAGE_KEYS` trong `src/lib/storage.ts` thành:

```ts
export const STORAGE_KEYS = {
  schedule: 'easy_dut_schedule_v1',
  gpa: 'easy_dut_gpa_v1',
  exams: 'easy_dut_exams_v1',
  theme: 'easy_dut_theme_v1',
  accent: 'easy_dut_accent_v1',
  profile: 'easy_dut_profile_v1',
  homeWidgets: 'easy_dut_home_widgets_v1',
  pomodoro: 'easy_dut_pomodoro_v1',
  music: 'easy_dut_music_v1',
  itTasks: 'easy_dut_it_tasks_v1',
  itNotes: 'easy_dut_it_notes_v1',
} as const;
```

Phiên bản storage key là phiên bản schema riêng của từng miền dữ liệu, độc lập với phiên bản backup. Không đổi toàn bộ key thành `_v2`.

`theme` và `accent` lưu chuỗi trực tiếp bằng `writeValue`. Chín key còn lại lưu JSON qua `writeJson`.

### 4.2. Giá trị mặc định

Thêm các factory trả về object/array mới trong mỗi lần gọi:

```ts
export function defaultUserProfile(): UserProfile {
  return {
    displayName: '',
    studentId: '',
    className: '',
    semesterGoal: '',
  };
}

export function defaultHomeWidgetConfig(): HomeWidgetConfig {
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
    activeCourseCode: null,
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

export function defaultItTasks(): ItTask[] {
  return [];
}

export function defaultItNotes(): ItNote[] {
  return [];
}
```

`loadAccent()` trả về `'blue'` khi key chưa tồn tại, không hợp lệ hoặc storage không truy cập được. Giữ mặc định `'dark'` của `loadTheme()`.

### 4.3. Public API của `src/lib/storage.ts`

Giữ nguyên các hàm load/save lịch học, GPA, lịch thi và theme. Bổ sung các export theo đúng chữ ký sau:

```ts
export function loadAccent(): AccentTheme;
export function saveAccent(accent: AccentTheme): void;

export function loadUserProfile(): UserProfile;
export function saveUserProfile(data: UserProfile): void;

export function loadHomeWidgetConfig(): HomeWidgetConfig;
export function saveHomeWidgetConfig(data: HomeWidgetConfig): void;

export function loadPomodoroData(): PomodoroData;
export function savePomodoroData(data: PomodoroData): void;

export function loadMusicData(): MusicData;
export function saveMusicData(data: MusicData): void;

export function loadItTasks(): ItTask[];
export function saveItTasks(data: ItTask[]): void;

export function loadItNotes(): ItNote[];
export function saveItNotes(data: ItNote[]): void;

export function savePersonalization(data: {
  profile: UserProfile;
  homeWidgets: HomeWidgetConfig;
  accent: AccentTheme;
}): void;

export function createBackupPayload(): BackupPayloadV2;
export function downloadBackupJson(): void;
export function parseAndValidateBackup(rawJson: string): SupportedBackupPayload;
export function restoreBackupPayload(payload: SupportedBackupPayload): void;
```

Đây là hợp đồng chữ ký, không thêm các khai báo không có implementation vào tệp `.ts`.

`createBackupPayload()` chủ động đổi kiểu trả về sang `BackupPayloadV2`. Sửa các consumer đang khai báo biến trả về là `BackupPayload`; không sửa discriminant của `BackupPayload` cũ.

### 4.4. Validator

Tái sử dụng `Validator<T>`, `isRecord`, `isArrayOf`, `isFiniteNumber`, `isScheduleData`, `isGpaData` và `isExamData` hiện có.

Bổ sung các type guard:

```ts
isAccentTheme(value: unknown): value is AccentTheme
isThemeMode(value: unknown): value is ThemeMode
isUserProfile(value: unknown): value is UserProfile
isHomeWidgetConfig(value: unknown): value is HomeWidgetConfig
isPomodoroData(value: unknown): value is PomodoroData
isYoutubePlaylist(value: unknown): value is YoutubePlaylist
isMusicData(value: unknown): value is MusicData
isItTask(value: unknown): value is ItTask
isItNote(value: unknown): value is ItNote
```

Quy tắc kiểm tra tối thiểu:

| Trường | Điều kiện |
|---|---|
| `displayName` | Chuỗi, tối đa 80 ký tự |
| `studentId`, `className` | Chuỗi, tối đa 40 ký tự mỗi trường |
| `semesterGoal` | Chuỗi, tối đa 500 ký tự |
| `HomeWidgetConfig` | Đủ sáu trường boolean, không chuyển đổi từ `0`, `1` hoặc chuỗi |
| `focusMinutes` | Số nguyên từ 1 đến 180 |
| `shortBreakMinutes`, `longBreakMinutes` | Số nguyên từ 1 đến 60 |
| Hai bộ đếm Pomodoro | `Number.isSafeInteger`, không âm |
| `activeCourseCode` | `null` hoặc chuỗi không rỗng, tối đa 80 ký tự |
| `ambientVolumes` | Đủ năm ID kênh; mỗi giá trị là số hữu hạn trong `[0, 1]` |
| `masterMuted` | Boolean |
| `youtubePlaylists` | Mảng; `id` duy nhất, `title` hợp lệ, `url` qua `parseYoutubeUrl` |
| `activeYoutubeId` | `null` hoặc ID có trong `youtubePlaylists` |
| `ItTask.id`, `ItNote.id` | Chuỗi không rỗng, duy nhất trong từng collection |
| `title` | Sau khi trim còn nội dung, tối đa 200 ký tự |
| `courseCode` | Chuỗi tối đa 80 ký tự |
| `priority`, `status` | Đúng union tương ứng, không nhận nhãn tiếng Việt thay cho domain value |
| `deadlineIso`, `updatedAt` mới | ISO hợp lệ, có `Z` hoặc offset múi giờ và thời điểm hữu hạn |
| `ItTask.notes` | Chuỗi tối đa 20.000 ký tự |
| `ItNote.content` | Chuỗi tối đa 200.000 ký tự |

Không áp quy tắc ISO mới lên các trường `updatedAt` của dữ liệu học tập cũ vì default factory hiện tại cho phép chuỗi rỗng.

- Dữ liệu đọc từ storage không hợp lệ: trả về fallback tương ứng, không tự động ghi đè bản gốc trong hydration.
- Dữ liệu từ backup không hợp lệ: từ chối toàn bộ restore và báo miền dữ liệu lỗi; không âm thầm dùng fallback.
- Trước khi ghi dữ liệu mới, kiểm tra bằng cùng validator để không tạo backup mà ứng dụng không đọc lại được.
- Khi dựng kết quả đã validate, chỉ lấy các key thuộc schema. Không merge object JSON không tin cậy vào state hoặc cấu hình bằng thao tác merge đệ quy.

### 4.5. Phân tích backup v1 và v2

Thay đổi private function thành:

```ts
function validateBackupPayload(value: unknown): SupportedBackupPayload
```

Luồng của `parseAndValidateBackup(rawJson)`:

1. Loại bỏ BOM đầu chuỗi bằng `rawJson.replace(/^\uFEFF/, '')` như implementation hiện tại.
2. Parse JSON vào biến `unknown`; bắt lỗi cú pháp và trả thông báo tiếng Việt hiện có.
3. Kiểm tra `isRecord(value)` và `value.app === 'easy-dut'`.
4. Chỉ chấp nhận `value.version === 1` hoặc `value.version === 2`. Không chấp nhận `'2'`, `0`, `3` hoặc giá trị thiếu.
5. Kiểm tra `exportedAt` và `data` theo hợp đồng hiện tại.
6. Luôn kiểm tra `schedule`, `gpa`, `exams` bằng validator hiện có.
7. Nếu là v1, trả object `BackupPayload` với đúng ba miền dữ liệu của v1.
8. Nếu là v2, kiểm tra đầy đủ tám miền bổ sung: `theme`, `accent`, `profile`, `homeWidgets`, `pomodoro`, `music`, `itTasks`, `itNotes`.
9. Trả object `BackupPayloadV2` với discriminant nguyên bản.

Không nâng v1 thành v2 bằng cách tự chèn default vào kết quả parse. Việc giữ discriminant cho phép restore xác định chính xác key được phép thay đổi.

### 4.6. Ma trận tương thích

| Thao tác | Hành vi |
|---|---|
| Mở phiên bản mới với storage cũ | Đọc nguyên ba miền học tập và theme; miền mới dùng default |
| Import v1 trên trình duyệt mới | Khôi phục lịch học, GPA, lịch thi; miền mới vẫn có default |
| Import v1 trên trình duyệt đã cá nhân hóa | Chỉ ghi ba key học tập; giữ nguyên tám key bổ sung |
| Import v2 hợp lệ | Ghi đầy đủ 11 key theo snapshot v2 |
| Import v2 thiếu trường | Từ chối toàn bộ, không ghi key nào |
| Import phiên bản không hỗ trợ | Báo chỉ hỗ trợ phiên bản 1 và 2 |
| Export sau import v1 | Xuất v2 từ trạng thái đầy đủ hiện tại |
| Export sau import v2 | Xuất v2 với `exportedAt` mới |

Tương thích ngược nghĩa là ứng dụng mới đọc được backup cũ. Không cam kết ứng dụng cũ đọc được tệp v2.

### 4.7. Ghi nhiều key và rollback

Tách thuật toán rollback của `restoreBackupPayload` hiện tại thành helper nội bộ:

```ts
function writeEntriesWithRollback(
  entries: ReadonlyArray<readonly [string, string]>,
): void
```

Dùng chung cho `restoreBackupPayload` và `savePersonalization`.

- Validate và serialize toàn bộ dữ liệu trước lần ghi đầu tiên.
- Trong browser, lấy `Storage` hợp lệ hoặc báo lỗi truy cập.
- Snapshot giá trị trước của mọi key bằng `getItem` trước khi ghi.
- Ghi tuần tự; chỉ thêm key vào `writtenKeys` sau khi `setItem` thành công.
- Khi lỗi, rollback các key đã ghi theo thứ tự ngược. Gọi `removeItem` nếu key trước đó không tồn tại.
- Nếu rollback cũng lỗi, giữ thông báo riêng hiện có về hoàn tác không đầy đủ.
- Không dùng `localStorage.clear()`.
- Không gọi từng hàm `save*` độc lập khi restore vì sẽ mất tính nhất quán và phát sự kiện giữa chừng.

`localStorage` không có transaction thực sự giữa các tab; rollback ở đây là cơ chế bù trừ trong cùng thao tác ghi, không phải cam kết ACID.

### 4.8. Sự kiện đồng bộ state

Tạo `src/lib/storage-events.ts`:

```ts
export const STORAGE_UPDATED_EVENT = 'easy-dut-storage-updated';

export type StorageDomain =
  | 'schedule'
  | 'gpa'
  | 'exams'
  | 'theme'
  | 'accent'
  | 'profile'
  | 'homeWidgets'
  | 'pomodoro'
  | 'music'
  | 'itTasks'
  | 'itNotes';

export interface StorageUpdateDetail {
  domains: StorageDomain[];
  reason: 'save' | 'restore';
}

export function notifyStorageUpdated(detail: StorageUpdateDetail): void;

export function subscribeStorageUpdates(
  listener: (detail: StorageUpdateDetail) => void,
): () => void;
```

- `notifyStorageUpdated` chỉ dispatch trong browser sau khi ghi thành công.
- `subscribeStorageUpdates` lắng nghe cả custom event cùng tab và `window.storage` khác tab, ánh xạ storage key về domain.
- Tương thích event không có `detail` hiện tại bằng cách yêu cầu đọc lại toàn bộ domain.
- Chuyển trách nhiệm dispatch sau restore từ `AppHeader.handleRestored()` sang `restoreBackupPayload()`. `onRestored` của modal chỉ điều phối UI; không dispatch lần thứ hai.
- Các hàm `save*` phát sự kiện `reason: 'save'`; restore phát đúng một sự kiện `reason: 'restore'` với danh sách key thực sự ghi.
- Subscriber của music không khởi tạo lại audio engine khi nhận sự kiện lưu volume hoặc playlist thông thường.
- Chỉ gọi `load*` để hydrate hoặc phản ứng sự kiện; không tạo vòng lặp `load -> save -> event -> save`.
- Nếu nhiều tab cùng sửa một miền, phiên bản này áp dụng last-write-wins. Khi editor có bản nháp chưa lưu, báo xung đột thay vì âm thầm ghi đè bản nháp.

### 4.9. `BackupModal`

- Duy trì Radix Dialog với hành động tải JSON và chọn tệp JSON.
- Giữ tên tệp `easydut-backup-YYYY-MM-DD.json`, cơ chế `Blob`, `URL.createObjectURL` và thu hồi URL hiện tại.
- Trước khi đọc tệp, giới hạn dung lượng ở mức phù hợp với quota ứng dụng, mặc định 10 MiB; báo lỗi rõ ràng nếu vượt giới hạn. Kiểm tra cả trường hợp tệp do chính ứng dụng xuất vượt giới hạn trước khi phát hành.
- Preview bằng `payload.version`, `exportedAt`, số môn, số học phần GPA và lịch thi. Dùng narrowing `payload.version === 2` để hiển thị thêm số deadline, ghi chú và playlist.
- Với v1, hiển thị: `Chỉ khôi phục thời khóa biểu, GPA và lịch thi. Dữ liệu cá nhân hóa và không gian học tập được giữ nguyên.`
- Với v2, hiển thị cảnh báo thay thế toàn bộ dữ liệu được sao lưu.
- Yêu cầu xác nhận trước `restoreBackupPayload`.
- Khi thất bại, giữ modal mở, hiển thị lỗi và cho phép chọn lại tệp.
- Không tải lại toàn bộ trang sau restore. Các provider và panel phải cập nhật qua sự kiện.
- Thông báo backup chứa thông tin cá nhân và nội dung ghi chú dạng JSON không mã hóa; không bao gồm nhạc cục bộ, timer đang chạy hoặc dữ liệu tạm của công cụ IT.

---

## 5. Cá nhân hóa và Home

### 5.1. Design token cho năm accent

Trong `tokens.json`, bổ sung object cấp cao `accents`. Giữ nguyên `themes`, `coursePalette`, `typography` và `radii` hiện tại. Tăng phiên bản token lên `1.1.0`.

```json
{
  "accents": {
    "blue": {
      "dark": { "primary": "#2563eb", "primaryForeground": "#ffffff", "primaryHover": "#1d4ed8", "ring": "#60a5fa", "accentText": "#93c5fd" },
      "light": { "primary": "#2563eb", "primaryForeground": "#ffffff", "primaryHover": "#1d4ed8", "ring": "#2563eb", "accentText": "#1d4ed8" }
    },
    "emerald": {
      "dark": { "primary": "#047857", "primaryForeground": "#ffffff", "primaryHover": "#065f46", "ring": "#34d399", "accentText": "#6ee7b7" },
      "light": { "primary": "#047857", "primaryForeground": "#ffffff", "primaryHover": "#065f46", "ring": "#047857", "accentText": "#065f46" }
    },
    "violet": {
      "dark": { "primary": "#7c3aed", "primaryForeground": "#ffffff", "primaryHover": "#6d28d9", "ring": "#a78bfa", "accentText": "#c4b5fd" },
      "light": { "primary": "#7c3aed", "primaryForeground": "#ffffff", "primaryHover": "#6d28d9", "ring": "#7c3aed", "accentText": "#6d28d9" }
    },
    "amber": {
      "dark": { "primary": "#b45309", "primaryForeground": "#ffffff", "primaryHover": "#92400e", "ring": "#fbbf24", "accentText": "#fcd34d" },
      "light": { "primary": "#b45309", "primaryForeground": "#ffffff", "primaryHover": "#92400e", "ring": "#b45309", "accentText": "#92400e" }
    },
    "rose": {
      "dark": { "primary": "#be123c", "primaryForeground": "#ffffff", "primaryHover": "#9f1239", "ring": "#fb7185", "accentText": "#fda4af" },
      "light": { "primary": "#be123c", "primaryForeground": "#ffffff", "primaryHover": "#9f1239", "ring": "#be123c", "accentText": "#9f1239" }
    }
  }
}
```

Tách `accentText` khỏi nền CTA để tránh sử dụng cùng một màu cho cả chữ trên nền tối và chữ trắng trên nút.

### 5.2. Ánh xạ CSS

Trong `src/app/globals.css`:

1. Giữ cơ chế Dark/Light hiện tại của `ThemeProvider` và Tailwind `dark:`.
2. Đồng bộ `document.documentElement.dataset.theme` với `ThemeMode` nếu repository chưa có thuộc tính này.
3. Gắn `document.documentElement.dataset.accent` với `AccentTheme` đã validate.
4. Khai báo đủ 10 selector `[data-theme='...'][data-accent='...']` sau các khai báo theme nền.
5. Mỗi selector gán đúng năm biến `--primary`, `--primary-fg`, `--primary-hover`, `--ring`, `--accent-text` theo bảng token.
6. Nếu CSS hiện tại dùng `--primary-foreground`, khai báo alias `--primary-foreground: var(--primary-fg)` trên cùng root để giữ tương thích.

Ví dụ cấu trúc bắt buộc:

```css
:root[data-theme='dark'][data-accent='blue'] {
  --primary: #2563eb;
  --primary-fg: #ffffff;
  --primary-hover: #1d4ed8;
  --ring: #60a5fa;
  --accent-text: #93c5fd;
}

:root[data-theme='light'][data-accent='blue'] {
  --primary: #2563eb;
  --primary-fg: #ffffff;
  --primary-hover: #1d4ed8;
  --ring: #2563eb;
  --accent-text: #1d4ed8;
}

:root[data-theme='dark'][data-accent='emerald'] {
  --primary: #047857;
  --primary-fg: #ffffff;
  --primary-hover: #065f46;
  --

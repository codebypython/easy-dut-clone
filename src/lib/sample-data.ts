import type {
  ExamItem,
  GpaSubject,
  ItNote,
  ItTask,
  UserProfile,
  YouTubePlaylistItem,
} from './types';

/**
 * Synthetic DUT registration data: 6 courses, 14 credits.
 * The first two courses share Monday, period 4, during weeks 1-15.
 * All other schedule slots are intentionally disjoint.
 */
export const SAMPLE_SCHEDULE_TSV: string = [
  [
    'STT',
    'Mã lớp học phần',
    'Tên học phần',
    'Số TC',
    'Giảng viên',
    'Thời khóa biểu',
    'Tuần học',
    'Trạng thái',
  ],
  [
    '1',
    '1023490.2510.21.11',
    'Kiểm thử phần mềm',
    '3',
    'Nguyễn Văn Minh',
    'Thứ 2, Tiết 2-4, Phòng A101',
    '1-15',
    'Đã đăng ký',
  ],
  [
    '2',
    '1023560.2510.21.12',
    'An toàn thông tin mạng',
    '3',
    'Trần Thị Hương',
    'Thứ 2, Tiết 4-6, Phòng B203',
    '1-15',
    'Đã đăng ký',
  ],
  [
    '3',
    '1023410.2510.21.11',
    'Công nghệ phần mềm',
    '3',
    'Lê Quốc Bảo',
    'Thứ 3, Tiết 1-3, Phòng A204',
    '1-15',
    'Đã đăng ký',
  ],
  [
    '4',
    '1023620.2510.21.13',
    'Trí tuệ nhân tạo',
    '2',
    'Phạm Hoàng Nam',
    'Thứ 4, Tiết 7-8, Phòng C301',
    '1-15',
    'Đã đăng ký',
  ],
  [
    '5',
    '1023680.2510.21.12',
    'Phát triển ứng dụng di động',
    '2',
    'Võ Thị Thu Hà',
    'Thứ 5, Tiết 3-4, Phòng B105',
    '1-15',
    'Đã đăng ký',
  ],
  [
    '6',
    '1023690.2510.21.11A',
    'Thực hành công nghệ phần mềm',
    '1',
    'Đặng Quang Huy',
    'Thứ 6, Tiết 7-9, Phòng H203',
    '1-10',
    'Đã đăng ký',
  ],
]
  .map((row) => row.join('\t'))
  .join('\n');

/** Format a local calendar date without converting it to UTC. */
function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/** Generate fresh dates on every call so sample countdowns remain live. */
export function getSampleExams(): ExamItem[] {
  const today = new Date();

  function daysFromToday(days: number): string {
    const date = new Date(today);
    date.setDate(date.getDate() + days);
    return formatLocalDate(date);
  }

  return [
    {
      id: 'sample-exam-01',
      name: 'Kiểm thử phần mềm',
      date: daysFromToday(5),
      start: '07:00',
      end: '08:30',
      room: 'A101',
    },
    {
      id: 'sample-exam-02',
      name: 'An toàn thông tin mạng',
      date: daysFromToday(8),
      start: '09:00',
      end: '10:30',
      room: 'B203',
    },
    {
      id: 'sample-exam-03',
      name: 'Công nghệ phần mềm',
      date: daysFromToday(12),
      start: '13:00',
      end: '14:30',
      room: 'A204',
    },
    {
      id: 'sample-exam-04',
      name: 'Trí tuệ nhân tạo',
      date: daysFromToday(18),
      start: '15:00',
      end: '16:30',
      room: 'C301',
    },
  ];
}

/**
 * Synthetic transcript containing 7 subjects across two semesters.
 * Physical education is excluded from GPA calculations.
 * Giải tích 2 is a three-credit improvement candidate with grade D.
 */
export const SAMPLE_GPA_SUBJECTS: GpaSubject[] = [
  {
    id: 'sample-gpa-01',
    code: '3190111',
    name: 'Giải tích 1',
    credits: 4,
    score10: 8.2,
    letter: 'B+',
    semester: 'HK1 2024-2025',
    included: true,
    isRetake: false,
    isProjected: false,
  },
  {
    id: 'sample-gpa-02',
    code: '1020010',
    name: 'Nhập môn lập trình',
    credits: 3,
    score10: 9.1,
    letter: 'A+',
    semester: 'HK1 2024-2025',
    included: true,
    isRetake: false,
    isProjected: false,
  },
  {
    id: 'sample-gpa-03',
    code: '3190211',
    name: 'Đại số tuyến tính',
    credits: 3,
    score10: 7.4,
    letter: 'B',
    semester: 'HK1 2024-2025',
    included: true,
    isRetake: false,
    isProjected: false,
  },
  {
    id: 'sample-gpa-04',
    code: '0130011',
    name: 'Giáo dục thể chất 1',
    credits: 1,
    score10: 9,
    letter: 'A',
    semester: 'HK1 2024-2025',
    included: false,
    isRetake: false,
    isProjected: false,
  },
  {
    id: 'sample-gpa-05',
    code: '3190121',
    name: 'Giải tích 2',
    credits: 4,
    score10: 4.5,
    letter: 'D',
    semester: 'HK2 2024-2025',
    included: true,
    isRetake: false,
    isProjected: false,
  },
  {
    id: 'sample-gpa-06',
    code: '1020040',
    name: 'Cấu trúc dữ liệu và giải thuật',
    credits: 3,
    score10: 8.8,
    letter: 'A',
    semester: 'HK2 2024-2025',
    included: true,
    isRetake: false,
    isProjected: false,
  },
  {
    id: 'sample-gpa-07',
    code: '1020050',
    name: 'Lập trình hướng đối tượng',
    credits: 3,
    score10: 7.9,
    letter: 'B+',
    semester: 'HK2 2024-2025',
    included: true,
    isRetake: false,
    isProjected: false,
  },
];

/** Generate TSV from the same records to prevent sample data drift. */
export const SAMPLE_GPA_TSV: string = [
  [
    'STT',
    'Mã học phần',
    'Tên học phần',
    'Số TC',
    'Điểm hệ 10',
    'Điểm chữ',
    'Học kỳ',
  ],
  ...SAMPLE_GPA_SUBJECTS.map((subject, index) => [
    String(index + 1),
    subject.code,
    subject.name,
    String(subject.credits),
    subject.score10 === null ? '' : subject.score10.toFixed(1),
    subject.letter ?? '',
    subject.semester ?? '',
  ]),
]
  .map((row) => row.join('\t'))
  .join('\n');

/**
 * Build a single-line JavaScript snippet for the browser's F12 console.
 * Only rendered table text is read. No data is sent over the network.
 * DevTools copy() is preferred, with the Clipboard API as a fallback.
 */
function buildTableCopyScript(
  hostname: string,
  tableMatcher: string,
  missingTableMessage: string,
): string {
  return [
    '(async()=>{',
    `if(location.hostname!==${JSON.stringify(hostname)}){`,
    `throw new Error(${JSON.stringify(`Vui lòng chạy đoạn mã trên ${hostname}.`)});`,
    '}',
    String.raw`const clean=s=>String(s??'').replace(/[\t\r\n\u00a0]+/g,' ').replace(/\s+/g,' ').trim();`,
    String.raw`const norm=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase();`,
    'const tables=Array.from(document.querySelectorAll("table"));',
    'const candidates=tables.map(table=>{',
    'const rows=Array.from(table.rows).map(row=>Array.from(row.cells).map(cell=>{',
    'const clone=cell.cloneNode(true);',
    'clone.querySelectorAll("table,script,style").forEach(node=>node.remove());',
    'clone.querySelectorAll("br").forEach(node=>node.replaceWith("; "));',
    'return clean(clone.textContent);',
    '})).filter(row=>row.some(Boolean));',
    'const header=rows.slice(0,12).map(row=>norm(row.join(" "))).join(" ");',
    'return {rows,header};',
    '});',
    `const matches=candidates.filter(({header})=>${tableMatcher});`,
    'matches.sort((a,b)=>b.rows.length-a.rows.length);',
    'const result=matches[0];',
    `if(!result){throw new Error(${JSON.stringify(missingTableMessage)});}`,
    String.raw`const tsv=result.rows.map(row=>row.join('\t')).join('\n');`,
    'if(!tsv){throw new Error("Bảng dữ liệu trống.");}',
    'if(typeof copy==="function"){copy(tsv);}',
    'else if(navigator.clipboard&&navigator.clipboard.writeText){',
    'try{await navigator.clipboard.writeText(tsv);}',
    'catch{console.log(tsv);throw new Error("Không thể truy cập clipboard. Hãy sao chép nội dung TSV đã in trong Console.");}',
    '}else{console.log(tsv);throw new Error("Clipboard không khả dụng. Hãy sao chép nội dung TSV đã in trong Console.");}',
    'console.log("Đã sao chép "+result.rows.length+" dòng TSV. Hãy dán vào Easy DUT.");',
    '})().catch(error=>console.error(error.message));',
  ].join('');
}

/** Copy the course registration table from dk.dut.udn.vn. */
export const DKHP_CONSOLE_SCRIPT: string = buildTableCopyScript(
  'dk.dut.udn.vn',
  'header.includes("ma lop hoc phan")',
  'Không tìm thấy bảng có tiêu đề Mã lớp học phần. Hãy mở trang đăng ký học phần và thử lại.',
);

/** Copy the academic transcript table from sv.dut.udn.vn. */
export const SV_GRADE_CONSOLE_SCRIPT: string = buildTableCopyScript(
  'sv.dut.udn.vn',
  [
    '(',
    'header.includes("ten hoc phan")||',
    'header.includes("ten mon hoc")||',
    'header.includes("ma hoc phan")||',
    'header.includes("ma hp")',
    ')&&(',
    'header.includes("diem")||',
    'header.includes("he 10")||',
    'header.includes("he 4")',
    ')&&(',
    'header.includes("tin chi")||',
    'header.includes("so tc")||',
    'header.includes("stc")||',
    String.raw`/\btc\b/.test(header)`,
    ')',
  ].join(''),
  'Không tìm thấy bảng điểm học tập. Hãy mở trang kết quả học tập và thử lại.',
);

/** Study music presets using YouTube privacy-enhanced embeds. */
export const CURATED_YOUTUBE_PLAYLISTS: YouTubePlaylistItem[] = [
  {
    id: 'curated-lofi-girl',
    title: 'Lofi Girl Beats',
    url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
    embedUrl: 'https://www.youtube-nocookie.com/embed/jfKfPfyJRdk',
    kind: 'video',
  },
  {
    id: 'curated-synthwave-study',
    title: 'Synthwave Study',
    url: 'https://www.youtube.com/watch?v=4xDzrJKXOOY',
    embedUrl: 'https://www.youtube-nocookie.com/embed/4xDzrJKXOOY',
    kind: 'video',
  },
  {
    id: 'curated-rainy-jazz',
    title: 'Rainy Jazz Coding',
    url: 'https://www.youtube.com/watch?v=DSGyEsJ17cI',
    embedUrl: 'https://www.youtube-nocookie.com/embed/DSGyEsJ17cI',
    kind: 'video',
  },
  {
    id: 'curated-deep-focus',
    title: 'Deep Focus Ambient',
    url: 'https://www.youtube.com/watch?v=1ZYbU82GVz4',
    embedUrl: 'https://www.youtube-nocookie.com/embed/1ZYbU82GVz4',
    kind: 'video',
  },
];

/**
 * Generate five DUT IT deadlines relative to the current local date.
 * Course codes match the corresponding sample schedule registrations.
 */
export function getSampleItTasks(): ItTask[] {
  const today = new Date();

  function deadlineFromToday(days: number): string {
    const deadline = new Date(today);
    deadline.setDate(deadline.getDate() + days);
    deadline.setHours(23, 59, 0, 0);
    return deadline.toISOString();
  }

  return [
    {
      id: 'sample-it-task-01',
      title: 'Nộp Lab 03 - Unit Testing với Jest',
      courseCode: '1023490.2510.21.11',
      deadlineIso: deadlineFromToday(1),
      priority: 'high',
      status: 'doing',
      notes:
        'Hoàn thành ít nhất 15 test case cho chức năng tính điểm GPA. Kiểm tra các giá trị biên, xuất báo cáo coverage và nộp mã nguồn lên LMS.',
    },
    {
      id: 'sample-it-task-02',
      title: 'Hoàn thiện tài liệu đặc tả yêu cầu SRS',
      courseCode: '1023410.2510.21.11',
      deadlineIso: deadlineFromToday(3),
      priority: 'high',
      status: 'doing',
      notes:
        'Cập nhật Use Case Diagram, mô tả luồng đăng ký học phần và bổ sung yêu cầu phi chức năng. Tổng hợp góp ý của nhóm trước khi xuất PDF.',
    },
    {
      id: 'sample-it-task-03',
      title: 'Bài tập lớn AI - Tìm đường bằng thuật toán A*',
      courseCode: '1023620.2510.21.13',
      deadlineIso: deadlineFromToday(6),
      priority: 'medium',
      status: 'todo',
      notes:
        'Cài đặt A* trên bản đồ dạng lưới, sử dụng khoảng cách Manhattan và so sánh số nút đã duyệt với BFS trên 3 bộ dữ liệu.',
    },
    {
      id: 'sample-it-task-04',
      title: 'Demo ứng dụng quản lý thời khóa biểu trên di động',
      courseCode: '1023680.2510.21.12',
      deadlineIso: deadlineFromToday(10),
      priority: 'medium',
      status: 'todo',
      notes:
        'Hoàn thiện màn hình lịch tuần, lưu dữ liệu cục bộ và chức năng nhắc giờ học. Chuẩn bị bản APK cùng video demo dài 3 phút.',
    },
    {
      id: 'sample-it-task-05',
      title: 'Bổ sung báo cáo thực hành thiết kế cơ sở dữ liệu',
      courseCode: '1023690.2510.21.11A',
      deadlineIso: deadlineFromToday(-2),
      priority: 'low',
      status: 'todo',
      notes:
        'Đã hoàn thành sơ đồ ERD nhưng còn thiếu truy vấn thống kê tín chỉ và ảnh chụp kết quả. Liên hệ giảng viên để xin nộp bổ sung.',
    },
  ];
}

/** Markdown notes for the sample DUT IT workspace. */
export const SAMPLE_IT_NOTES: ItNote[] = [
  {
    id: 'sample-it-note-01',
    title: 'Unit Testing - Kiểm thử hàm tính GPA',
    courseCode: '1023490.2510.21.11',
    content: [
      '# Kiểm thử đơn vị với Jest',
      '',
      '## Mục tiêu Lab 03',
      '',
      'Kiểm tra hàm tính GPA hệ 4 theo trung bình có trọng số tín chỉ.',
      '',
      '**Công thức:** GPA = Tổng (điểm hệ 4 × số tín chỉ) / Tổng số tín chỉ.',
      '',
      '## Hàm cần kiểm thử',
      '',
      '```typescript',
      'type Subject = { grade: number; credits: number };',
      '',
      'function calculateGpa(subjects: Subject[]): number {',
      '  const credits = subjects.reduce((sum, s) => sum + s.credits, 0);',
      '  if (credits === 0) return 0;',
      '',
      '  const points = subjects.reduce(',
      '    (sum, s) => sum + s.grade * s.credits,',
      '    0,',
      '  );',
      '',
      '  return points / credits;',
      '}',
      '```',
      '',
      '## Test case mẫu',
      '',
      '```typescript',
      "test('tính GPA theo trọng số tín chỉ', () => {",
      '  const subjects = [',
      '    { grade: 4, credits: 3 },',
      '    { grade: 3, credits: 2 },',
      '  ];',
      '',
      '  expect(calculateGpa(subjects)).toBeCloseTo(3.6);',
      '});',
      '```',
      '',
      '## Checklist',
      '',
      '- [x] Cấu hình Jest và TypeScript',
      '- [x] Kiểm thử danh sách học phần rỗng',
      '- [x] Kiểm thử các học phần có số tín chỉ khác nhau',
      '- [ ] Bổ sung trường hợp điểm F và điểm tối đa',
      '- [ ] Chạy `npm test -- --coverage` và lưu báo cáo',
    ].join('\n'),
    updatedAt: '2025-09-15T08:30:00.000Z',
  },
  {
    id: 'sample-it-note-02',
    title: 'SQL - Thống kê tín chỉ đăng ký theo sinh viên',
    courseCode: '1023690.2510.21.11A',
    content: [
      '# Thực hành thiết kế cơ sở dữ liệu',
      '',
      '## Mô hình dữ liệu',
      '',
      '- `students`: thông tin sinh viên.',
      '- `courses`: danh mục học phần và số tín chỉ.',
      '- `enrollments`: liên kết sinh viên với học phần theo học kỳ.',
      '',
      '## Truy vấn thống kê tín chỉ',
      '',
      'Sử dụng `LEFT JOIN` để giữ lại cả sinh viên chưa đăng ký học phần.',
      '',
      '```sql',
      'SELECT',
      '  s.student_id,',
      '  s.full_name,',
      '  COUNT(e.course_id) AS course_count,',
      '  COALESCE(SUM(c.credits), 0) AS total_credits',
      'FROM students AS s',
      'LEFT JOIN enrollments AS e',
      '  ON e.student_id = s.student_id',
      "  AND e.semester = 'HK1 2025-2026'",
      "  AND e.status = 'registered'",
      'LEFT JOIN courses AS c',
      '  ON c.course_id = e.course_id',
      'GROUP BY s.student_id, s.full_name',
      'ORDER BY total_credits DESC, s.student_id;',
      '```',
      '',
      '## Lưu ý khi viết báo cáo',
      '',
      '> Đặt điều kiện học kỳ trong mệnh đề ON để không loại bỏ sinh viên chưa đăng ký.',
      '',
      '## Checklist',
      '',
      '- [x] Hoàn thành sơ đồ ERD',
      '- [x] Xác định khóa chính và khóa ngoại',
      '- [ ] Kiểm tra trường hợp sinh viên có 0 tín chỉ',
      '- [ ] Chụp kết quả truy vấn và bổ sung vào báo cáo PDF',
    ].join('\n'),
    updatedAt: '2025-09-16T13:45:00.000Z',
  },
  {
    id: 'sample-it-note-03',
    title: 'Trí tuệ nhân tạo - A* và khoảng cách Manhattan',
    courseCode: '1023620.2510.21.13',
    content: [
      '# Thuật toán tìm đường A*',
      '',
      '## Hàm đánh giá',
      '',
      '**f(n) = g(n) + h(n)**',
      '',
      '- `g(n)`: chi phí thực tế từ điểm xuất phát đến nút hiện tại.',
      '- `h(n)`: chi phí ước lượng từ nút hiện tại đến đích.',
      '- `f(n)`: tổng chi phí ước lượng của đường đi qua nút hiện tại.',
      '',
      '## Cài đặt heuristic bằng TypeScript',
      '',
      '```typescript',
      'type Point = { x: number; y: number };',
      '',
      'function manhattan(a: Point, b: Point): number {',
      '  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);',
      '}',
      '',
      'function estimateCost(',
      '  current: Point,',
      '  goal: Point,',
      '  costFromStart: number,',
      '): number {',
      '  return costFromStart + manhattan(current, goal);',
      '}',
      '```',
      '',
      '## Điều kiện áp dụng',
      '',
      'Khoảng cách Manhattan phù hợp với lưới cho phép di chuyển theo 4 hướng, mỗi bước có chi phí bằng 1.',
      '',
      'Khi so sánh với BFS, cần sử dụng cùng bản đồ, điểm xuất phát và điểm đích.',
      '',
      '## Checklist bài tập lớn',
      '',
      '- [x] Đọc tài liệu về tìm kiếm có thông tin',
      '- [x] Cài đặt hàm Manhattan',
      '- [ ] Cài đặt hàng đợi ưu tiên cho A*',
      '- [ ] Xử lý trường hợp không tồn tại đường đi',
      '- [ ] So sánh độ dài đường đi và số nút đã duyệt với BFS',
    ].join('\n'),
    updatedAt: '2025-09-17T15:20:00.000Z',
  },
];

/** Synthetic student profile for the sample DUT workspace. */
export const SAMPLE_PROFILE: UserProfile = {
  displayName: 'Nguyễn Minh Anh',
  studentId: '102210123',
  className: '21TCLC_DT3',
  semesterGoal:
    'Đạt GPA học kỳ từ 3.6/4.0, hoàn thành đúng hạn các đồ án và duy trì ít nhất 4 phiên Pomodoro mỗi ngày.',
};

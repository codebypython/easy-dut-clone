# Đánh giá `docs/IMPLEMENTATION_PLAN.md`

## 1. Điểm đạt (Verified Strengths)

- Giữ nguyên `BackupPayload` v1 và các domain type hiện có; `BackupPayloadV2` có discriminant riêng, cho phép phân biệt chính xác dữ liệu được restore.
- Quy định rõ import v1 chỉ ghi ba miền học tập và giữ nguyên các miền mới; import v2 thiếu trường phải bị từ chối toàn bộ.
- Có validator cho dữ liệu không tin cậy, giới hạn độ dài một số trường, yêu cầu số nguyên an toàn cho bộ đếm Pomodoro và không chấp nhận kiểu dữ liệu thay thế như chuỗi cho boolean.
- Quy định không merge đệ quy object không tin cậy, không ép kiểu trực tiếp sang domain type và validate trước khi ghi.
- Có rollback bù trừ khi ghi nhiều storage key, đồng thời nêu rõ `localStorage` không cung cấp transaction ACID giữa các tab.
- Quy định chỉ tải YouTube embed sau thao tác rõ ràng của người dùng; không tải, trích xuất hay chuyển đổi âm thanh YouTube.
- Quy định Markdown không thực thi HTML, và phân công renderer từ Markdown AST thay vì dựa vào HTML renderer.
- Có chủ đích xử lý sự kiện cùng tab/khác tab, tránh phát sự kiện restore hai lần và tránh khởi tạo lại audio engine khi chỉ đổi volume hoặc playlist.
- Có yêu cầu kiểm thử cho storage, backup, audio, YouTube, IT tools và token; đồng thời nêu rõ các trường hợp lỗi, rollback và dữ liệu không hợp lệ.
- Nêu rõ giới hạn dữ liệu cục bộ, không tải byte nhạc vào `localStorage`/backup, không đồng bộ qua máy chủ và không cam kết phát nhạc sau khi tải lại tài liệu.

## 2. Lỗ hổng & Rủi ro kỹ thuật cần vá ngay (Critical / High Findings)

### Critical

#### C1. Backup v1 có nguy cơ bị mất tương thích ngay cả khi giữ nguyên `BackupPayload`

Kế hoạch yêu cầu giữ nguyên `BackupPayload` và `parseAndValidateBackup(rawJson): SupportedBackupPayload`, nhưng chưa yêu cầu hồi quy kiểm thử với fixture v1 thực tế hiện có. `createBackupPayload()` đổi kiểu trả về sang `BackupPayloadV2`; nếu consumer hoặc test cũ giả định `BackupPayload`, có thể phát sinh lỗi compile hoặc thay đổi hành vi.

**Bắt buộc vá:** giữ các test v1 hiện có và thêm fixture v1 nguyên bản để kiểm tra parse, preview, restore, rollback khi lỗi và bảo toàn các key mới trên trình duyệt đã cá nhân hóa. Xác nhận `BackupPayload` vẫn có đúng `version: 1` cùng cấu trúc hiện tại; v1 không được nâng cấp âm thầm thành v2. Chạy toàn bộ test hiện có trước và sau thay đổi.

#### C2. SSR/hydration chưa xác định rõ chiến lược khởi tạo cho `localStorage`, `AudioContext` và `HTMLAudioElement`

Kế hoạch nói các browser API phải an toàn khi SSR/hydration, nhưng chưa đưa ra hợp đồng cụ thể cho `ThemeProvider`, `MusicProvider` hoặc `MiniPlayer`. Đọc `localStorage`, tạo `AudioContext`/`HTMLAudioElement`, hoặc phụ thuộc vào `window` trong render có thể làm build SSR lỗi, hydration mismatch hoặc khởi tạo tài nguyên trước tương tác người dùng. `suppressHydrationWarning` trên `<html>` không sửa mismatch trong cây React.

**Bắt buộc vá:** render server và render hydration đầu tiên phải dùng state xác định, không truy cập browser API khi render. Chỉ hydrate dữ liệu trong effect phía client; không ghi fallback ngược vào storage khi chưa hydrate. Gắn `data-theme` và `data-accent` sau khi đọc giá trị đã validate, đồng thời có giá trị mặc định ổn định trên server để tránh flash/mismatch. Chỉ khởi tạo `AudioContext` hoặc `HTMLAudioElement` trong client lifecycle và theo chính sách tương tác bên dưới.

#### C3. YouTube URL allowlist và bảo vệ URL injection chưa đủ đặc tả

`YoutubePlaylist.url` được validate bằng `parseYoutubeUrl`, nhưng kế hoạch không nêu allowlist chính xác của hostname, dạng URL được chấp nhận, xử lý URL userinfo/port hay quy tắc tạo `youtube-nocookie.com` embed. Việc chuẩn hóa URL hoặc gán trực tiếp giá trị do người dùng/backup cung cấp vào `src` có thể dẫn đến URL injection hoặc nhúng host ngoài dự kiến.

**Bắt buộc vá:** chỉ chấp nhận HTTPS từ allowlist hostname YouTube được nêu rõ; kiểm tra cấu trúc bằng `URL`, lấy video ID theo từng dạng URL được hỗ trợ, loại bỏ credentials, port bất thường, query/fragment không được phép và từ chối mọi host gần giống. `parseYoutubeUrl` phải trả dữ liệu đã chuẩn hóa; chỉ dựng iframe URL từ video ID đã validate theo dạng cố định trên `www.youtube-nocookie.com`, không dùng URL tùy ý từ backup làm `iframe.src`. Thêm test cho `javascript:`, `data:`, `youtube.com.attacker.example`, userinfo, port, ID sai định dạng và URL rút gọn không hợp lệ.

#### C4. Markdown AST rendering chưa khóa grammar và biên an toàn XSS

Kế hoạch chỉ tham chiếu cú pháp tại mục 8.4, nhưng phần nội dung được cung cấp không xác định AST node, quy tắc URL của link hay cách render text/code. Chỉ nói “không thực thi HTML” chưa đủ nếu implementation đưa nội dung vào `dangerouslySetInnerHTML`, tạo URL tùy ý hoặc cho phép node/attribute không được kiểm soát.

**Bắt buộc vá:** AST phải được tạo bằng parser giới hạn cú pháp, renderer chỉ dùng React text node và các component cho node được allowlist; không dùng `dangerouslySetInnerHTML`. Link chỉ cho phép protocol an toàn như `https:`/`http:` (và `mailto:` nếu có nhu cầu), từ chối `javascript:`, `data:` và URL dạng protocol-relative. Không render HTML thô; escape nội dung code/text bằng cơ chế React. Thêm test payload XSS trong heading, link, code và HTML thô.

### High

#### H1. JSON, JWT và Regex DoS chưa có giới hạn tài nguyên bắt buộc

Validator có giới hạn một số trường, nhưng chưa có giới hạn kích thước tổng thể cho JSON/storage payload, độ sâu object, số phần tử collection hoặc thời gian/độ dài xử lý JWT. Regex được tách sang `src/lib/regex.worker.ts`, nhưng Worker riêng không ngăn biểu thức catastrophic backtracking chiếm CPU; thiếu timeout, hủy Worker và giới hạn đầu vào.

**Bắt buộc vá:** giới hạn byte/ký tự đầu vào trước `JSON.parse`, độ sâu/số phần tử và tổng kích thước backup; từ chối payload vượt giới hạn trước khi restore. JWT chỉ decode cục bộ, giới hạn độ dài token và payload, kiểm tra segment/base64url, không tuyên bố xác thực chữ ký. Regex phải có giới hạn pattern/input, timeout cứng bằng terminate Worker, xử lý lỗi/timeout rõ ràng và cho phép hủy tác vụ cũ; không chạy Regex do người dùng nhập trên UI thread.

#### H2. Rò rỉ object URL và tài nguyên audio khi bỏ track hoặc unmount

Kế hoạch yêu cầu `URL.createObjectURL`/thu hồi URL trong `BackupModal`, nhưng không quy định vòng đời URL cho file nhạc cục bộ trong `MusicProvider` hoặc `local-player-controls.tsx`. Xóa track, đổi file hoặc unmount có thể giữ object URL và tài nguyên media. Tương tự, `AudioContext` có thể còn sống sau unmount/không dùng.

**Bắt buộc vá:** thu hồi URL của track khi track bị xóa/thay thế và khi provider unmount; dừng `HTMLAudioElement`, xóa `src` và gọi `load()` khi giải phóng. Không thu hồi URL đang được audio element sử dụng trước khi dừng playback. Quản lý một `AudioContext` theo provider, đóng khi provider thực sự unmount; không tạo lại theo từng render hoặc mỗi lần đổi volume.

#### H3. Web Audio autoplay và lifecycle chưa có quy tắc resume/close rõ ràng

Có nhắc quản lý vòng đời trong `src/lib/ambient-audio.ts`, nhưng không nêu cách xử lý `AudioContext` ở trạng thái `suspended` do autoplay policy, cũng không xác định thao tác người dùng nào được phép resume. Dễ dẫn tới giao diện báo đang phát nhưng không có âm thanh, hoặc tạo nhiều context khi người dùng nhấn liên tục.

**Bắt buộc vá:** chỉ gọi `AudioContext.resume()` gắn trực tiếp với thao tác người dùng; phản ánh trạng thái `suspended`/lỗi trong UI, không tự resume trong effect. Chặn khởi tạo/resume trùng, xử lý promise rejection và đóng context bằng `close()` khi giải phóng. Test trạng thái autoplay bị chặn, resume thành công/thất bại, unmount và khởi tạo lặp.

#### H4. Kiểm tra WCAG AA cho `[data-accent]` còn thiếu

Các token quy định màu nhưng `tokens.test.ts` chỉ được mô tả là kiểm tra parity, đủ năm accent và hai mode; chưa bắt buộc đo contrast. `primaryForeground` trắng trên CTA cần kiểm tra với mọi màu, còn `accentText`, màu `ring` và trạng thái hover cần được xét trên nền thực tế. Trạng thái focus không nên chỉ dựa vào màu nếu không đủ nhận biết.

**Bắt buộc vá:** thêm test tự động contrast cho chữ thường đạt tối thiểu 4.5:1, chữ lớn đạt 3:1 và thành phần giao diện/focus indicator đạt 3:1 theo WCAG AA. Kiểm tra đủ 10 tổ hợp `[data-theme][data-accent]`, trạng thái normal/hover/focus và nền mà token thực sự được dùng trên. Nếu màu không đạt, sửa token thay vì ngoại lệ trong component. Không chỉ kiểm tra màu token tồn tại.

#### H5. Layout mobile 390x844 và MiniPlayer chưa có yêu cầu nghiệm thu đo được

Kế hoạch có dock cố định nhưng không yêu cầu header 5 mục điều hướng hoạt động ở viewport nhỏ, cũng không quy định vùng nội dung tránh dock. Dock có thể che nút thao tác cuối trang, footer, nội dung modal hoặc controls trên trang Focus.

**Bắt buộc vá:** thêm kiểm thử/QA tại 390x844 (kèm viewport có safe area) cho header 5 mục: không chồng lấn, không làm mất mục; dùng chuyển sang menu hoặc vùng cuộn ngang có chỉ báo và bàn phím hỗ trợ. `MiniPlayer` phải có kích thước mobile giới hạn và không che nút/footer; dành `padding-bottom` cho nội dung theo chiều cao dock cộng safe-area inset, đồng thời ẩn/thu gọn dock khi cần. Kiểm tra focus order, zoom và nội dung cuộn đến cuối trang.

#### H6. Mười một key trong backup nhưng mô tả “tám miền bổ sung” dễ gây sai lệch triển khai

Ma trận nêu backup v2 ghi đầy đủ 11 key, còn quy trình parse gọi tám miền bổ sung bên cạnh `schedule`, `gpa`, `exams`; `theme` đã là key hiện có nhưng phần giải thích “tám miền bổ sung” có thể khiến nhóm triển khai hiểu sai phạm vi key mới hoặc restore. `savePersonalization` chỉ ghi ba key, còn rollback cần hoạt động chính xác khi key trước đó không tồn tại.

**Bắt buộc vá:** ghi rõ danh sách key đầy đủ của v2 là `schedule`, `gpa`, `exams`, `theme`, `accent`, `profile`, `homeWidgets`, `pomodoro`, `music`, `itTasks`, `itNotes`; xác định `theme` là miền hiện có, không tính là key mới. Test restore v1 và v2 theo danh sách key thực sự ghi, bao gồm lỗi `setItem` giữa chừng và lỗi rollback.

## 3. Quyết định chốt cuối (Final Approved Spec Adjustments)

**Chưa phê duyệt triển khai theo nguyên trạng.** Domain (`huynhhao/gpt-6.3-astra`) và UI (`xpiki-claude/claude-sonnet-5`) MUST follow các điều chỉnh sau trước khi bắt đầu thực hiện song song:

1. **Khóa hợp đồng backup:** `BackupPayload` v1 giữ nguyên cấu trúc và discriminant. `parseAndValidateBackup` phải giữ nguyên version parsed; v1 chỉ restore ba miền học tập, không ghi đè `theme` hoặc các miền cá nhân hóa. Bổ sung và giữ nguyên test fixture v1 hiện có; v2 kiểm tra đủ 11 key và từ chối toàn bộ nếu thiếu/sai miền.
2. **Khóa biên bảo mật:** `parseYoutubeUrl` chỉ nhận URL HTTPS theo hostname allowlist được ghi rõ, trả video ID đã validate và chỉ dựng embed URL cố định từ `www.youtube-nocookie.com`. Markdown render bằng AST allowlist và React node, tuyệt đối không dùng `dangerouslySetInnerHTML`. JSON/JWT/Regex phải có giới hạn kích thước, độ phức tạp hoặc thời gian xử lý; Regex timeout bằng cách terminate Worker.
3. **Khóa SSR/hydration:** không đọc `localStorage`, tạo `AudioContext` hoặc `HTMLAudioElement` trong render/SSR. Hydrate trong client effect với state ban đầu xác định; không ghi fallback trước khi hydration hoàn tất. `data-accent` chỉ nhận `AccentTheme` đã validate và phải có fallback ổn định.
4. **Khóa audio lifecycle:** `AudioContext.resume()` chỉ thực hiện từ thao tác người dùng; thể hiện trạng thái bị autoplay policy chặn. Đóng context bằng `close()` khi giải phóng. Thu hồi object URL cho track khi xóa/thay thế/unmount sau khi dừng audio; dọn `HTMLAudioElement` đúng vòng đời.
5. **Khóa mobile và accessibility:** nghiệm thu tại 390x844; header 5 mục phải dùng menu hoặc cuộn ngang có thể truy cập, không chồng lấn. `MiniPlayer` không được che nội dung, nút cuối trang hoặc footer; dành khoảng trống và xử lý safe area. `tokens.test.ts` phải kiểm tra WCAG AA contrast cho cả 10 tổ hợp Dark/Light `[data-accent]`, không chỉ parity.
6. **Khóa thứ tự tích hợp:** Domain công bố type guard, validator, chữ ký export và test backup/security trước khi UI tiêu thụ; UI không tự suy diễn URL, schema hoặc trạng thái hydration. Chạy typecheck, toàn bộ regression test v1/v2, SSR/hydration test và kiểm tra mobile/contrast trước khi merge.

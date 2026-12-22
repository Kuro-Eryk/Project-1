# Spider Web — bản full HTML/CSS/JavaScript thuần + Supabase

Spider Web giúp sinh viên quản lý đồ án, gắn minh chứng và xem mạng nhện 6 kỹ năng. Bản full mở thêm landing giới thiệu, đồ án Công khai/Riêng tư, hồ sơ công khai, mời thành viên/giảng viên, chấm minh chứng có tên, đánh giá tổng thể của giảng viên, bình luận ẩn danh về một người và portfolio chia sẻ bằng một link.

Không dùng React, Vue, Vite, framework, thư viện giao diện, thư viện biểu đồ hay bước build. Mạng nhện vẽ bằng SVG thuần. Dữ liệu tài khoản, đồ án và đánh giá chỉ lưu trên Supabase; code tự viết không lưu dữ liệu/demo ở trình duyệt. Supabase Auth được phép giữ phiên đăng nhập theo mặc định để reload không bị đăng xuất.

## Trạng thái bản đang chạy (22/12/2026)

- Web: https://project-1-cyan-alpha.vercel.app/ (Vercel, web tĩnh, `vercel.json` tắt build).
- Supabase project `spider-web` (Singapore), schema đã chạy đủ 10 bảng, `js/config.js` đã điền URL + anon/publishable key.
- Đã test live: đăng ký/đăng nhập, hồ sơ, thêm đồ án Công khai + Hoàn chỉnh (database chặn chọn dưới 2 kỹ năng), khách chưa đăng nhập đọc đồ án công khai, mời/chấp nhận thành viên và giảng viên, thành viên + giảng viên chấm minh chứng (bảng chấm hiện tên), admin duyệt giảng viên, bình luận ẩn danh, portfolio công khai, thông báo trong web.
- Edge Function `send-invite-email` đã deploy nhưng chưa đặt secrets Resend (`RESEND_API_KEY`, `INVITE_FROM_EMAIL`, `APP_URL`) nên chưa gửi email thật; thông báo trong web hoạt động độc lập.
- Confirm email đang tắt trong giai đoạn demo/test của nhóm; khi mở cho người dùng thật phải bật lại (xem mục Confirm email bên dưới).

## Giao diện

Giao diện dùng hệ màu Midnight Indigo + Electric Violet + Mint có kỷ luật: sáng là nền oải hương nhạt `#f3f1fb`, thẻ trắng và mực chàm đêm `#1b1836`; tối là bốn lớp chàm đêm từ `#0d0b1e`. Violet `#6d28d9` dành cho hành động chính và sợi mạng nhện, mint cho chấm điểm/Hoàn chỉnh/thành công, indigo cho Công khai/thông tin, amber cho Nháp và trung tính cho Riêng tư. Sidebar điều hướng, dashboard tập trung vào mạng nhện kỹ năng, form đồ án chia thành bốn nhóm và bố cục responsive. Phần redesign chỉ thay đổi HTML trình bày, CSS và các tương tác điều hướng/hiển thị; công thức kỹ năng, schema Supabase và các quy tắc nghiệp vụ được giữ nguyên.

## Cấu trúc file

- `index.html` — landing, đăng ký/đăng nhập/quên mật khẩu, màn nội bộ, quản trị giảng viên, thông báo, hồ sơ công khai, chi tiết đồ án, portfolio và hộp hỏi bình luận ẩn danh.
- `css/style.css` — giao diện sáng/tối, landing, hiệu ứng chuyển màn bằng `@keyframes`, hover nút.
- `js/config.js` — điền Supabase URL + anon/publishable key. Bản đang chạy đã điền project `spider-web`.
- `js/skill.js` — luật mạng nhện và công thức điểm minh chứng có trọng số.
- `js/chart.js` — vẽ mạng nhện bằng SVG thuần.
- `js/app.js` — đăng nhập, điều hướng bằng hash, Tổng quan, Đồ án, Thêm/sửa đồ án, Hồ sơ.
- `js/full.js` — hồ sơ công khai, tìm hồ sơ, lời mời, chấm minh chứng, đánh giá giảng viên, bình luận ẩn danh, portfolio, thông báo, quản trị giảng viên và gọi Edge Function gửi email.
- `supabase/schema.sql` — bảng dữ liệu, trigger kiểm tra, RLS, RPC quản trị, RPC thông báo và trigger tạo thông báo.
- `supabase/config.toml` — cấu hình Supabase CLI; Edge Function yêu cầu JWT hợp lệ.
- `supabase/functions/send-invite-email/index.ts` — Edge Function gửi email lời mời qua Resend; secret chỉ nằm ở môi trường server.

## Cách chạy lần đầu

1. Tạo project trên [supabase.com](https://supabase.com).
2. Mở **SQL Editor**, dán toàn bộ `supabase/schema.sql`, bấm **Run**. Sau đó chạy lại nguyên file lần thứ hai để kiểm tra migration có thể chạy lặp.
4. Vào **Project Settings > API**, copy **Project URL** và **anon/publishable key**.
5. Điền hai giá trị đó vào `js/config.js`.
6. Mở `index.html` bằng Live Server, hoặc deploy tĩnh lên Vercel bằng cách import thư mục này, không cần build command.
7. Đăng ký tài khoản sinh viên mới: danh sách đồ án trống, mạng nhện bằng 0, không có dữ liệu mẫu.
8. Tạo tài khoản quản trị đầu tiên theo mục **Đặt quản trị viên đầu tiên** bên dưới.

Web tĩnh không có bước build nên không dùng biến môi trường kiểu `VITE_...`. Anon/publishable key là key công khai và điền thẳng vào `js/config.js` khi deploy; dữ liệu được bảo vệ bằng RLS/RPC. Tuyệt đối không đưa `service_role`/secret key vào trình duyệt hoặc file zip.

## Nâng cấp từ bản tuần 3

- Giữ nguyên project Supabase cũ, chạy lại toàn bộ `supabase/schema.sql` bản full trong SQL Editor.
- Schema dùng `ADD COLUMN IF NOT EXISTS`, bỏ policy/trigger cũ trước khi tạo lại và không xóa đồ án tuần 3.
- Đồ án cũ mặc định **Riêng tư** sau nâng cấp. Chủ đồ án phải chuyển sang **Công khai** thì đồ án Hoàn chỉnh mới tính mạng nhện và hiện trên hồ sơ công khai.
- Minh chứng cũ được cấp `id` ổn định tự động để thành viên/giảng viên chấm đúng từng minh chứng.
- Đồ án tuần 3 chỉ có 1 kỹ năng vẫn còn trong dữ liệu, nhưng khi sửa/lưu lại ở bản full phải chọn đủ **2–3 kỹ năng**.

## Hai chỗ hay kẹt khi demo

### Confirm email

Khi triển khai web công khai, **bắt buộc bật Confirm email** trong **Authentication > Providers > Email**. Nếu tắt, Supabase có thể tự xác nhận email; người không sở hữu một địa chỉ email được mời vẫn có thể đăng ký bằng địa chỉ đó nếu chưa có tài khoản, rồi chấp nhận lời mời vì RPC chỉ so sánh email trong JWT với email được mời. Thêm điều kiện SQL không thay thế được việc xác nhận quyền sở hữu email.

Chỉ được tắt Confirm email trong môi trường demo riêng, không công khai, và chỉ dùng tài khoản kiểm thử do nhóm kiểm soát. Không triển khai bản demo đó cho người dùng thật. Khi bật Confirm email, đăng ký xong chưa có phiên đăng nhập; Spider Web ở lại màn đăng nhập và yêu cầu kiểm tra email xác nhận trước.

### Quên mật khẩu và Redirect URL

Vào **Authentication > URL Configuration** trong Supabase và thêm Redirect URL cho mọi địa chỉ chạy web, ví dụ:

- `http://localhost:5500`
- `http://127.0.0.1:5500`
- domain Vercel thật của bạn, ví dụ `https://spider-web-cua-ban.vercel.app`

Nếu thiếu Redirect URL, link đặt lại mật khẩu trong email sẽ không quay về đúng web. Khi quay về đúng, Spider Web hiện ô **Mật khẩu mới** và nút **Đặt mật khẩu mới**.

## Điều hướng và link trực tiếp

Spider Web dùng hash link để chạy tốt trên hosting tĩnh Vercel:

- `#/` — landing giới thiệu cho khách.
- `#/login` — đăng nhập.
- `#/register` — đăng ký.
- `#/profile/<user-id>` — hồ sơ công khai của sinh viên.
- `#/project/<project-id>` — chi tiết đồ án; khách chỉ mở được đồ án Công khai + Hoàn chỉnh.
- `#/portfolio/<share-code>` — portfolio chia sẻ, khách không cần đăng nhập.
- `#/dashboard`, `#/projects`, `#/add`, `#/invited`, `#/search`, `#/profile`, `#/notifications` — khu vực sau đăng nhập; `#/admin` chỉ dành cho quản trị viên.

Ở khu **Khám phá** trên trang đầu, mục **Tìm hồ sơ** cho phép người đã đăng nhập tìm sinh viên theo tên hiển thị mà không hiện email của người khác; khách bấm vào sẽ được đưa sang đăng nhập. Cạnh đó là ô mở portfolio bằng mã.

## Luồng chính và file cần hiểu khi mentor hỏi

- **Đăng nhập:** `js/app.js` tạo Supabase client từ `js/config.js`, dùng Supabase Auth để đăng ký/đăng nhập/khôi phục mật khẩu. `afterLogin()` tải hồ sơ và dữ liệu từ database; Auth tự giữ phiên để reload không bị đăng xuất.
- **Công khai/Riêng tư:** form đồ án nằm trong `index.html`; kiểm tra dữ liệu ở `js/app.js`; trigger `validate_project()` và policy RLS trong `supabase/schema.sql` kiểm tra lại ở database. Đồ án mới mặc định Riêng tư.
- **Mời/chấm:** `js/full.js` gọi RPC `create_project_invite()`, `respond_project_invite()`, `revoke_project_invite()` và các RPC chấm điểm. Các hàm SQL xác minh chủ đồ án, đúng email, vai trò, lời mời đã chấp nhận và giảng viên đã xác thực.
- **Công thức 20/30/50:** `js/skill.js` có phần tính/hiển thị quy tắc phía giao diện; hàm `evidence_final_score()` trong SQL là nguồn tính điểm được database bảo vệ. Nguồn chưa chấm được loại khỏi mẫu rồi chia lại trọng số cho các nguồn còn điểm.
- **Bình luận ẩn danh:** giao diện ở `js/full.js`; bảng gốc `anonymous_profile_comments` không cấp quyền đọc trực tiếp. RPC chỉ trả `id`, nội dung và thời gian, không trả ID hay thông tin người viết.
- **Portfolio:** `save_my_portfolio()` lưu lựa chọn; `get_portfolio()` lọc lại đồ án công khai + hoàn chỉnh mỗi lần khách mở link, nên đồ án chuyển Riêng tư/Nháp sẽ biến mất.
- **RLS** là lớp phân quyền ở từng bảng; **RPC** là hàm database thực hiện thao tác có kiểm tra quyền; **trigger** tự chạy trước/sau thao tác để ngăn dữ liệu sai và tạo thông báo. Không coi việc ẩn nút HTML là bảo mật.
- **Quản trị:** `is_admin()` xác minh quyền quản trị; `admin_list_pending_lecturers()` và `admin_review_lecturer()` chỉ cho admin thực hiện; `guard_profile()` chặn tự nâng quyền.
- **Thông báo:** trigger SQL tạo thông báo khi có lời mời, điểm chấm hoặc đánh giá mới. `get_my_notifications()` chỉ trả thông báo của tài khoản hiện tại; `mark_notification_read()` chỉ đánh dấu thông báo của chính người đó. Supabase Realtime theo dõi INSERT của đúng `user_id`; RLS vẫn giới hạn chỉ đọc thông báo của chính tài khoản.
- **Email:** `supabase/functions/send-invite-email/index.ts` gọi Resend phía server. Secret Resend không nằm trong frontend. Email không phải điều kiện để thông báo trong web hoạt động.

### Deploy tĩnh lên Vercel

1. Đẩy toàn bộ thư mục dự án lên GitHub, giữ `index.html` ở thư mục gốc.
2. Import repository trong Vercel.
4. Framework Preset chọn **Other**; Build Command để trống; Output Directory chọn `.` (thư mục gốc). Không có bước npm install/build.
5. Deploy, sau đó thêm domain Vercel vào **Supabase > Authentication > URL Configuration > Redirect URLs**.
6. Điền URL và anon/publishable key vào `js/config.js` trước khi deploy. Chỉ hai giá trị công khai này được phép nằm ở frontend.

## Luật đồ án và mạng nhện

- 6 kỹ năng cố định: Chuyên môn; Giải quyết vấn đề; Làm việc nhóm; Quản lý thời gian; Giao tiếp/Thuyết trình; Tự học/Nghiên cứu.
- Mỗi đồ án chọn **2–3 kỹ năng**.
- Mỗi đồ án/kỹ năng tối đa **2 minh chứng**.
- Minh chứng gồm link `http/https`, mô tả bắt buộc “Bạn đã làm phần nào trong link này?” và điểm **Tự khai** 0–3.
- Link minh chứng không được trùng trong cùng một đồ án; cùng link ở đồ án khác vẫn được.
- Đồ án mặc định **Riêng tư**. Chỉ đồ án **Công khai + Hoàn chỉnh + minh chứng hợp lệ** mới tính mạng nhện, kể cả với chính chủ. Riêng tư và Nháp không tính, không hiện trên hồ sơ công khai/portfolio.
- Điểm kỹ năng trong đồ án là trung bình điểm các minh chứng hợp lệ thuộc kỹ năng đó.
- Điểm kỹ năng trên mạng nhện là trung bình điểm kỹ năng của các đồ án đủ điều kiện.
- Quy đổi mức: `0` = Chưa có minh chứng; `0 < điểm < 1,5` = Đang hình thành; `1,5 ≤ điểm < 2,5` = Đã thể hiện rõ; `điểm ≥ 2,5` = Nổi bật.
- Hệ thống đề xuất mức, người dùng bấm xác nhận. Luật cố định, không dùng AI để chấm điểm, phân loại hay gợi ý.

### Điểm minh chứng có trọng số

- Tự khai: **20%**.
- Trung bình điểm thành viên đã chấp nhận lời mời: **30%**.
- Trung bình điểm giảng viên đã xác thực và đã chấp nhận lời mời: **50%**.
- Nguồn chưa chấm không bị tính là 0. Spider Web chia lại trọng số cho các nguồn đã có điểm:
  - Chỉ Tự khai: Tự khai 100%.
  - Tự khai + thành viên: 40% / 60%.
  - Tự khai + giảng viên: khoảng 28,57% / 71,43%.
  - Đủ ba nguồn: 20% / 30% / 50%.
- Mỗi người chỉ có một điểm hiện hành cho một minh chứng; chấm lại là sửa điểm cũ.
- Chủ đồ án không chấm thay thành viên/giảng viên.
- Đánh giá tổng thể của giảng viên không tham gia công thức điểm minh chứng hay mạng nhện.

## Thành viên, giảng viên và lời mời

- Chủ đồ án mở chi tiết đồ án của mình để mời thành viên bằng email.
- Mục **“Mời giảng viên (nếu có)”** không bắt buộc.
- Khi Edge Function đã triển khai và cấu hình Resend, Spider Web gửi email lời mời. Dù email chưa triển khai hoặc gửi thất bại, thông báo trong web vẫn được tạo độc lập. Người được mời đăng nhập đúng email, mở **Đồ án được mời** và bấm **Chấp nhận**.
- Chỉ sau khi chấp nhận, thành viên/giảng viên mới xem được đồ án Riêng tư được mời và chấm minh chứng.
- Không tạo được hai lời mời đang chờ/đã chấp nhận cho cùng một email trong cùng đồ án.
- Chủ đồ án thu hồi được lời mời đang chờ hoặc đã chấp nhận; thu hồi xong người đó mất quyền vào đồ án riêng tư và điểm chấm của họ không còn tính vào điểm minh chứng.
- Bảng chấm minh chứng luôn hiện tên người chấm và mức điểm với chủ đồ án cùng người được mời đã chấp nhận. Chấm điểm không ẩn danh.
- Frontend chỉ gọi Edge Function bằng phiên đăng nhập hiện tại. `RESEND_API_KEY` chỉ được đặt trong Supabase Function Secrets, không đưa vào `js/config.js` hay ZIP.

### Đặt quản trị viên đầu tiên và duyệt giảng viên

Đăng ký chọn **Giảng viên** chỉ tạo hồ sơ `pending`, chưa có quyền chấm. Quản trị viên đầu tiên được đặt đúng một lần bằng SQL trong Supabase Dashboard. Không có quy tắc “ai đăng ký trước là admin”.

1. Đăng ký một tài khoản nhóm kiểm soát, xác nhận email và đăng nhập web ít nhất một lần để hồ sơ được tạo trong `public.profiles`.
2. Trong Supabase Dashboard, mở **SQL Editor** bằng tài khoản chủ project.
4. Chạy câu lệnh dưới đây, thay email mẫu bằng email tài khoản quản trị của nhóm:

```sql
update public.profiles
set is_admin = true
where lower(email) = lower('admin-cua-nhom@example.com');

select id, email, is_admin
from public.profiles
where lower(email) = lower('admin-cua-nhom@example.com');
```

5. Kiểm tra kết quả `is_admin = true`, đăng xuất rồi đăng nhập lại trên web.
6. Mục **Quản trị** sẽ xuất hiện. Mở mục này để xem danh sách giảng viên đang chờ, sau đó bấm **Duyệt giảng viên** hoặc **Từ chối**.

SQL Editor là bước duy nhất để cấp quyền admin ban đầu. Sau đó, việc duyệt giảng viên diễn ra trên giao diện. RPC `admin_list_pending_lecturers()` và `admin_review_lecturer()` tự kiểm tra `is_admin()` ở database; ẩn nút trên giao diện không phải lớp bảo mật duy nhất. Trigger `guard_profile()` chặn người dùng tự sửa `is_admin`, `account_type`, `lecturer_verified` hoặc trạng thái xác thực. Không chạy câu SQL cấp admin từ trình duyệt.

Giảng viên đã được duyệt vẫn phải được chủ đồ án mời và tự chấp nhận đúng email mới vào/chấm được đồ án. Nếu từ chối nhầm và muốn xét lại, quản trị viên project có thể đặt trạng thái về `pending` trong SQL Editor sau khi kiểm tra danh tính; không cấp quyền trực tiếp cho tài khoản giảng viên.

### Triển khai email lời mời bằng Supabase Edge Function

Email dùng Resend. Tạo tài khoản Resend, xác minh domain gửi thư và lấy API key. Cài Supabase CLI, mở terminal tại thư mục dự án rồi chạy:

```bash
supabase login
supabase link --project-ref <PROJECT_REF>
supabase secrets set RESEND_API_KEY=<RESEND_API_KEY> INVITE_FROM_EMAIL='Spider Web <noreply@domain-da-xac-minh.com>' APP_URL='https://domain-vercel-cua-nhom.vercel.app'
supabase functions deploy send-invite-email
```

`SUPABASE_URL` và `SUPABASE_ANON_KEY` được Supabase cung cấp trong môi trường Edge Function. Nếu môi trường project của nhóm không tự cung cấp `SUPABASE_ANON_KEY`, đặt thêm secret cùng tên bằng anon/publishable key. **Không dùng service_role key.** Function xác minh phiên người gửi qua JWT và gọi RPC `get_invite_email_payload()`, RPC chỉ trả nội dung lời mời do chính người gửi tạo.

Trong Supabase Dashboard, vào **Edge Functions > send-invite-email > Logs** để xem lỗi gửi. Kiểm tra Resend domain, địa chỉ `INVITE_FROM_EMAIL` và `APP_URL`. `APP_URL` là domain gốc của web, không thêm `/#/invited`.

Nếu chưa deploy Edge Function, luồng mời và thông báo trong web vẫn hoạt động; người được mời có thể đăng nhập và xem mục **Đồ án được mời**. Giao diện sẽ báo email chưa gửi thay vì giả vờ gửi thành công.

## Bình luận ẩn danh

- Sau khi thành viên/giảng viên lưu điểm chấm hoặc giảng viên lưu đánh giá tổng thể, Spider Web hỏi: **“Liệu bạn có muốn để lại một lời đánh giá ẩn danh về [Tên] không?”**
- Bình luận là tùy chọn và có nút **Bỏ qua**; nếu viết thì luôn ẩn danh, không ảnh hưởng điểm.
- Mỗi người viết chỉ có **một** bình luận cho một sinh viên; viết lại là sửa bản cũ. Không tự bình luận cho chính mình và không có bảng bình luận/nhắn tin tự do.
- Bình luận hiện trên hồ sơ công khai của người nhận với người đã đăng nhập, chỉ gồm chữ **Ẩn danh**, ngày và nội dung.
- Bảng gốc `anonymous_profile_comments` không cấp quyền đọc/ghi trực tiếp cho `anon`/`authenticated`. RPC chỉ trả bình luận của đúng `target_user_id` đang xem và không trả `writer_id`, email, tên, vai trò hay avatar người viết.

## Ảnh đại diện

- Khi đã đăng nhập, topbar hiện avatar + tên tài khoản thay cho nút **Vào tài khoản**; bấm cả cụm để vào màn **Hồ sơ**. Sidebar cũng hiện cùng avatar và bấm vào mở Hồ sơ.
- Trong **Hồ sơ**, chọn/đổi ảnh PNG, JPG hoặc WebP tối đa 5 MB, xem trước ngay, xóa ảnh, hoặc dán link ảnh HTTPS rồi bấm **Lưu hồ sơ**.
- Ảnh file được trình duyệt cắt vuông, thu tối đa 256×256 và nén JPEG thành data URL nhỏ lưu ở `profiles.avatar_url`; không dùng `localStorage` và không cần bucket Storage riêng. Database chỉ nhận link HTTPS hoặc data URL PNG/JPG/WebP tối đa 180.000 ký tự.
- Chưa có ảnh hoặc ảnh lỗi tải thì giao diện hiện chữ cái đầu của tên. Avatar hiện ở hồ sơ công khai, kết quả Tìm hồ sơ, portfolio và chủ đồ án; bình luận ẩn danh không hiện avatar người viết.
- Database cũ chỉ cần chạy lại `supabase/schema.sql`: schema thêm `profiles.avatar_url` bằng `ADD COLUMN IF NOT EXISTS`, thêm guard/constraint kiểm tra định dạng và cập nhật RPC hồ sơ công khai/tìm hồ sơ/portfolio/chi tiết đồ án.

## Portfolio chia sẻ

- Trong màn **Hồ sơ**, sinh viên chọn đồ án Công khai + Hoàn chỉnh muốn giới thiệu rồi bấm **Lưu portfolio**.
- Spider Web tạo một mã chia sẻ và một link dạng `#/portfolio/<share-code>`.
- Khách mở link không cần đăng nhập.
- Portfolio không lưu bản sao tĩnh của đồ án. Mỗi lần mở link, hệ thống lọc lại: đồ án đã chuyển Riêng tư, Nháp hoặc bị xóa sẽ tự biến mất.
- Portfolio không hiện email, lời mời, bảng chấm cá nhân hay dữ liệu nội bộ.

## Bảo mật dữ liệu

- RLS bật trên mọi bảng; phân biệt khách `anon` và người đã đăng nhập `authenticated`.
- Hồ sơ gốc chứa email chỉ chủ tài khoản đọc/sửa được. Hồ sơ công khai đi qua RPC chỉ trả tên, avatar, link GitHub/LinkedIn/portfolio, mạng nhện và đồ án Công khai + Hoàn chỉnh.
- Đồ án Riêng tư chỉ chủ và người đã chấp nhận lời mời xem được. Đồ án Nháp không hiện công khai.
- Thành viên/giảng viên không liên quan không vào được đồ án, bảng chấm hay lời mời của người khác.
- Sinh viên không giả mạo được điểm giảng viên: trigger kiểm tra tài khoản giảng viên đã xác thực và lời mời giảng viên đã chấp nhận.
- RPC dùng `SECURITY DEFINER` đều khóa `search_path = public`; quyền `EXECUTE` chỉ cấp cho `anon`/`authenticated` ở đúng hàm cần thiết.

## Checklist test tay trên Supabase thật

Chạy các ca dưới đây sau khi đã điền `js/config.js` và chạy `supabase/schema.sql`. Trên project test có dữ liệu tuần 3, sao lưu trước, chạy schema một lần rồi chạy lại nguyên file lần hai. Kiểm tra `profiles_id_auth_users_fk`; nếu SQL Editor báo còn hồ sơ mồ côi thì không tự xóa dữ liệu, cần đối chiếu `profiles.id` với `auth.users.id` trước khi quyết định xử lý.

1. Trên database tuần 3, sao lưu dữ liệu rồi chạy schema hai lần; xác nhận không lỗi trùng policy/trigger/index và kiểm tra khóa ngoại `profiles -> auth.users`.
2. Đăng ký sinh viên khi Confirm email bật và tắt; chưa xác nhận email thì không vào được app.
3. Đăng nhập, reload trang còn phiên; đăng xuất rồi đăng nhập lại không mất tên hiển thị/link hồ sơ đã sửa.
4. Quên mật khẩu từ localhost và domain Vercel; link email quay về ô đặt mật khẩu mới.
5. Thêm đồ án Riêng tư + Hoàn chỉnh: mạng nhện không đổi, hồ sơ công khai không hiện.
6. Chuyển đồ án sang Công khai + Hoàn chỉnh: mạng nhện tính điểm, hồ sơ công khai hiện đồ án.
7. Đồ án Nháp hoặc thiếu link/mô tả minh chứng: không tính điểm, không hiện công khai/portfolio.
8. Chọn ít hơn 2 hoặc nhiều hơn 3 kỹ năng; gắn minh chứng vào kỹ năng chưa chọn; trùng link trong cùng đồ án; link không phải `http/https`.
9. Tìm hồ sơ theo tên, mở link `#/profile/<user-id>` khi chưa đăng nhập; kiểm tra không thấy email, đồ án riêng tư/nháp hay bảng chấm.
10. Chủ đồ án mời thành viên; đăng nhập sai email không chấp nhận được; đúng email chấp nhận xong mới xem/chấm được đồ án riêng tư.
11. Thành viên chấm minh chứng; bảng chấm hiện đúng tên/mức; chấm lại sửa điểm cũ; điểm minh chứng chia lại trọng số đúng khi chưa có giảng viên.
12. Đăng ký giảng viên nhưng chưa xác thực: không chấm được. Quản trị viên duyệt trên giao diện; chủ đồ án mời, giảng viên chấp nhận rồi mới chấm được.
13. Giảng viên chấm minh chứng và lưu đánh giá tổng thể thiếu mức/thiếu bình luận đều bị chặn; lưu đủ thì hiện trên đồ án công khai nhưng không đổi công thức mạng nhện.
14. Sau khi chấm, hộp hỏi bình luận ẩn danh hiện đúng câu; viết hai lần chỉ còn một bản đã sửa; hồ sơ người nhận không lộ người viết; thử truy vấn trực tiếp bảng gốc bằng anon key phải bị chặn.
15. Chọn đồ án vào portfolio, mở link khi chưa đăng nhập; chuyển đồ án sang Riêng tư/Nháp rồi tải lại link, đồ án phải biến mất.
16. Thu hồi lời mời thành viên/giảng viên; người bị thu hồi không còn vào được đồ án riêng tư và điểm chấm của họ không còn tính.
17. Đổi trình duyệt, đăng nhập cùng tài khoản và kiểm tra thấy đúng đồ án/hồ sơ.
18. Đổi avatar bằng file và bằng link HTTPS, xóa avatar; kiểm tra topbar, sidebar, hồ sơ công khai, Tìm hồ sơ và portfolio cùng cập nhật, còn bình luận ẩn danh không lộ avatar người viết.
18. Tạo admin đầu tiên bằng SQL Dashboard; tài khoản thường gọi trực tiếp RPC admin phải bị từ chối; admin xem danh sách và duyệt/từ chối được.
19. Tạo lời mời khi người nhận đã có tài khoản: thông báo xuất hiện; tạo lời mời trước khi người nhận đăng ký rồi đăng ký đúng email: thông báo được tạo sau khi hồ sơ xuất hiện.
20. Chấm minh chứng và lưu đánh giá tổng thể: chủ đồ án nhận thông báo; người khác không đọc được thông báo của chủ.
21. Bấm thông báo lời mời phải mở Đồ án được mời; bấm thông báo điểm/đánh giá phải mở đúng chi tiết đồ án.
22. Deploy Edge Function và Resend; gửi lời mời phải nhận email. Tắt/chưa deploy Edge Function thì thông báo trong web vẫn có.
23. Kiểm tra landing, chuyển màn và responsive trên điện thoại/máy tính.

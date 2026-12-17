# Spider Web

Web quản lý đồ án sinh viên. Tính năng cốt lõi là sơ đồ mạng nhện 6 kỹ năng
suy ra từ đồ án và link minh chứng bằng luật cố định — không dùng AI trong
bất kỳ bước tính điểm, phân loại hay gợi ý nào.

## Trạng thái hiện tại

**Giai đoạn 1 đã dựng xong** (5 màn): Đăng ký/Đăng nhập, Tổng quan mạng nhện,
Danh sách đồ án, Thêm/sửa đồ án, Hồ sơ. Giai đoạn 2 (màn chính giới thiệu,
thành viên kiểu GitHub, chấm chéo ẩn danh, đánh giá giảng viên, hồ sơ năng
lực tự gom) sẽ nối tiếp sau khi nhóm xác nhận Giai đoạn 1.

## Cách chạy

```bash
npm install
npm run dev
```

Mở địa chỉ Vite in ra (thường là http://localhost:5173).
Bấm **Dùng tài khoản demo** để vào ngay với 3 đồ án mẫu, hoặc tự đăng ký.

Chưa cấu hình Supabase thì web chạy demo cục bộ bằng localStorage trên trình
duyệt (đăng ký/đăng nhập/đồ án vẫn hoạt động, dữ liệu nằm trên máy đó).

## Nối Supabase thật

1. Tạo project trên https://supabase.com
2. Vào **SQL Editor**, chạy toàn bộ file `supabase/schema.sql`
   (tạo bảng `profiles`, `projects`, `skill_assessments` + Row Level Security:
   mỗi người chỉ xem/sửa đồ án của chính mình).
3. Sao chép `.env.example` thành `.env`, điền `VITE_SUPABASE_URL` và
   `VITE_SUPABASE_ANON_KEY` (anon/public key, không dùng service_role key).
4. Chạy lại `npm run dev`. Từ lúc này đăng nhập và dữ liệu đi qua Supabase.

## Cấu trúc code (để thuyết trình)

- `src/lib/skillEngine.js` — **luật mạng nhện chính thức**: xét minh chứng
  khớp nhiệm vụ, thang mức 0–3, trung bình cộng, quy đổi mức, gợi ý
  điểm mạnh/yếu/cần cải thiện. Đây là file logic quan trọng nhất.
- `src/lib/constants.js` — 6 kỹ năng cố định, nhiệm vụ chính, môn học, loại minh chứng.
- `src/lib/dataService.js` — đăng nhập + đọc/ghi dữ liệu (Supabase hoặc demo cục bộ),
  3 đồ án mẫu lần đăng nhập đầu.
- `src/lib/supabaseClient.js` — tạo client Supabase từ biến môi trường.
- `src/pages/` — 5 màn Giai đoạn 1: `AuthPage`, `DashboardPage`,
  `ProjectListPage`, `ProjectFormPage`, `ProfilePage`.
- `src/components/` — `Layout` (header + sidebar), `ThemeToggle` (nút gạt
  ☀/⏾), `RadarChart` (Chart.js), `ProjectCard`, họa tiết mạng nhện.
- `src/hooks/useTheme.js` — sáng/tối, nhớ localStorage, mặc định theo hệ điều hành.
- `supabase/schema.sql` — schema + RLS Giai đoạn 1.

## Luật mạng nhện tóm tắt

- Chỉ đồ án **Hoàn chỉnh** mới tính; đồ án **Nháp** không tính.
- Minh chứng phải khớp nhiệm vụ chính; link không khớp bị loại + cảnh báo vàng.
- Mỗi đồ án tối đa 3 kỹ năng chính; mỗi kỹ năng trong một đồ án lấy tối đa
  2 minh chứng hợp lệ, điểm đồ án là trung bình cộng mức các minh chứng đó.
- Điểm kỹ năng là trung bình cộng điểm các đồ án Hoàn chỉnh có minh chứng
  hợp lệ; không làm tròn trước phân loại, giao diện chỉ hiện mức mô tả.
- Quy đổi: 0 = Chưa có minh chứng; dưới 1.5 = Đang hình thành;
  từ 1.5 đến dưới 2.5 = Đã thể hiện rõ; từ 2.5 = Nổi bật.
- Hệ thống đề xuất mức, người dùng bấm xác nhận; sửa dữ liệu làm mức đổi
  thì đánh dấu cần xác nhận lại. Không sửa điểm minh chứng trực tiếp được.

## Checklist test tay Giai đoạn 1

- [ ] Đăng nhập sai: thấy lỗi đỏ "Email hoặc mật khẩu không đúng. Vui lòng thử lại.", email vẫn còn nguyên.
- [ ] Thêm đồ án đủ minh chứng khớp nhiệm vụ → lưu Hoàn chỉnh → Tổng quan, mạng nhện đổi.
- [ ] Thêm đồ án thiếu minh chứng → Hoàn chỉnh báo lỗi đỏ; Lưu nháp vẫn lưu được.
- [ ] Gắn link không khớp nhiệm vụ (ví dụ nhiệm vụ thuyết trình + link GitHub) → cảnh báo vàng, không tính điểm.
- [ ] Đồ án Nháp không làm mạng nhện thay đổi.
- [ ] Sửa/xóa đồ án làm mức kỹ năng đổi → hiện "cần xác nhận lại", bấm Xác nhận thì hết.
- [ ] Chọn kỹ năng chính thứ 4 → bị chặn và báo đã đủ 3.
- [ ] Gạt ☀/⏾ ở mọi màn, tải lại trang vẫn nhớ theme, không nhấp nháy trắng.
- [ ] Hồ sơ: nhập link sai định dạng → lỗi đỏ; lưu đúng → báo thành công; Mở link mở tab mới.
- [ ] Thu nhỏ màn hình điện thoại: 1 cột, sidebar thu thành nút menu ☰.

## Đưa lên Vercel

Cách dễ nhất: đẩy code lên GitHub, vào vercel.com > Add New > Project,
import repo, bấm Deploy (file `vercel.json` đã chốt sẵn cấu hình Vite:
Build Command `npm run build`, Output Directory `dist`). Nếu dùng Supabase
thật, thêm hai biến môi trường `VITE_SUPABASE_URL` và
`VITE_SUPABASE_ANON_KEY` trong Project Settings > Environment Variables rồi
Redeploy. Không đưa file `.env` lên GitHub (đã có trong `.gitignore`).

Máy chưa có Git (gõ `git` báo không nhận diện, giống lỗi `npm` khi chưa có
Node): cài bằng `winget install Git.Git` rồi đóng mở lại VSCode. Hoặc không
cần Git: tạo repo trống trên github.com, bấm "uploading an existing file",
kéo thả các file/thư mục trong thư mục project vào (nhớ cả `.gitignore`,
`.env.example`, `vercel.json`) nhưng TUYỆT ĐỐI bỏ `node_modules`, `dist`
và `.env` — kéo thả trên web không đọc `.gitignore`, mà GitHub chỉ cho
tải tối đa 100 file một lần nên `node_modules` (hàng nghìn file sau
`npm install`) sẽ làm lần tải thất bại. Cách chắc ăn: giải nén bản zip
sạch ra một thư mục riêng rồi kéo thả từ thư mục đó. Commit, rồi import
repo đó vào Vercel như
trên. Cách kéo thả chỉ hợp lần đầu; sửa code về sau nên dùng Git để
`git push` là Vercel tự deploy lại.

## Nhiệm vụ + minh chứng (cập nhật 2026-12-16)

7 nhiệm vụ chính thức: chuyên môn, thuyết trình, content, thiết kế, quản lý,
tìm tài liệu/nghiên cứu, kiểm thử/hỗ trợ. Mỗi nhiệm vụ có bảng ánh xạ 3 kỹ
năng + loại minh chứng riêng trong `src/lib/constants.js`; mỗi thành viên
khai nhiệm vụ và tối đa 3 kỹ năng của riêng mình. Mỗi minh chứng là một thẻ
(loại link, URL, mô tả bắt buộc "Bạn đã làm phần nào trong link này?", tối
đa 2 kỹ năng chứng minh, điểm tự khai 1-3 nhãn Tự khai). Luật chống link tào
lao nằm trong `src/lib/skillEngine.js`: URL hợp lệ + đúng miền theo loại,
không khớp nhiệm vụ cảnh báo vàng và không tính điểm, thiếu mô tả không
tính, link trùng tính một lần, trần 2 minh chứng/đồ án/kỹ năng, báo cáo link
sai/hỏng tạm ngừng tính điểm, lịch sử sửa/xóa minh chứng lưu cùng đồ án.
Giai đoạn 2: thành viên xác nhận chéo, nhãn đổi từ Tự khai sang Đã xác nhận.



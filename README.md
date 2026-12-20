# Spider Web — đến tuần 3

Web quản lý đồ án sinh viên, mục tiêu tuần 3: Đăng nhập → Thêm đồ án → Tổng quan mạng nhện kỹ năng.

## 5 màn hình
Đăng ký/Đăng nhập, Tổng quan mạng nhện, Danh sách đồ án, Thêm/sửa đồ án, Hồ sơ.

## Luật mạng nhện
6 kỹ năng cố định, luật cố định không AI, thang 0–3, tối đa 2 minh chứng/đồ án/kỹ năng, điểm đồ án = trung bình minh chứng hợp lệ, điểm kỹ năng = trung bình đồ án đủ điều kiện, quy đổi 0 / <1,5 / <2,5 / ≥2,5. Hệ thống đề xuất mức, người dùng xác nhận. Chỉ lưu link minh chứng. Chỉ đồ án Hoàn chỉnh + minh chứng hợp lệ mới tính; đồ án Nháp không tính.

## Chạy demo
`npm install` rồi `npm run dev`. Chưa cấu hình Supabase thì dùng demo localStorage với 3 đồ án mẫu và nút tài khoản demo ở màn đăng nhập.

## Supabase
Điền `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` trong `.env` (xem `.env.example`), chạy `supabase/schema.sql`. Bảng: `profiles`, `projects`, `skill_assessments`, RLS mỗi người chỉ xem/sửa dữ liệu của chính mình.

## Giao diện
Sáng/tối một nút ☀/⏾, nhớ theme, responsive điện thoại/máy tính.

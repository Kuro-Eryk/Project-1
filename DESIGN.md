# Spider Web — Redesign UI/UX v6 (Color System)

## Phạm vi

Đợt này là UI/UX refactor trên source HTML/CSS/JavaScript thuần + Supabase hiện có. Không đổi schema, API, authentication, quy tắc Công khai/Riêng tư, bình luận ẩn danh hoặc công thức điểm Tự khai 20% / thành viên 30% / giảng viên 50%. Không thêm tính năng và không dùng dữ liệu giả.

## Audit giao diện trước redesign

### Trang và thành phần đã kiểm tra

- Landing, đăng nhập/đăng ký/quên mật khẩu.
- Sidebar, topbar và điều hướng sau đăng nhập.
- Dashboard mạng nhện, chi tiết 6 kỹ năng, gợi ý phát triển.
- Danh sách đồ án, form thêm/sửa đồ án và minh chứng.
- Đồ án được mời, thông báo, quản trị giảng viên, tìm hồ sơ.
- Hồ sơ cá nhân, portfolio chia sẻ, hồ sơ công khai, chi tiết đồ án, portfolio công khai.
- Modal bình luận ẩn danh, bảng chấm, đánh giá tổng thể, lời mời.
- Trạng thái loading, empty, error, success, disabled, hover, focus và dark mode.

### Vấn đề tìm thấy

1. Topbar và sidebar cùng lặp thương hiệu; khi đã vào app, topbar vẫn cạnh tranh sự chú ý với sidebar.
2. Icon điều hướng dùng ký tự Unicode khác nhau về nét, kích thước và đường cơ sở.
3. Dashboard xếp biểu đồ, sáu card kỹ năng và gợi ý theo chiều dọc với trọng lượng thị giác gần ngang nhau; mạng nhện chưa đủ nổi bật.
4. Card đồ án chưa phân cấp mạnh giữa tên, môn/vai trò, trạng thái, mô tả, kỹ năng và hành động.
5. Một số trang phụ chưa có page heading/eyebrow đồng nhất với dashboard và đồ án.
6. Thông báo hệ thống chỉ có một kiểu success, kể cả khi nội dung là lỗi hoặc hướng dẫn.
7. Empty state và loading state chưa đồng nhất; nút đang xử lý chưa có spinner/aria-busy.
8. Màu muted và placeholder ở một số chỗ còn nhạt; vùng chạm của link/nút phụ có thể nhỏ trên mobile.
9. Mobile dùng thanh điều hướng cuộn ngang ở trên, chiếm chiều cao và khó quét hơn bottom navigation.
10. Landing còn hiệu ứng trang trí và gradient chưa cần thiết so với định hướng academic portfolio.

## Design system

### Định hướng

**Modern Academic Portfolio**: cảm giác hồ sơ học thuật hiện đại, kết hợp dashboard quản lý với portfolio cá nhân. Mạng nhện và minh chứng là điểm nhấn; giao diện còn lại yên, rõ và có thứ tự.

### Màu sắc

| Vai trò | Light | Dark | Cách dùng |
|---|---|---|---|
| Nền | `#f3f1fb` oải hương nhạt | `#0d0b1e` chàm đêm | Nền trang |
| Bề mặt | `#ffffff` | `#17142e` / soft `#1e1a3a` / muted `#282246` / elevated `#241f42` | Card, form, modal, sidebar, biểu đồ; dark tách bốn lớp |
| Chữ chính | `#1b1836` mực chàm đêm | `#f4f2ff` | Tiêu đề, nội dung |
| Chữ phụ | `#504d70` | `#c6c1e3` | Mô tả, metadata |
| Primary violet | `#6d28d9`, soft `#efe7ff` | chữ `#cdb4ff`, nút `#7c3aed`, soft `#2d2058` | Hành động chính, focus, active, sợi mạng nhện |
| Secondary/info indigo | `#3730a3`, soft `#e8eaff` | `#a5b4fc`, soft `#252a57` | Công khai, thông tin |
| Accent/success mint | chấm `#0e9f7a`, chữ `#076b4f`, soft `#dcf5ec` | `#3ed6a5`, soft `#12352c` | Chấm điểm radar, Hoàn chỉnh, thành công |
| Danger | `#b4233a` | `#fb8fa5` | Xóa, lỗi, mức cần chú ý |

Chi tiết ba phương án ở mục v5; vai trò màu hiện hành được đồng bộ với Space ở mục "Cập nhật v6" cuối file.

Trạng thái không chỉ dựa vào màu: badge luôn có chữ Công khai/Riêng tư, Hoàn chỉnh/Nháp và tên mức kỹ năng.

### Typography và spacing

- Font: Be Vietnam Pro, fallback system sans.
- Nội dung chính 15px, line-height 1.65.
- H1 dùng `clamp()` để không tràn mobile; metadata/eyebrow dùng chữ hoa nhỏ, letter-spacing rõ.
- Spacing theo nhịp 4/8/12/16/24px; card padding 18–28px tùy vai trò.
- Radius 10px cho control, 14px cho card, 18px cho sidebar.
- Shadow nhẹ, chỉ tăng khi hover/modal/toast.

### Icon

- Icon điều hướng, đăng xuất, gợi ý và sáng/tối dùng SVG stroke 24×24, stroke-width 1.8, bo đầu nét đồng nhất.
- Không còn dùng ký tự Unicode tùy tiện cho điều hướng chính.
- Icon trang trí có `aria-hidden`; nút chỉ có icon có `aria-label` và `aria-pressed` khi phù hợp.

### Component

- Button chính/secondary/danger/link phân biệt rõ; vùng chạm tối thiểu khoảng 44px.
- Input/select/textarea cao tối thiểu 46px, label luôn hiển thị.
- Badge có viền và chữ trạng thái.
- Empty state dùng khung dashed, nền mềm và câu hướng dẫn ngắn.
- Message có ba kiểu success/error/info, dùng `role=status` hoặc `role=alert` tương ứng.
- Loading button có spinner, `aria-busy=true`, vẫn khóa đúng nút đang xử lý.
- Focus-visible có outline rõ; skill choice cũng hiện focus khi checkbox được chọn bằng bàn phím.

## Thay đổi theo khu vực

### Layout, sidebar và topbar

- Sidebar là thẻ trắng trên nền sáng trung tính, cùng hệ bề mặt với nội dung; không lồng khối tối trong trang sáng.
- Topbar gồm logo/Trang đầu, Vào tài khoản (khi đã đăng nhập) và sáng/tối. Logo/topbar và mục Trang đầu đầu sidebar/bottom nav đều về landing mà không đăng xuất; landing hiện nút Vào tài khoản khi còn phiên.
- Trạng thái trang hiện tại dùng nền xanh dương nhạt, chữ/vạch primary; vẫn giữ `aria-current="page"`.
- Tablet dùng icon rail để nhường chiều rộng cho nội dung.
- Mobile dùng bottom navigation cố định, icon + nhãn ngắn, nội dung có padding dưới để không bị che.

### Dashboard

- Bố cục hai cột trên bề mặt sáng thống nhất: mạng nhện là trọng tâm bên trái, cột 6 kỹ năng tối thiểu 400px bên phải để chữ không bị bóp; dưới 1180px xếp một cột.
- Biểu đồ được tăng kích thước tối đa và có vạch primary ở đầu card.
- Sáu kỹ năng không còn là sáu card ngang hàng; chúng thành các hàng phân cách mảnh, dễ quét.
- Gợi ý phát triển nằm dưới, vạch primary bên trái, không cạnh tranh với biểu đồ.
- Tablet/mobile xếp một cột, biểu đồ vẫn xuất hiện trước chi tiết kỹ năng.

### Đồ án

- Card theo phong cách portfolio: tên lớn, metadata môn/vai trò viết hoa nhỏ, badge trạng thái, mô tả tối đa ba dòng, kỹ năng trong vùng nền mềm.
- Vạch trên card: mint cho Hoàn chỉnh, amber cho Nháp; badge luôn có chữ + viền, màu chỉ hỗ trợ nhận biết.
- Nút Xem chi tiết/Sửa giữ dễ tìm nhưng không lấn át nội dung.

### Form đồ án

- Giữ bốn nhóm đánh số: thông tin cơ bản, trạng thái/hiển thị, kỹ năng, minh chứng.
- Số bước dùng nền primary; helper text về Công khai/Riêng tư được nối với select bằng `aria-describedby`.
- Skill choice có trạng thái checked và focus rõ.
- Thanh hành động sticky ở cuối form; Lưu là hành động chính, Xóa là danger tách khỏi Lưu.
- Không đổi validation, dữ liệu gửi lên hoặc quy tắc minh chứng.

### Auth, hồ sơ và trang phụ

- Giữ tab Đăng nhập/Đăng ký với viên thuốc trượt; Quên mật khẩu? vẫn là link dưới ô mật khẩu, không quay lại thành tab.
- Tab có `role=tablist`, `role=tab`, `aria-selected`; email/mật khẩu có autocomplete.
- Đồ án được mời, Thông báo, Quản trị, Tìm hồ sơ và Hồ sơ có page heading/eyebrow đồng nhất.
- Tìm hồ sơ xếp input và nút cùng hàng trên desktop, xếp dọc trên mobile.
- Hồ sơ công khai/portfolio giữ mạng nhện và đồ án công khai là trọng tâm; modal bình luận ẩn danh đồng bộ vạch primary, shadow và padding.

### Landing

- Giữ ba chip đã chốt: “Theo dõi tiến bộ qua từng đồ án”, “Minh chứng thật, điểm rõ ràng”, “Đồng đội và giảng viên cùng đánh giá”.
- Hero và CTA cuối dùng thẻ trắng, điểm nhấn primary; không khối tối lồng trong trang sáng.
- Feature card có vạch trên mảnh, hover chuyển primary.

### Animation

- Chỉ giữ animation giúp hiểu trạng thái: viên thuốc auth trượt, form auth trượt theo phía, icon sáng/tối xoay-mờ, mạng nhện hiện từ tâm, thanh trọng số chạy, card nổi nhẹ khi hover, spinner khi loading.
- `prefers-reduced-motion` tắt animation trang trí và rút ngắn transition; spinner loading chậm lại thay vì biến mất hoàn toàn để vẫn báo trạng thái.

## Kiểm thử đã chạy

- `node --check` cho toàn bộ JavaScript.
- Kiểm tra mọi ID được JavaScript tham chiếu vẫn tồn tại trong HTML.
- Grep framework, localStorage/sessionStorage trong code tự viết, service_role/secret key ở frontend và `innerHTML` với dữ liệu người dùng.
- Kiểm tra `js/config.js` để trống URL và anon key trong zip.
- Kiểm tra danh sách file trong zip.

## Chưa kiểm thử live

Chưa có Supabase test project/URL/anon key trong đợt này nên chưa chạy live: đăng ký/xác nhận email, đăng nhập thật, quên mật khẩu qua email, RLS/RPC, lời mời, chấm điểm, thông báo realtime, quản trị giảng viên, portfolio và deploy Vercel. Các phần này không được báo là đã pass.

Nhóm tự kiểm thử: tạo Supabase test project, sao lưu database cũ, chạy `supabase/schema.sql`, chạy lại lần hai, điền URL/anon key vào `js/config.js`, tạo tài khoản sinh viên/thành viên/giảng viên/khách, xác thực giảng viên, chạy checklist nghiệp vụ rồi deploy Vercel và mở trực tiếp các hash link.

## Vấn đề còn lại

- Chưa chụp/kiểm tra trực quan trên trình duyệt thật trong đợt đóng zip này; responsive được rà theo CSS breakpoint và cấu trúc DOM.
- Một số nội dung động do JavaScript tạo vẫn dùng class card/row cũ; đã đồng bộ bằng CSS chung nhưng nếu sau này thêm component mới cần tuân theo design system trong file này.
- Font Be Vietnam Pro tải từ Google Fonts; khi offline sẽ dùng font hệ thống.
</DESIGN.md>


## Cập nhật v3 theo phản hồi ảnh chụp

- (v3, đã được v4 thay thế) Thu hẹp palette trang trí.
- Mức Đang hình thành vẫn giữ sắc vàng dịu trong badge nhỏ theo quy ước mức kỹ năng; Nháp dùng xám, không tạo mảng vàng lớn.
- Dashboard không lồng khối xanh đậm trong nền sáng: biểu đồ và kỹ năng cùng bề mặt sáng, cột kỹ năng rộng hơn.
- Đã đăng nhập vẫn về landing bằng logo, nút Trang đầu ở topbar hoặc logo sidebar.
- (v3, đã được v4 thay thế) Tìm hồ sơ rời sidebar tài khoản.


## Cập nhật v4 theo phản hồi màu/điều hướng (màu đã được v5 thay thế, điều hướng giữ nguyên)

- Hệ màu: nền sáng trung tính, thẻ trắng và một màu xanh dương chủ đạo `#2563eb`. Bỏ vàng/gold và teal trang trí; bỏ khối tối lồng trong trang sáng ở sidebar, thẻ biểu đồ, hero, hồ sơ công khai, đăng nhập và CTA. Màu khác chỉ còn ở badge trạng thái/mức kỹ năng đã chốt.
- Tiêu đề dùng Be Vietnam Pro, không serif.
- Điều hướng: Trang đầu là mục đầu sidebar/bottom nav; logo/topbar về landing và giữ phiên đăng nhập; landing có nút Vào tài khoản khi đã đăng nhập.
- Tìm hồ sơ nằm trong khu Khám phá ở trang đầu, cạnh form mở portfolio bằng mã; không còn trong tab/sidebar tài khoản hay topbar. Khách bấm Tìm hồ sơ vẫn được đưa sang đăng nhập theo luật cũ; người đã đăng nhập mở thẳng trang tìm.
- Không đổi logic nghiệp vụ, schema, API, auth hay luật điểm.

## Cập nhật v5 — Color System Redesign

### Ba phương án đã đánh giá

#### Phương án A — Midnight Indigo + Electric Violet + Mint

| Vai trò | Light | Dark |
|---|---|---|
| Background | `#f4f5fa` | `#0e0f1c` |
| Surface / soft / muted | `#ffffff` / `#f8f8fc` / `#ececf4` | `#17192b` / `#1d1f36` / `#262943` |
| Text / muted | `#191b2e` / `#525775` | `#f1f2fa` / `#b8bcd8` |
| Primary (indigo) | `#4f46e5`, soft `#ecebff` | chữ `#a5b4fc`, nút `#5457e8`, soft `#262a52` |
| Secondary (violet) | `#7c3aed`, soft `#f1eaff` | `#c4a8ff`, soft `#2e2452` |
| Accent (mint) | `#0e9f7a` điểm radar, `#0b7a5c` chữ thành công | `#3ed6a5` |
| Border | `#dee0ec`, mạnh `#c3c7dc` | `#2e3152`, mạnh `#454870` |
| Semantic | success `#0b7a5c`, warning `#7c5410`, danger `#b4233a`, info `#4338ca` | success `#4ade9e`, warning `#f2c66d`, danger `#fb8fa5`, info `#a5b4fc` |

- Ưu: indigo/violet cho nhận diện riêng, khác xanh dương SaaS phổ thông; nền light có sắc tím rất nhẹ nên trắng không trơ; dark là midnight tím-than, không đen tuyệt đối; radar phối tự nhiên: viền indigo, vùng violet mờ 20%, điểm mint.
- Nhược: violet/mint dễ thành "game" nếu dùng rộng. Khắc phục bằng kỷ luật dùng màu ở dưới.
- Radar: tốt nhất trong ba phương án vì ba màu có vai trò tách bạch (viền/vùng/điểm).

#### Phương án B — Modern Teal

| Vai trò | Light | Dark |
|---|---|---|
| Background | `#f2f7f7` | `#0b1618` |
| Surface / soft / muted | `#ffffff` / `#f5fafa` / `#e6efef` | `#122124` / `#182b2f` / `#20383d` |
| Text / muted | `#14272b` / `#4c6369` | `#ecf6f6` / `#aec6c9` |
| Primary (teal) | `#0f766e`, soft `#e0f2f0` | chữ `#5eead4`, nút `#0d9488`, soft `#123a38` |
| Secondary (cyan nhạt) | `#0891b2`, soft `#e0f2fe` | `#67e8f9`, soft `#123644` |
| Accent | `#2563eb` | `#93c5fd` |
| Border | `#d7e4e4` | `#24444a` |
| Semantic | success `#15803d`, warning `#854d0e`, danger `#b91c1c` | success `#4ade80`, warning `#facc15`, danger `#fca5a5` |

- Ưu: sạch, tin cậy, hợp giáo dục/công nghệ; dark teal sâu dễ chịu.
- Nhược: teal + cyan là combo dashboard/fintech rất phổ biến, khó tạo nhận diện; primary teal gần màu success/mint nên badge Hoàn chỉnh và nút chính dễ nhầm vai trò; radar teal trên nền teal nhạt dễ chìm, phải mượn xanh dương làm điểm nhấn nên thành hai họ màu cạnh tranh.
- Radar: dùng được nhưng vùng dữ liệu và lưới cùng họ teal, độ tách thấp hơn A.

#### Phương án C — Warm Academic

| Vai trò | Light | Dark |
|---|---|---|
| Background | `#faf7f2` (warm white) | `#171512` |
| Surface / soft / muted | `#ffffff` / `#fbf9f5` / `#f0eae0` | `#211e1a` / `#29251f` / `#332e27` |
| Text / muted | `#292524` / `#6b6259` | `#f5f0e8` / `#c9beb0` |
| Primary (slate) | `#475569`, soft `#e8edf3` | chữ `#cbd5e1`, nút `#64748b`, soft `#2b3542` |
| Secondary (muted violet) | `#7e6aa8`, soft `#efeaf7` | `#c4b5e8`, soft `#332b47` |
| Accent (muted orange) | `#c2611f`, soft `#fbeedd` | `#f0a868`, soft `#3d2a18` |
| Border | `#e7dfd2` | `#3a352d` |
| Semantic | success `#3f7d4e`, warning `#96660f`, danger `#b3402f` | success `#86c795`, warning `#e8c26a`, danger `#f0937e` |

- Ưu: ấm, học thuật, khác hẳn SaaS xanh; hợp portfolio cá nhân.
- Nhược: accent cam + nền ấm dễ gợi lại đúng cảm giác "xanh-vàng lồng nhau" Sophia vừa chê ở v2; slate primary yếu, nút chính kém nổi; cam gần warning/danger nên badge Nháp/cảnh báo dễ nhầm; dark ấm dễ thành nâu xỉn.
- Radar: violet mờ trên warm white đẹp, nhưng điểm cam cạnh tranh với badge trạng thái.

### Phương án chọn: A — Midnight Indigo, dùng có kỷ luật

Lý do chọn theo giao diện thật, không theo bảng màu đứng riêng: Spider Web có nhiều badge trạng thái và một biểu đồ trung tâm. A là phương án duy nhất tách rõ ba vai trò thị giác — indigo cho hành động/điều hướng, violet cho nhận diện, mint cho dữ liệu/thành công — mà không mượn màu của semantic. B làm primary trùng họ success, C đưa cam/ấm trở lại đúng điểm Sophia đã phản đối.

Kỷ luật áp dụng để không quay lại nhiều màu cạnh tranh:

- **Indigo** là màu làm việc duy nhất: nút chính, link, focus, active nav, viền radar, vạch nhấn card.
- **Violet** chỉ xuất hiện ở chữ "Web" trong logo, vùng tô radar (mờ 20%) và đầu cuối thanh trọng số 20/30/50. Không dùng cho nút, badge hay nền khối.
- **Mint** chỉ ở điểm dữ liệu radar và trạng thái thành công/Hoàn chỉnh/Nổi bật. Không trang trí.
- Sidebar, card, form, modal giữ bề mặt trung tính; không khối tối lồng trong trang sáng, không gradient trang trí (chỉ hero có radial rất nhẹ từ primary-soft về surface và thanh trọng số indigo→violet).
- Badge luôn có chữ trạng thái + viền; màu mức kỹ năng giữ quy ước cũ (đỏ/vàng dịu/xanh biển/xanh lá) nhưng qua token `--level-0..3`.
- Dark mode là hệ riêng: nền midnight `#0e0f1c`, surface/elevated tách lớp, primary chữ sáng hơn primary nút để chữ trắng trên nút vẫn đạt contrast.

### Kỹ thuật màu v5

- Toàn bộ màu nằm trong CSS variables ở đầu `css/style.css` (`:root` và `body.dark`); đã gỡ các lớp override biến màu v2/v3/v4 chồng nhau.
- Grep hex/rgba ngoài khối token: chỉ còn `theme-color` trong `index.html` (meta, không dùng variable được).
- Radar là SVG thuần trong `js/chart.js` (không phải Chart.js), dùng `var(--radar-stroke/fill/point/grid)` nên đổi theme là biểu đồ đổi theo, không cần vẽ lại bằng JS. Hero radar ở landing cũng dùng cùng token.
- Contrast tính bằng công thức WCAG cho các cặp chữ/nền chính đều ≥ 4.5:1, ví dụ light text/bg 15.59, muted/bg 6.47, trắng/nút indigo 6.29, primary/primary-soft 5.36; dark text/bg 17.05, muted/surface 9.27, trắng/nút 5.38, primary/surface 8.70.
- Không đổi chức năng, logic, schema, auth, công thức điểm hay cấu trúc dữ liệu.


## Cập nhật v6 — Đồng bộ vai trò màu với Space

- **Violet** là màu hành động chính và sợi mạng nhện: light `#6d28d9`, dark chữ `#cdb4ff`/nút `#7c3aed`; vùng radar light `#7c3aed`, dark `#8b5cf6` với độ mờ 20% trong SVG.
- **Mint** chỉ giữ vai trò dữ liệu/thành công: chấm điểm radar, badge Hoàn chỉnh, message thành công và mức Nổi bật.
- **Indigo** giữ vai trò thông tin: badge Công khai và message info; không cạnh tranh nút chính violet.
- Badge **Nháp** dùng amber, **Riêng tư** dùng trung tính; mọi badge có chữ trạng thái và viền `currentColor` pha với `--line`, không truyền đạt chỉ bằng màu.
- Light dùng nền oải hương nhạt `#f3f1fb`, thẻ trắng `#ffffff`, mực chàm đêm `#1b1836`. Dark dùng bốn lớp chàm đêm: nền `#0d0b1e`, surface `#17142e`, soft `#1e1a3a`, muted/elevated `#282246`/`#241f42`.
- Kỷ luật màu giữ nguyên: không màu trang trí cạnh tranh, không khối tối lồng trong trang sáng, gradient chỉ ở thanh trọng số violet→indigo và hero radial rất nhẹ. Radar SVG dùng token `--radar-stroke/fill/point/grid` nên đổi theme là đổi màu theo, không hardcode trong JS.
- Contrast WCAG các cặp chính đều ≥ 4.5:1: light text/bg 15.27, muted/bg 7.13, trắng/nút violet 7.10, badge mint 5.68, indigo 8.35, amber 5.93; dark text/bg 17.52, muted/surface 10.32, trắng/nút violet 5.70, badge mint 7.23, indigo 6.81, amber 8.18.
- Chỉ đổi token/vai trò màu và class badge trình bày (`completed`/`public`); không đổi logic, schema, auth hay công thức điểm.

## Cập nhật v7 — Avatar tài khoản

- Topbar khi đã đăng nhập không còn nút **Vào tài khoản**: thay bằng cụm avatar tròn + tên tài khoản, cả cụm là link tới màn **Hồ sơ** (`#/profile`) để quản lý tài khoản.
- Sidebar dùng cùng avatar + tên/vai trò và bấm vào cũng mở Hồ sơ. Chưa có ảnh thì hiện tối đa hai chữ cái đầu của tên hiển thị.
- Màn Hồ sơ có khu ảnh đại diện lớn: chọn/đổi file PNG/JPG/WebP tối đa 5 MB, xem trước ngay, xóa ảnh, hoặc dán link ảnh HTTPS. File được cắt vuông giữa ảnh, thu tối đa 256×256 và nén JPEG bằng canvas trước khi lưu; không dùng `localStorage`.
- Avatar đồng bộ ở hồ sơ công khai, kết quả Tìm hồ sơ, portfolio chia sẻ và chủ đồ án trong chi tiết đồ án khi RPC có `avatar_url`. Ảnh lỗi tải sẽ tự quay về chữ cái đầu.
- Bình luận ẩn danh vẫn chỉ hiện chữ **Ẩn danh**, ngày và nội dung; không gắn avatar/tên/ID người viết ở giao diện hay RPC.

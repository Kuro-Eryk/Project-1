from PIL import Image, ImageDraw, ImageFont

W, H = 1400, 920
img = Image.new('RGB', (W, H), (238, 244, 252))
d = ImageDraw.Draw(img)
F = '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf'
B = '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf'

def font(s, bold=False):
    return ImageFont.truetype(B if bold else F, s)

NAVY = (18, 58, 117); BLUE = (25, 103, 210); ORANGE = (224, 123, 0)
RED = (217, 45, 32); GREEN = (20, 140, 80); GREY = (91, 107, 133); DARK = (23, 35, 59)

d.text((50, 36), 'Ví dụ: mức "đề xuất" lấy từ đâu?  (kỹ năng Tự học)', font=font(36, True), fill=NAVY)
d.text((50, 88), 'Đề xuất = hệ thống tính lại từ đồ án Hoàn chỉnh + minh chứng khớp nhiệm vụ.  Đã xác nhận = mức bạn đã chốt.', font=font(21), fill=GREY)

def card(x, y, w, h, border):
    d.rounded_rectangle([x, y, x + w, y + h], radius=18, fill=(255, 255, 255), outline=border, width=3)

def badge(x, y, text, bg):
    f = font(19, True); tw = d.textlength(text, font=f)
    d.rounded_rectangle([x, y, x + tw + 28, y + 38], radius=19, fill=bg)
    d.text((x + 14, y + 6), text, font=f, fill=(255, 255, 255))

def lines(x, y, texts, size=21, color=DARK, gap=32, bold_first=False):
    for i, t in enumerate(texts):
        d.text((x, y + i * gap), t, font=font(size, bold_first and i == 0), fill=color)

def arrow(x, y):
    d.line([x, y, x + 44, y], fill=NAVY, width=5)
    d.polygon([(x + 44, y - 11), (x + 44, y + 11), (x + 64, y)], fill=NAVY)

card(50, 150, 390, 560, (201, 217, 242))
badge(78, 178, '1 · HIỆN TẠI', BLUE)
lines(78, 240, ['Tự học', 'Chưa có đồ án Hoàn chỉnh', 'nào có minh chứng hợp lệ', '(đồ án mẫu đang là Nháp,', 'không tính điểm)'], 22, DARK, 34, True)
d.line([78, 430, 412, 430], fill=(201, 217, 242), width=2)
lines(78, 452, ['Đề xuất:', 'Chưa có minh chứng', 'Đã xác nhận:', 'Chưa có minh chứng'], 22, DARK, 36)
d.text((78, 610), 'Trùng nhau, không cần làm gì', font=font(20, True), fill=GREEN)

arrow(452, 420)
card(525, 150, 390, 560, ORANGE)
badge(553, 178, '2 · BẠN THÊM ĐỒ ÁN', ORANGE)
lines(553, 240, ['"Tự học React qua dự án', 'cá nhân" — Hoàn chỉnh', 'Nhiệm vụ: Chuyên môn', 'Kỹ năng chính: Tự học'], 22, DARK, 34, True)
d.line([553, 398, 887, 398], fill=(201, 217, 242), width=2)
lines(553, 420, ['Minh chứng khớp nhiệm vụ:', '• GitHub repo: mức Nổi bật', '• Video demo: mức Ổn định', 'Trung bình: mức Nổi bật'], 21, DARK, 34)
lines(553, 580, ['Đề xuất: Nổi bật  (đường đứt nét)', 'Đã xác nhận: Chưa có minh chứng'], 20, DARK, 34)
d.text((553, 660), 'Cần xác nhận lại!', font=font(22, True), fill=RED)

arrow(927, 420)
card(1000, 150, 350, 560, GREEN)
badge(1028, 178, '3 · BẠN BẤM XÁC NHẬN', GREEN)
lines(1028, 240, ['Bạn xem lại đồ án +', 'minh chứng, thấy đúng', 'thì bấm "Xác nhận', 'mức này"'], 22, DARK, 34, True)
d.line([1028, 430, 1322, 430], fill=(201, 217, 242), width=2)
lines(1028, 452, ['Đề xuất:', 'Nổi bật', 'Đã xác nhận:', 'Nổi bật'], 22, DARK, 36)
d.text((1028, 610), 'Trùng nhau trở lại', font=font(20, True), fill=GREEN)

d.rounded_rectangle([50, 745, 1350, 865], radius=18, fill=(227, 237, 251), outline=(201, 217, 242), width=2)
d.text((78, 768), 'Ý nghĩa: mức kỹ năng không âm thầm thay đổi sau lưng bạn.', font=font(23, True), fill=NAVY)
d.text((78, 808), 'Hệ thống chỉ đề xuất dựa trên minh chứng bạn đã khai (không AI); bạn là người chốt mức chính thức để đưa vào CV/hồ sơ.', font=font(21), fill=DARK)

out = '/home/hatch/workspace/your_files/spider-web/vi-du-muc-de-xuat.png'
img.save(out)
print(out)

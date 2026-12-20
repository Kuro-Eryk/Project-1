// Các danh sách cố định của Spider Web (bản demo không cho tự thêm kỹ năng).

export const SKILLS = [
  'Chuyên môn',
  'Giải quyết vấn đề',
  'Làm việc nhóm',
  'Quản lý thời gian',
  'Giao tiếp',
  'Tự học',
];

export const SUBJECTS = [
  'Nhập môn lập trình',
  'Cấu trúc dữ liệu và giải thuật',
  'Phát triển ứng dụng web',
  'Cơ sở dữ liệu',
  'Kỹ thuật phần mềm',
  'Trí tuệ nhân tạo',
  'Thiết kế giao diện người dùng',
  'Quản lý dự án',
  'Kỹ năng thuyết trình',
  'Khác',
];

// Mọi nhiệm vụ đều là đóng góp chính thức, mỗi nhiệm vụ có bảng ánh xạ
// kỹ năng + minh chứng riêng. Mỗi thành viên khai nhiệm vụ của mình và
// chọn tối đa 3 kỹ năng trong nhóm ánh xạ của nhiệm vụ đó.
export const MAIN_TASKS = [
  {
    value: 'chuyen-mon',
    label: 'Chuyên môn',
    skills: ['Chuyên môn', 'Giải quyết vấn đề', 'Làm việc nhóm'],
    evidenceHint: 'Link sản phẩm/code GitHub, báo cáo kỹ thuật hoặc video demo.',
    evidenceExample: 'Ví dụ: link repo GitHub phần bạn code, kèm mô tả "Tôi làm module giỏ hàng và API thanh toán".',
  },
  {
    value: 'thuyet-trinh',
    label: 'Thuyết trình',
    skills: ['Giao tiếp', 'Làm việc nhóm', 'Quản lý thời gian'],
    evidenceHint: 'Link slide PPT, video ghi lại phần trình bày hoặc ảnh buổi thuyết trình.',
    evidenceExample: 'Ví dụ: link Google Slides bạn trình bày, mô tả "Tôi trình bày phần giải pháp và trả lời câu hỏi".',
  },
  {
    value: 'content',
    label: 'Content',
    skills: ['Giao tiếp', 'Tự học', 'Làm việc nhóm'],
    evidenceHint: 'Link bài viết kèm hình minh họa hoặc bản thảo nội dung.',
    evidenceExample: 'Ví dụ: link bài viết bạn viết kèm hình, mô tả "Tôi viết bài giới thiệu tính năng và chọn hình minh họa".',
  },
  {
    value: 'thiet-ke',
    label: 'Thiết kế',
    skills: ['Chuyên môn', 'Giải quyết vấn đề', 'Giao tiếp'],
    evidenceHint: 'Link bản thiết kế Figma hoặc ảnh giao diện bạn thiết kế.',
    evidenceExample: 'Ví dụ: link Figma màn hình chính, mô tả "Tôi thiết kế wireframe và giao diện trang chủ".',
  },
  {
    value: 'quan-ly',
    label: 'Quản lý',
    skills: ['Quản lý thời gian', 'Làm việc nhóm', 'Giải quyết vấn đề'],
    evidenceHint: 'Link kế hoạch, bảng phân công hoặc bảng tiến độ.',
    evidenceExample: 'Ví dụ: link Google Sheets kế hoạch, mô tả "Tôi lập timeline và phân công nhiệm vụ cho 4 thành viên".',
  },
  {
    value: 'nghien-cuu',
    label: 'Tìm tài liệu/Nghiên cứu',
    skills: ['Tự học', 'Giải quyết vấn đề', 'Chuyên môn'],
    evidenceHint: 'Link tài liệu tổng hợp nghiên cứu, ghi chú so sánh giải pháp.',
    evidenceExample: 'Ví dụ: link tài liệu tổng hợp bạn biên soạn, mô tả "Tôi nghiên cứu 5 nguồn và tổng hợp bảng so sánh".',
  },
  {
    value: 'kiem-thu',
    label: 'Kiểm thử/Hỗ trợ',
    skills: ['Giải quyết vấn đề', 'Làm việc nhóm', 'Tự học'],
    evidenceHint: 'Link báo cáo lỗi, checklist kiểm thử hoặc issue bạn tạo.',
    evidenceExample: 'Ví dụ: link báo cáo lỗi/checklist, mô tả "Tôi test 20 trường hợp và ghi 6 lỗi kèm cách tái hiện".',
  },
];

export const EVIDENCE_TYPES = [
  'GitHub',
  'Drive',
  'Slide',
  'Video',
  'Ảnh',
  'Bài viết',
  'Figma',
  'Tài liệu',
  'Bảng kế hoạch',
  'Báo cáo lỗi',
];


export const PROJECT_STATUS = {
  draft: 'Nháp',
  completed: 'Hoàn chỉnh',
};

export function taskLabel(taskValue) {
  return MAIN_TASKS.find((task) => task.value === taskValue)?.label || 'Chưa chọn nhiệm vụ';
}

export function taskConfig(taskValue) {
  return MAIN_TASKS.find((task) => task.value === taskValue) || null;
}

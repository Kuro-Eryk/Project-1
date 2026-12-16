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

// Nhiệm vụ chính cố định, không nhập tự do.
export const MAIN_TASKS = [
  { value: 'thuyet-trinh', label: 'Thuyết trình' },
  { value: 'content', label: 'Content' },
  { value: 'chuyen-mon', label: 'Chuyên môn' },
  { value: 'thiet-ke', label: 'Thiết kế' },
  { value: 'quan-ly', label: 'Quản lý' },
];

export const EVIDENCE_TYPES = ['GitHub', 'Drive', 'Slide', 'Video', 'Ảnh'];

export const PROJECT_STATUS = {
  draft: 'Nháp',
  completed: 'Hoàn chỉnh',
};

export function taskLabel(taskValue) {
  return MAIN_TASKS.find((task) => task.value === taskValue)?.label || 'Chưa chọn nhiệm vụ';
}

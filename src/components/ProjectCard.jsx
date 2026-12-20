import { PROJECT_STATUS, taskLabel } from '../lib/constants.js';

export function formatDate(isoDate) {
  if (!isoDate) return 'chưa rõ';
  return new Intl.DateTimeFormat('vi-VN').format(new Date(isoDate));
}

// Thẻ đồ án dùng ở danh sách và mục "Đồ án gần đây". Bấm thẻ mở chi tiết/sửa.
export default function ProjectCard({ project, onOpen }) {
  return (
    <button type="button" className="project-card" onClick={() => onOpen(project)}>
      <div className="project-card-top">
        <strong>{project.name || 'Đồ án chưa đặt tên'}</strong>
        <span className={project.status === 'completed' ? 'status-badge completed' : 'status-badge draft'}>
          {PROJECT_STATUS[project.status] || project.status}
        </span>
      </div>
      <div className="project-meta">Môn: {project.subject || 'Chưa chọn môn'}</div>
      <div className="project-meta">Vai trò: {project.role || 'Chưa ghi vai trò'} · Nhiệm vụ: {taskLabel(project.mainTask)}</div>
      <div className="skill-tags">
        {(project.mainSkills || []).map((skill) => (
          <span key={skill} className="skill-tag">{skill}</span>
        ))}
        {(project.mainSkills || []).length === 0 && <span className="muted">Chưa chọn kỹ năng chính</span>}
      </div>
      <div className="project-updated">
        Cập nhật: {formatDate(project.updatedAt)}
      </div>
    </button>
  );
}

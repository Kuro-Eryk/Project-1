import { useMemo, useState } from 'react';
import ProjectCard from '../components/ProjectCard.jsx';
import { taskLabel } from '../lib/constants.js';

// Danh sách đồ án: tìm kiếm + lọc trạng thái + thêm mới.
export default function ProjectListPage({ projects, onNavigate, onOpenProject }) {
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const visibleProjects = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    return [...projects]
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .filter((project) => statusFilter === 'all' || project.status === statusFilter)
      .filter((project) => {
        if (!keyword) return true;
        const haystack = [
          project.name,
          project.subject,
          project.role,
          taskLabel(project.mainTask),
          ...(project.mainSkills || []),
        ].join(' ').toLowerCase();
        return haystack.includes(keyword);
      });
  }, [projects, searchText, statusFilter]);

  return (
    <div className="page">
      <h1 className="page-title centered">Danh sách đồ án</h1>

      <div className="toolbar">
        <label className="search-box">
          <span aria-hidden="true">🔍</span>
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Tìm kiếm đồ án, môn học, kỹ năng..."
            aria-label="Tìm kiếm đồ án, môn học, kỹ năng"
          />
        </label>
        <label className="filter-box">
          <span>Lọc trạng thái:</span>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">Tất cả</option>
            <option value="draft">Nháp</option>
            <option value="completed">Hoàn chỉnh</option>
          </select>
        </label>
        <button type="button" className="primary-button" onClick={() => onNavigate('project-form')}>
          + Thêm đồ án
        </button>
      </div>

      {visibleProjects.length === 0 ? (
        <div className="card empty-state">
          <p>
            {projects.length === 0
              ? 'Bạn chưa có đồ án nào.'
              : 'Không tìm thấy đồ án nào khớp tìm kiếm hoặc bộ lọc.'}
          </p>
          <button type="button" className="primary-button" onClick={() => onNavigate('project-form')}>
            Thêm đồ án
          </button>
        </div>
      ) : (
        <div className="project-list">
          {visibleProjects.map((project) => (
            <ProjectCard key={project.id} project={project} onOpen={onOpenProject} />
          ))}
        </div>
      )}
    </div>
  );
}

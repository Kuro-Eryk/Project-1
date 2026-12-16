import { useMemo, useState } from 'react';
import { EVIDENCE_TYPES, MAIN_TASKS, SKILLS, SUBJECTS } from '../lib/constants.js';
import { evaluateEvidence } from '../lib/skillEngine.js';
import { createId } from '../lib/dataService.js';

function emptyProject() {
  return {
    id: createId(),
    name: '',
    subject: '',
    description: '',
    role: '',
    mainTask: '',
    mainSkills: [],
    evidenceLinks: [],
    status: 'draft',
    isSample: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function isValidUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

// Thêm / sửa đồ án. Lưu nháp cho phép thiếu trường, Hoàn chỉnh kiểm tra bắt buộc.
export default function ProjectFormPage({ initialProject, onSave, onDelete, onCancel }) {
  const isEditing = Boolean(initialProject);
  const [project, setProject] = useState(() => initialProject || emptyProject());
  const [errors, setErrors] = useState({});
  const [skillMessage, setSkillMessage] = useState('');
  const [evidenceType, setEvidenceType] = useState('GitHub');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [evidenceError, setEvidenceError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const draftEvidenceEvaluation = useMemo(
    () => (evidenceUrl.trim()
      ? evaluateEvidence({ type: evidenceType, url: evidenceUrl }, project.mainTask)
      : null),
    [evidenceType, evidenceUrl, project.mainTask],
  );

  function updateField(field, value) {
    setProject((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
  }

  function toggleSkill(skill) {
    setSkillMessage('');
    setProject((current) => {
      if (current.mainSkills.includes(skill)) {
        return { ...current, mainSkills: current.mainSkills.filter((item) => item !== skill) };
      }
      if (current.mainSkills.length >= 3) {
        setSkillMessage('Đã chọn đủ 3 kỹ năng chính. Bỏ chọn một kỹ năng trước khi chọn thêm.');
        return current;
      }
      return { ...current, mainSkills: [...current.mainSkills, skill] };
    });
    setErrors((current) => ({ ...current, mainSkills: '' }));
  }

  function addEvidence() {
    const url = evidenceUrl.trim();
    if (!url) {
      setEvidenceError('Vui lòng dán link minh chứng.');
      return;
    }
    if (!isValidUrl(url)) {
      setEvidenceError('Link minh chứng chưa đúng định dạng URL.');
      return;
    }
    setProject((current) => ({
      ...current,
      evidenceLinks: [...current.evidenceLinks, { id: createId(), type: evidenceType, url }],
    }));
    setEvidenceUrl('');
    setEvidenceError('');
    setErrors((current) => ({ ...current, evidenceLinks: '' }));
  }

  function removeEvidence(evidenceId) {
    setProject((current) => ({
      ...current,
      evidenceLinks: current.evidenceLinks.filter((evidence) => evidence.id !== evidenceId),
    }));
  }

  function validateForCompletion() {
    const nextErrors = {};
    if (!project.name.trim()) nextErrors.name = 'Vui lòng nhập tên đồ án.';
    if (!project.subject) nextErrors.subject = 'Vui lòng chọn môn học.';
    if (!project.role.trim()) nextErrors.role = 'Vui lòng nhập vai trò của bạn.';
    if (!project.mainTask) nextErrors.mainTask = 'Vui lòng chọn nhiệm vụ chính.';
    if (project.mainSkills.length === 0) nextErrors.mainSkills = 'Vui lòng chọn ít nhất 1 kỹ năng chính.';
    if (project.evidenceLinks.length === 0) {
      nextErrors.evidenceLinks = 'Đồ án Hoàn chỉnh cần ít nhất 1 link minh chứng.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSave(status) {
    if (status === 'completed' && !validateForCompletion()) return;
    setIsSaving(true);
    try {
      await onSave({
        ...project,
        name: project.name.trim() || 'Đồ án chưa đặt tên',
        status,
        updatedAt: new Date().toISOString(),
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Xóa đồ án "${project.name}"? Mạng nhện kỹ năng sẽ được tính lại.`)) return;
    setIsSaving(true);
    try {
      await onDelete(project.id);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="page narrow-page">
      <h1 className="page-title">{isEditing ? 'Sửa đồ án' : 'Thêm đồ án'}</h1>
      <p className="page-subtitle">
        {isEditing ? 'Cập nhật đồ án, mạng nhện kỹ năng sẽ tự tính lại.' : 'Tạo mới đồ án cho môn học'}
      </p>

      <form className="card form-card" onSubmit={(event) => event.preventDefault()}>
        <div className="form-row">
          <label htmlFor="project-name">Tên đồ án</label>
          <div>
            <input
              id="project-name"
              value={project.name}
              onChange={(event) => updateField('name', event.target.value)}
              placeholder="Ví dụ: Website quản lý thư viện"
            />
            {errors.name && <div className="field-error">{errors.name}</div>}
          </div>
        </div>

        <div className="form-row">
          <label htmlFor="project-subject">Môn</label>
          <div>
            <select
              id="project-subject"
              value={project.subject}
              onChange={(event) => updateField('subject', event.target.value)}
            >
              <option value="">Chọn môn học</option>
              {SUBJECTS.map((subject) => (
                <option key={subject} value={subject}>{subject}</option>
              ))}
            </select>
            {errors.subject && <div className="field-error">{errors.subject}</div>}
          </div>
        </div>

        <div className="form-row">
          <label htmlFor="project-description">Mô tả ngắn</label>
          <textarea
            id="project-description"
            value={project.description}
            onChange={(event) => updateField('description', event.target.value)}
            placeholder="Mô tả ngắn về đồ án và phần việc của bạn"
            rows={3}
          />
        </div>

        <div className="form-row">
          <label htmlFor="project-role">Vai trò</label>
          <div>
            <input
              id="project-role"
              value={project.role}
              onChange={(event) => updateField('role', event.target.value)}
              placeholder="Ví dụ: Trưởng nhóm, lập trình viên, người thuyết trình"
            />
            {errors.role && <div className="field-error">{errors.role}</div>}
          </div>
        </div>

        <div className="form-row">
          <span className="form-label">Nhiệm vụ chính</span>
          <div>
            <div className="chip-row">
              {MAIN_TASKS.map((task) => (
                <button
                  key={task.value}
                  type="button"
                  className={project.mainTask === task.value ? 'select-chip selected' : 'select-chip'}
                  onClick={() => updateField('mainTask', task.value)}
                >
                  {task.label}
                </button>
              ))}
            </div>
            {errors.mainTask && <div className="field-error">{errors.mainTask}</div>}
          </div>
        </div>

        <div className="form-row">
          <span className="form-label">Chọn kỹ năng chính (tối đa 3)</span>
          <div>
            <div className="chip-row">
              {SKILLS.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  className={project.mainSkills.includes(skill) ? 'select-chip selected' : 'select-chip'}
                  onClick={() => toggleSkill(skill)}
                >
                  {skill}
                </button>
              ))}
            </div>
            <div className="muted">Đã chọn {project.mainSkills.length}/3 kỹ năng</div>
            {skillMessage && <div className="field-warning">{skillMessage}</div>}
            {errors.mainSkills && <div className="field-error">{errors.mainSkills}</div>}
          </div>
        </div>

        <div className="form-row">
          <span className="form-label">Link minh chứng</span>
          <div>
            <div className="chip-row">
              {EVIDENCE_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={evidenceType === type ? 'select-chip selected' : 'select-chip'}
                  onClick={() => setEvidenceType(type)}
                >
                  {type}
                </button>
              ))}
            </div>
            <div className="evidence-input-row">
              <input
                value={evidenceUrl}
                onChange={(event) => { setEvidenceUrl(event.target.value); setEvidenceError(''); }}
                placeholder="Dán link minh chứng..."
                aria-label="Dán link minh chứng"
              />
              <button type="button" className="secondary-button" onClick={addEvidence}>
                Thêm link
              </button>
            </div>
            {evidenceError && <div className="field-error">{evidenceError}</div>}
            {draftEvidenceEvaluation && !draftEvidenceEvaluation.isValid && (
              <div className="field-warning">
                ⚠ Link này chưa khớp nhiệm vụ chính: {draftEvidenceEvaluation.reason}
                {' '}Link không khớp sẽ bị loại khỏi tính điểm, nhưng vẫn lưu nháp được.
              </div>
            )}

            {project.evidenceLinks.length > 0 && (
              <ul className="evidence-editor-list">
                {project.evidenceLinks.map((evidence) => {
                  const evaluation = evaluateEvidence(evidence, project.mainTask);
                  return (
                    <li key={evidence.id}>
                      <div className="evidence-editor-main">
                        <span className="skill-tag">{evidence.type}</span>
                        <a href={evidence.url} target="_blank" rel="noreferrer">{evidence.url}</a>
                        <button
                          type="button"
                          className="danger-text-button"
                          onClick={() => removeEvidence(evidence.id)}
                        >
                          Xóa
                        </button>
                      </div>
                      {!evaluation.isValid && (
                        <div className="field-warning">⚠ {evaluation.reason} Link này không được tính điểm.</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {errors.evidenceLinks && <div className="field-error">{errors.evidenceLinks}</div>}
            <div className="muted">Chỉ lưu link minh chứng, không tải lên hoặc lưu file.</div>
          </div>
        </div>

        <div className="form-actions">
          <button type="button" className="secondary-button" onClick={() => handleSave('draft')} disabled={isSaving}>
            Lưu nháp
          </button>
          <button type="button" className="primary-button" onClick={() => handleSave('completed')} disabled={isSaving}>
            {isSaving ? 'Đang lưu…' : 'Hoàn chỉnh'}
          </button>
        </div>

        <div className="form-actions secondary-actions">
          <button type="button" className="text-button" onClick={onCancel} disabled={isSaving}>
            Quay lại danh sách
          </button>
          {isEditing && (
            <button type="button" className="danger-text-button" onClick={handleDelete} disabled={isSaving}>
              Xóa đồ án
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

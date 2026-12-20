import { useMemo, useState } from 'react';
import { EVIDENCE_TYPES, MAIN_TASKS, SKILLS, SUBJECTS, taskConfig } from '../lib/constants.js';
import { EVIDENCE_LEVEL_LABELS, LEVEL_LABELS, evaluateEvidence, normalizeEvidenceUrl } from '../lib/skillEngine.js';
import { createId, saveProfileEvaluation } from '../lib/dataService.js';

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
    evidenceHistory: [],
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

// Thêm / sửa đồ án. Mỗi thành viên khai nhiệm vụ + tối đa 3 kỹ năng của
// riêng mình; mỗi minh chứng là một thẻ có mô tả phần việc và điểm tự khai.
export default function ProjectFormPage({ initialProject, onSave, onDelete, onCancel }) {
  const isEditing = Boolean(initialProject);
  const [project, setProject] = useState(() => initialProject || emptyProject());
  const [errors, setErrors] = useState({});
  const [skillMessage, setSkillMessage] = useState('');
  const [evidenceType, setEvidenceType] = useState('GitHub');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [evidenceDescription, setEvidenceDescription] = useState('');
  const [evidenceSkills, setEvidenceSkills] = useState([]);
  const [evidenceSelfScore, setEvidenceSelfScore] = useState(2);
  const [editingEvidenceId, setEditingEvidenceId] = useState(null);
  const [evidenceError, setEvidenceError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const currentTask = taskConfig(project.mainTask);
  const selectableSkills = currentTask?.skills || [];

  const draftEvidence = useMemo(() => ({
    type: evidenceType,
    url: evidenceUrl,
    description: evidenceDescription,
    skills: evidenceSkills,
    selfScore: evidenceSelfScore,
  }), [evidenceType, evidenceUrl, evidenceDescription, evidenceSkills, evidenceSelfScore]);

  const draftEvidenceEvaluation = useMemo(
    () => (evidenceUrl.trim() ? evaluateEvidence(draftEvidence, project.mainTask) : null),
    [draftEvidence, evidenceUrl, project.mainTask],
  );

  function updateField(field, value) {
    setProject((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
  }

  function selectTask(taskValue) {
    const config = taskConfig(taskValue);
    setProject((current) => ({
      ...current,
      mainTask: taskValue,
      // Đổi nhiệm vụ thì bỏ kỹ năng ngoài bảng ánh xạ của nhiệm vụ mới.
      mainSkills: current.mainSkills.filter((skill) => config.skills.includes(skill)),
    }));
    setEvidenceSkills((current) => current.filter((skill) => config.skills.includes(skill)));
    setErrors((current) => ({ ...current, mainTask: '' }));
  }

  function toggleSkill(skill) {
    setSkillMessage('');
    setProject((current) => {
      if (current.mainSkills.includes(skill)) {
        return { ...current, mainSkills: current.mainSkills.filter((item) => item !== skill) };
      }
      if (current.mainSkills.length >= 3) {
        setSkillMessage('Đã chọn đủ 3 kỹ năng. Bỏ chọn một kỹ năng trước khi chọn thêm.');
        return current;
      }
      return { ...current, mainSkills: [...current.mainSkills, skill] };
    });
    setErrors((current) => ({ ...current, mainSkills: '' }));
  }

  function toggleEvidenceSkill(skill) {
    setEvidenceSkills((current) => {
      if (current.includes(skill)) return current.filter((item) => item !== skill);
      if (current.length >= 2) {
        setEvidenceError('Mỗi minh chứng chứng minh tối đa 2 kỹ năng.');
        return current;
      }
      return [...current, skill];
    });
  }

  function addHistory(current, action, detail) {
    return [
      ...(current.evidenceHistory || []),
      { id: createId(), action, detail, at: new Date().toISOString() },
    ];
  }

  function resetEvidenceDraft() {
    setEvidenceUrl('');
    setEvidenceDescription('');
    setEvidenceSkills([]);
    setEvidenceSelfScore(2);
    setEditingEvidenceId(null);
    setEvidenceError('');
  }

  function addEvidence() {
    const url = evidenceUrl.trim();
    if (!url) return setEvidenceError('Vui lòng dán link minh chứng.');
    if (!isValidUrl(url)) return setEvidenceError('Link minh chứng chưa đúng định dạng URL.');
    if (!evidenceDescription.trim()) {
      return setEvidenceError('Vui lòng mô tả bạn đã làm phần nào trong link này. Thiếu mô tả sẽ không tính điểm.');
    }
    if (evidenceSkills.length === 0) {
      return setEvidenceError('Vui lòng chọn ít nhất 1 kỹ năng mà minh chứng này chứng minh (tối đa 2).');
    }
    const isDuplicate = project.evidenceLinks.some(
      (evidence) => evidence.id !== editingEvidenceId
        && normalizeEvidenceUrl(evidence.url) === normalizeEvidenceUrl(url),
    );
    if (isDuplicate) {
      return setEvidenceError('Link này đã có trong đồ án, link trùng không tính hai lần.');
    }

    const card = {
      id: editingEvidenceId || createId(),
      type: evidenceType,
      url,
      description: evidenceDescription.trim(),
      skills: evidenceSkills,
      selfScore: evidenceSelfScore,
    };
    setProject((current) => ({
      ...current,
      evidenceLinks: editingEvidenceId
        ? current.evidenceLinks.map((evidence) => (evidence.id === editingEvidenceId ? { ...evidence, ...card } : evidence))
        : [...current.evidenceLinks, card],
      evidenceHistory: addHistory(
        current,
        editingEvidenceId ? 'Sửa minh chứng' : 'Thêm minh chứng',
        `${card.type}: ${card.url}`,
      ),
    }));
    resetEvidenceDraft();
    setErrors((current) => ({ ...current, evidenceLinks: '' }));
    return undefined;
  }

  function editEvidence(evidence) {
    setEditingEvidenceId(evidence.id);
    setEvidenceType(evidence.type);
    setEvidenceUrl(evidence.url);
    setEvidenceDescription(evidence.description || '');
    setEvidenceSkills(evidence.skills || []);
    setEvidenceSelfScore(evidence.selfScore || 2);
    setEvidenceError('');
  }

  function removeEvidence(evidence) {
    setProject((current) => ({
      ...current,
      evidenceLinks: current.evidenceLinks.filter((item) => item.id !== evidence.id),
      evidenceHistory: addHistory(current, 'Xóa minh chứng', `${evidence.type}: ${evidence.url}`),
    }));
    if (editingEvidenceId === evidence.id) resetEvidenceDraft();
  }

  function toggleReportEvidence(evidence) {
    setProject((current) => ({
      ...current,
      evidenceLinks: current.evidenceLinks.map((item) => (
        item.id === evidence.id ? { ...item, reported: !item.reported } : item
      )),
      evidenceHistory: addHistory(
        current,
        evidence.reported ? 'Gỡ báo cáo link' : 'Báo cáo link sai/hỏng',
        `${evidence.type}: ${evidence.url}`,
      ),
    }));
  }

  function validateForCompletion() {
    const nextErrors = {};
    if (!project.name.trim()) nextErrors.name = 'Vui lòng nhập tên đồ án.';
    if (!project.subject) nextErrors.subject = 'Vui lòng chọn môn học.';
    if (!project.role.trim()) nextErrors.role = 'Vui lòng nhập vai trò của bạn.';
    if (!project.mainTask) nextErrors.mainTask = 'Vui lòng chọn nhiệm vụ chính.';
    if (project.mainSkills.length === 0) nextErrors.mainSkills = 'Vui lòng chọn ít nhất 1 kỹ năng.';
    if (project.evidenceLinks.length === 0) {
      nextErrors.evidenceLinks = 'Đồ án Hoàn chỉnh cần ít nhất 1 thẻ minh chứng.';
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
            <input id="project-name" value={project.name} onChange={(event) => updateField('name', event.target.value)} placeholder="Ví dụ: Website quản lý thư viện" />
            {errors.name && <div className="field-error">{errors.name}</div>}
          </div>
        </div>

        <div className="form-row">
          <label htmlFor="project-subject">Môn</label>
          <div>
            <select id="project-subject" value={project.subject} onChange={(event) => updateField('subject', event.target.value)}>
              <option value="">Chọn môn học</option>
              {SUBJECTS.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
            </select>
            {errors.subject && <div className="field-error">{errors.subject}</div>}
          </div>
        </div>

        <div className="form-row">
          <label htmlFor="project-description">Mô tả ngắn</label>
          <textarea id="project-description" value={project.description} onChange={(event) => updateField('description', event.target.value)} placeholder="Mô tả ngắn về đồ án và phần việc của bạn" rows={3} />
        </div>

        <div className="form-row">
          <label htmlFor="project-role">Vai trò</label>
          <div>
            <input id="project-role" value={project.role} onChange={(event) => updateField('role', event.target.value)} placeholder="Ví dụ: Trưởng nhóm, lập trình viên, người thuyết trình" />
            {errors.role && <div className="field-error">{errors.role}</div>}
          </div>
        </div>

        <div className="form-row">
          <span className="form-label">Nhiệm vụ của bạn</span>
          <div>
            <div className="chip-row">
              {MAIN_TASKS.map((task) => (
                <button key={task.value} type="button" className={project.mainTask === task.value ? 'select-chip selected' : 'select-chip'} onClick={() => selectTask(task.value)}>
                  {task.label}
                </button>
              ))}
            </div>
            {currentTask && (
              <div className="muted">
                Ánh xạ kỹ năng: {currentTask.skills.join(' · ')}. Minh chứng: {currentTask.evidenceHint}
              </div>
            )}
            {errors.mainTask && <div className="field-error">{errors.mainTask}</div>}
          </div>
        </div>

        <div className="form-row">
          <span className="form-label">Kỹ năng của bạn (tối đa 3)</span>
          <div>
            {currentTask ? (
              <div className="chip-row">
                {selectableSkills.map((skill) => (
                  <button key={skill} type="button" className={project.mainSkills.includes(skill) ? 'select-chip selected' : 'select-chip'} onClick={() => toggleSkill(skill)}>
                    {skill}
                  </button>
                ))}
              </div>
            ) : (
              <div className="muted">Chọn nhiệm vụ trước để thấy nhóm kỹ năng được ánh xạ.</div>
            )}
            <div className="muted">Đã chọn {project.mainSkills.length}/3 kỹ năng</div>
            {skillMessage && <div className="field-warning">{skillMessage}</div>}
            {errors.mainSkills && <div className="field-error">{errors.mainSkills}</div>}
          </div>
        </div>

        <div className="form-row">
          <span className="form-label">Thẻ minh chứng</span>
          <div>
            <div className="chip-row">
              {EVIDENCE_TYPES.map((type) => (
                <button key={type} type="button" className={evidenceType === type ? 'select-chip selected' : 'select-chip'} onClick={() => setEvidenceType(type)}>
                  {type}
                </button>
              ))}
            </div>
            <div className="evidence-input-row">
              <input value={evidenceUrl} onChange={(event) => { setEvidenceUrl(event.target.value); setEvidenceError(''); }} placeholder="Dán link minh chứng..." aria-label="Dán link minh chứng" />
            </div>
            {currentTask && <div className="muted">{currentTask.evidenceExample}</div>}
            <textarea
              value={evidenceDescription}
              onChange={(event) => { setEvidenceDescription(event.target.value); setEvidenceError(''); }}
              placeholder="Bạn đã làm phần nào trong link này?"
              aria-label="Bạn đã làm phần nào trong link này?"
              rows={2}
              style={{ marginTop: 10 }}
            />
            <div className="muted" style={{ marginTop: 10 }}>Kỹ năng minh chứng này chứng minh (tối đa 2):</div>
            <div className="chip-row">
              {(project.mainSkills.length ? project.mainSkills : selectableSkills).map((skill) => (
                <button key={skill} type="button" className={evidenceSkills.includes(skill) ? 'select-chip selected' : 'select-chip'} onClick={() => toggleEvidenceSkill(skill)}>
                  {skill}
                </button>
              ))}
            </div>
            <div className="muted" style={{ marginTop: 10 }}>Điểm tự khai:</div>
            <div className="chip-row">
              {[1, 2, 3].map((score) => (
                <button key={score} type="button" className={evidenceSelfScore === score ? 'select-chip selected' : 'select-chip'} onClick={() => setEvidenceSelfScore(score)}>
                  {EVIDENCE_LEVEL_LABELS[score]}
                </button>
              ))}
              <span className="skill-tag">Tự khai</span>
            </div>
            <div className="evidence-input-row">
              <button type="button" className="secondary-button" onClick={addEvidence}>
                {editingEvidenceId ? 'Lưu thẻ minh chứng' : 'Thêm thẻ minh chứng'}
              </button>
              {editingEvidenceId && (
                <button type="button" className="text-button" onClick={resetEvidenceDraft}>Hủy sửa</button>
              )}
            </div>
            {evidenceError && <div className="field-error">{evidenceError}</div>}
            {draftEvidenceEvaluation && !draftEvidenceEvaluation.isValid && (
              <div className="field-warning">
                ⚠ {draftEvidenceEvaluation.reason} Minh chứng này sẽ không được tính điểm.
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
                      </div>
                      {evidence.description && <div>{evidence.description}</div>}
                      <div className="muted">
                        Chứng minh: {(evidence.skills || []).join(', ') || 'chưa khai'}
                        {' · '}Tự khai: {evidence.selfScore} ({EVIDENCE_LEVEL_LABELS[evidence.selfScore] || 'Ổn định'})
                        ))}
                        {evidence.reported && ' · Đang bị báo cáo, tạm ngừng tính điểm'}
                      </div>
                      {!evaluation.isValid && (
                        <div className="field-warning">⚠ {evaluation.reason}</div>
                      )}
                      <div className="chip-row" style={{ marginTop: 8 }}>
                        <button type="button" className="text-button" onClick={() => editEvidence(evidence)}>Sửa</button>
                        )}
                        <button type="button" className="text-button" onClick={() => toggleReportEvidence(evidence)}>
                          {evidence.reported ? 'Gỡ báo cáo' : 'Báo cáo link sai/hỏng'}
                        </button>
                        <button type="button" className="danger-text-button" onClick={() => removeEvidence(evidence)}>Xóa</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {errors.evidenceLinks && <div className="field-error">{errors.evidenceLinks}</div>}
            <div className="muted">Chỉ lưu link minh chứng, không tải lên hoặc lưu file. Trần 2 minh chứng hợp lệ cho mỗi kỹ năng trong đồ án.</div>

            {(project.evidenceHistory || []).length > 0 && (
              <div style={{ marginTop: 16 }}>
                <strong>Lịch sử sửa/xóa minh chứng</strong>
                <ul className="evidence-list">
                  {[...project.evidenceHistory].reverse().map((entry) => (
                    <li key={entry.id}>
                      {entry.action}: {entry.detail}
                      <span className="evidence-level">{new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(entry.at))}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="form-actions">
          <button type="button" className="secondary-button" onClick={() => handleSave('draft')} disabled={isSaving}>Lưu nháp</button>
          <button type="button" className="primary-button" onClick={() => handleSave('completed')} disabled={isSaving}>
            {isSaving ? 'Đang lưu…' : 'Hoàn chỉnh'}
          </button>
        </div>

        <div className="form-actions secondary-actions">
          <button type="button" className="text-button" onClick={onCancel} disabled={isSaving}>Quay lại danh sách</button>
          {isEditing && (
            <button type="button" className="danger-text-button" onClick={handleDelete} disabled={isSaving}>Xóa đồ án</button>
          )}
        </div>
      </form>
    </div>
  );
}

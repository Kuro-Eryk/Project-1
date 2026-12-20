import { useMemo, useState } from 'react';
import RadarChart from '../components/RadarChart.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import { buildSkillSuggestions, EVIDENCE_LEVEL_LABELS, LEVEL_LABELS } from '../lib/skillEngine.js';

// Nhãn mức có màu nền riêng, ví dụ "Đã thể hiện rõ" nền xanh biển chữ trắng.
function LevelBadge({ item }) {
  return <span className={`level-badge level-${item.proposedLevel}`}>{item.proposedLabel}</span>;
}

function suggestionReason(item, kind) {
  if (kind === 'strength') {
    return <>Mức <LevelBadge item={item} /> từ {item.contributions.length} đồ án hoàn chỉnh có minh chứng hợp lệ.</>;
  }
  if (kind === 'weakness') return 'Chưa có minh chứng hợp lệ, cần bổ sung đồ án hoặc link minh chứng.';
  return <>Mức <LevelBadge item={item} />, là kỹ năng có minh chứng thấp nhất hiện tại.</>;
}

function SuggestionCard({ title, className, items, kind, emptyText, onSelectSkill }) {
  return (
    <section className={`card suggestion-card ${className}`}>
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p className="muted">{emptyText}</p>
      ) : (
        items.map((item) => (
          <button key={item.skill} type="button" className="suggestion-item" onClick={() => onSelectSkill(item.skill)}>
            <strong>
              {item.skill}
              {kind === 'weakness' && <span className="bouncing-alert"> Cần cải thiện ngay!!!</span>}
            </strong>
            <span>{suggestionReason(item, kind)}</span>
          </button>
        ))
      )}
    </section>
  );
}

// Tổng quan: radar 6 kỹ năng + 3 thẻ gợi ý + đồ án gần đây.
export default function DashboardPage({ projects, skillWeb, theme, onNavigate, onOpenProject, onConfirmSkill }) {
  const [selectedSkill, setSelectedSkill] = useState(skillWeb[0]?.skill);
  const suggestions = useMemo(() => buildSkillSuggestions(skillWeb), [skillWeb]);
  const selected = skillWeb.find((item) => item.skill === selectedSkill) || skillWeb[0];
  const recentProjects = [...projects]
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .slice(0, 3);
  const pendingConfirmations = skillWeb.filter(
    (item) => item.isUnconfirmed || item.needsReconfirmation,
  );

  return (
    <div className="page">
      <div className="dashboard-grid">
        <section className="card overview-panel">
          <h2>Tổng quan kỹ năng</h2>
          <RadarChart skillWeb={skillWeb} theme={theme} onSelectSkill={setSelectedSkill} />

          <div className="skill-chip-row">
            {skillWeb.map((item) => (
              <button
                key={item.skill}
                type="button"
                className={selected?.skill === item.skill ? 'skill-chip selected' : 'skill-chip'}
                onClick={() => setSelectedSkill(item.skill)}
              >
                {item.skill}: <LevelBadge item={item} />
                {(item.isUnconfirmed || item.needsReconfirmation) && ' · cần xác nhận'}
              </button>
            ))}
          </div>


          {pendingConfirmations.length > 0 && (
            <div className="confirm-banner">
              <span>
                Hệ thống đã đề xuất mức mới cho {pendingConfirmations.length} kỹ năng.
                Vui lòng xem chi tiết và xác nhận.
              </span>
            </div>
          )}

          {selected && (
            <div className="skill-detail">
              <div className="skill-detail-head">
                <div>
                  <h3>{selected.skill}</h3>
                  <p>
                    {selected.confirmedLabel && selected.confirmedLabel === selected.proposedLabel ? (
                      <>Đã xác nhận: <strong>{selected.confirmedLabel}</strong> (đề xuất hiện tại trùng mức này)</>
                    ) : (
                      <>
                        Mức đề xuất: <strong>{selected.proposedLabel}</strong>
                        {selected.confirmedLabel && <> · Đã xác nhận: <strong>{selected.confirmedLabel}</strong></>}
                      </>
                    )}
                    {selected.needsReconfirmation && <span className="warning-text"> · Dữ liệu đã đổi, cần xác nhận lại</span>}
                    {selected.isUnconfirmed && <span className="warning-text"> · Chưa xác nhận</span>}
                  </p>
                </div>
                {(selected.isUnconfirmed || selected.needsReconfirmation) && (
                  <button type="button" className="primary-button" onClick={() => onConfirmSkill(selected.skill)}>
                    Xác nhận mức này
                  </button>
                )}
              </div>

              {selected.contributions.length === 0 ? (
                <p className="muted">
                  Chưa có đồ án Hoàn chỉnh nào có minh chứng hợp lệ cho kỹ năng này.
                  Thêm đồ án, chọn kỹ năng chính và gắn minh chứng khớp nhiệm vụ để mạng nhện cập nhật.
                </p>
              ) : (
                selected.contributions.map((contribution) => (
                  <div key={contribution.projectId} className="contribution">
                    <strong>{contribution.projectName}</strong>
                    <div className="muted">
                      Môn: {contribution.subject} · Nhiệm vụ: {contribution.mainTaskLabel}
                    </div>
                    <ul className="evidence-list">
                      {contribution.evidence.map((evidence) => (
                        <li key={evidence.id || evidence.url}>
                          <a href={evidence.url} target="_blank" rel="noreferrer">
                            {evidence.type}: {evidence.url}
                          </a>
                          {evidence.description && <span className="evidence-level">{evidence.description}</span>}
                          <span className="evidence-level">
                            <span className={evidence.evaluation.score === 0 ? 'alert-text' : undefined}>
                              {EVIDENCE_LEVEL_LABELS[evidence.evaluation.score]}
                            </span>
                            {' · '}<span className="skill-tag">Tự khai</span>
                            {evidence.skills?.length ? ` · Chứng minh: ${evidence.skills.join(', ')}` : ''}
                            {' — '}{evidence.evaluation.reason}
                          </span>
                        </li>
                      ))}
                      {contribution.invalidEvidence.map((evidence) => (
                        <li key={evidence.id || evidence.url} className="invalid-evidence">
                          {evidence.type}: {evidence.url}
                          <span className="evidence-level">
                            Không tính điểm — {evidence.evaluation.reason}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        <div className="suggestion-column">
          <SuggestionCard
            title="Điểm mạnh"
            className="strength"
            items={suggestions.strengths}
            kind="strength"
            emptyText="Chưa có kỹ năng nào có minh chứng hợp lệ."
            onSelectSkill={setSelectedSkill}
          />
          <SuggestionCard
            title="Điểm yếu"
            className="weakness"
            items={suggestions.weaknesses}
            kind="weakness"
            emptyText="Mọi kỹ năng đều đã có minh chứng. Tốt lắm!"
            onSelectSkill={setSelectedSkill}
          />
          <SuggestionCard
            title="Cần cải thiện"
            className="improvement"
            items={suggestions.improvements}
            kind="improvement"
            emptyText="Chưa xác định được kỹ năng cần cải thiện thêm."
            onSelectSkill={setSelectedSkill}
          />
        </div>
      </div>

      <section className="recent-section">
        <div className="section-head">
          <h2>Đồ án gần đây</h2>
          {projects.length > 0 && (
            <button type="button" className="text-button" onClick={() => onNavigate('projects')}>
              Xem tất cả
            </button>
          )}
        </div>
        {recentProjects.length === 0 ? (
          <div className="card empty-state">
            <p>Bạn chưa có đồ án nào. Thêm đồ án đầu tiên để mạng nhện kỹ năng bắt đầu hình thành.</p>
            <button type="button" className="primary-button" onClick={() => onNavigate('project-form')}>
              Thêm đồ án đầu tiên
            </button>
          </div>
        ) : (
          <div className="recent-grid">
            {recentProjects.map((project) => (
              <ProjectCard key={project.id} project={project} onOpen={onOpenProject} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

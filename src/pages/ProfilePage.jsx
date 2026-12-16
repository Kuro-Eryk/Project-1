import { useState } from 'react';

const LINK_FIELDS = [
  { key: 'githubUrl', label: 'GitHub', icon: '⌘', placeholder: 'https://github.com/ten-cua-ban' },
  { key: 'linkedinUrl', label: 'LinkedIn', icon: 'in', placeholder: 'https://www.linkedin.com/in/ten-cua-ban' },
  { key: 'portfolioUrl', label: 'Portfolio cá nhân', icon: '◎', placeholder: 'https://portfolio-cua-ban.example.com' },
];

function isValidOptionalUrl(value) {
  if (!value.trim()) return true;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

// Hồ sơ: chỉ gắn link portfolio bên ngoài, web không tự dựng trang portfolio.
export default function ProfilePage({ profile, onSaveProfile }) {
  const [form, setForm] = useState(profile);
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const initial = (form.displayName || form.email || 'S').trim().charAt(0).toUpperCase();

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setSuccessMessage('');
  }

  async function handleSave() {
    const nextErrors = {};
    if (!form.displayName.trim()) nextErrors.displayName = 'Vui lòng nhập tên hiển thị.';
    LINK_FIELDS.forEach(({ key, label }) => {
      if (!isValidOptionalUrl(form[key])) {
        nextErrors[key] = `Link ${label} chưa đúng định dạng URL.`;
      }
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSaving(true);
    try {
      await onSaveProfile({ ...form, displayName: form.displayName.trim() });
      setSuccessMessage('Đã lưu hồ sơ thành công.');
    } catch (saveError) {
      setErrors({ form: saveError.message || 'Chưa lưu được hồ sơ. Vui lòng thử lại.' });
    } finally {
      setIsSaving(false);
    }
  }

  const mainExternalLink = form.portfolioUrl.trim() || form.githubUrl.trim() || form.linkedinUrl.trim();

  return (
    <div className="page narrow-page">
      <h1 className="page-title">Hồ sơ</h1>
      <p className="page-subtitle">Quản lý thông tin cá nhân của bạn</p>

      <section className="card profile-card">
        <div className="profile-head">
          <div className="avatar large" aria-hidden="true">{initial}</div>
          <div>
            <strong>{form.displayName || 'Sinh viên'}</strong>
            <div className="muted">{form.email}</div>
          </div>
        </div>

        <label className="field">
          <span>Tên hiển thị</span>
          <input
            value={form.displayName}
            onChange={(event) => updateField('displayName', event.target.value)}
            placeholder="Tên hiển thị của bạn"
          />
          {errors.displayName && <span className="field-error">{errors.displayName}</span>}
        </label>

        <h2 className="profile-section-title">Liên kết Portfolio bên ngoài</h2>
        <div className="profile-links">
          {LINK_FIELDS.map(({ key, label, icon, placeholder }) => (
            <label key={key} className="field">
              <span className="profile-link-label"><span aria-hidden="true">{icon}</span> {label}</span>
              <span className="profile-link-row">
                <input
                  value={form[key]}
                  onChange={(event) => updateField(key, event.target.value)}
                  placeholder={placeholder}
                />
                <button
                  type="button"
                  className="secondary-button"
                  disabled={!form[key].trim() || !isValidOptionalUrl(form[key])}
                  onClick={() => window.open(form[key].trim(), '_blank', 'noopener,noreferrer')}
                >
                  Mở
                </button>
              </span>
              {errors[key] && <span className="field-error">{errors[key]}</span>}
            </label>
          ))}
        </div>

        {errors.form && <div className="form-error">{errors.form}</div>}
        {successMessage && <div className="form-success" role="status">{successMessage}</div>}

        <div className="form-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={!mainExternalLink || !isValidOptionalUrl(mainExternalLink)}
            onClick={() => window.open(mainExternalLink, '_blank', 'noopener,noreferrer')}
          >
            Mở link
          </button>
          <button type="button" className="primary-button" onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Đang lưu…' : 'Lưu'}
          </button>
        </div>
        {!mainExternalLink && (
          <p className="muted">Thêm ít nhất một link GitHub, LinkedIn hoặc Portfolio để nút “Mở link” hoạt động.</p>
        )}
      </section>
    </div>
  );
}

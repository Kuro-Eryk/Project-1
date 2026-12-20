import { useState } from 'react';
import ThemeToggle from '../components/ThemeToggle.jsx';
import SpiderWebDecoration, { SpiderLogo } from '../components/SpiderWebDecoration.jsx';
import { resetPassword, signIn, signUp } from '../lib/dataService.js';
import { isSupabaseConfigured } from '../lib/supabaseClient.js';

// Màn đăng ký / đăng nhập bằng email + mật khẩu (Supabase Auth khi đã cấu hình).
export default function AuthPage({ theme, onThemeChange, onAuthenticated, initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode); // login | register | forgot
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');

    if (mode === 'register' && !displayName.trim()) {
      setError('Vui lòng nhập tên hiển thị.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Email chưa đúng định dạng. Vui lòng kiểm tra lại.');
      return;
    }
    if (mode !== 'forgot' && password.length < 6) {
      setError('Mật khẩu cần ít nhất 6 ký tự.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'forgot') {
        setNotice(await resetPassword(email));
      } else if (mode === 'register') {
        const result = await signUp({ displayName: displayName.trim(), email, password });
        if (result.needsEmailConfirmation) {
          setNotice('Đăng ký thành công. Vui lòng kiểm tra email để xác nhận tài khoản rồi đăng nhập.');
          setMode('login');
        } else {
          onAuthenticated(result.user);
        }
      } else {
        onAuthenticated(await signIn({ email, password }));
      }
    } catch (submitError) {
      // Đăng nhập sai: ở lại màn, giữ nguyên email đã nhập.
      setError(submitError.message || 'Có lỗi xảy ra. Vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function useDemoAccount() {
    setError('');
    setNotice('');
    setIsSubmitting(true);
    const demoEmail = 'demo@spiderweb.vn';
    const demoPassword = '123456';
    setEmail(demoEmail);
    setPassword(demoPassword);
    try {
      try {
        onAuthenticated(await signIn({ email: demoEmail, password: demoPassword }));
      } catch {
        const result = await signUp({ displayName: 'Sinh viên demo', email: demoEmail, password: demoPassword });
        if (result.user) onAuthenticated(result.user);
        else setNotice('Tài khoản demo cần xác nhận email trên Supabase trước khi đăng nhập.');
      }
    } catch (demoError) {
      setError(demoError.message || 'Chưa mở được tài khoản demo.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const title = mode === 'login' ? 'Đăng nhập' : mode === 'register' ? 'Đăng ký' : 'Quên mật khẩu';

  return (
    <div className="auth-shell">
      <SpiderWebDecoration />
      <header className="app-header">
        <div className="brand">
          <SpiderLogo />
          <span>Spider Web</span>
        </div>
        <ThemeToggle theme={theme} onChange={onThemeChange} />
      </header>

      <main className="auth-main">
        <form className="card auth-card" onSubmit={handleSubmit}>
          <h1>{title}</h1>
          <p className="auth-subtitle">Quản lý đồ án và xem mạng nhện kỹ năng của bạn.</p>

          {mode === 'register' && (
            <>
            <label className="field">
              <span>Tên hiển thị</span>
              <span className="input-with-icon">
                <span aria-hidden="true">◉</span>
                <input
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn A"
                  autoComplete="name"
                />
              </span>
            </label>
            </>
          )}

          <label className="field">
            <span>Email</span>
            <span className="input-with-icon">
              <span aria-hidden="true">✉</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Email"
                autoComplete="email"
              />
            </span>
          </label>

          {mode !== 'forgot' && (
            <label className="field">
              <span>Mật khẩu</span>
              <span className="input-with-icon">
                <span aria-hidden="true">🔒</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Nhập mật khẩu"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  className="eye-button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? '🙈' : '👁'}
                </button>
              </span>
            </label>
          )}

          {error && <div className="form-error" role="alert">{error}</div>}
          {notice && <div className="form-success" role="status">{notice}</div>}

          <button type="submit" className="primary-button full-width" disabled={isSubmitting}>
            {isSubmitting ? 'Đang xử lý…' : title}
          </button>

          <div className="auth-links">
            {mode === 'login' ? (
              <>
                <span>Chưa có tài khoản?{' '}
                  <button type="button" className="text-button" onClick={() => { setMode('register'); setError(''); }}>
                    Đăng ký
                  </button>
                </span>
                <button type="button" className="text-button" onClick={() => { setMode('forgot'); setError(''); }}>
                  Quên mật khẩu?
                </button>
              </>
            ) : (
              <span>Đã có tài khoản?{' '}
                <button type="button" className="text-button" onClick={() => { setMode('login'); setError(''); }}>
                  Đăng nhập
                </button>
              </span>
            )}
          </div>

          <button type="button" className="secondary-button full-width" onClick={useDemoAccount} disabled={isSubmitting}>
            Dùng tài khoản demo
          </button>
          {!isSupabaseConfigured && (
            <p className="demo-note">
              Chưa cấu hình Supabase trong .env nên Spider Web đang chạy demo cục bộ trên trình duyệt này.
            </p>
          )}
        </form>
      </main>
    </div>
  );
}

import { useState } from 'react';
import ThemeToggle from './ThemeToggle.jsx';
import SpiderWebDecoration, { SpiderLogo } from './SpiderWebDecoration.jsx';

const MENU_ITEMS = [
  { key: 'dashboard', label: 'Tổng quan', icon: '◎' },
  { key: 'projects', label: 'Đồ án', icon: '▦' },
  { key: 'project-form', label: 'Thêm đồ án', icon: '＋' },
  { key: 'profile', label: 'Hồ sơ', icon: '◉' },
];

// Khung chung sau đăng nhập: header + sidebar trái (điện thoại thu gọn thành menu).
export default function Layout({ user, profile, theme, onThemeChange, page, onNavigate, onSignOut, children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const displayName = profile?.displayName || user?.displayName || 'Sinh viên';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'S';

  function goTo(nextPage) {
    setMenuOpen(false);
    onNavigate(nextPage);
  }

  return (
    <div className="app-shell">
      <SpiderWebDecoration />
      <header className="app-header">
        <button type="button" className="brand" onClick={() => goTo('dashboard')}>
          <SpiderLogo />
          <span>Spider Web</span>
        </button>
        <div className="header-actions">
          <button
            type="button"
            className="menu-button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Mở menu"
          >
            ☰
          </button>
          <ThemeToggle theme={theme} onChange={onThemeChange} />
        </div>
      </header>

      <div className="app-body">
        <aside className={menuOpen ? 'sidebar open' : 'sidebar'}>
          <div className="sidebar-user">
            <div className="avatar" aria-hidden="true">{initial}</div>
            <div>
              <div className="sidebar-name">{displayName}</div>
              <div className="sidebar-email">{user?.email}</div>
            </div>
          </div>
          <nav className="sidebar-menu">
            {MENU_ITEMS.map((item) => (
              <button
                key={item.key}
                type="button"
                className={page === item.key || (item.key === 'projects' && page === 'project-edit') ? 'menu-item active' : 'menu-item'}
                onClick={() => goTo(item.key)}
              >
                <span className="menu-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </nav>
          <button type="button" className="menu-item logout" onClick={onSignOut}>
            <span className="menu-icon" aria-hidden="true">↩</span>
            Đăng xuất
          </button>
        </aside>
        <main className="app-main">{children}</main>
      </div>
    </div>
  );
}

// Một nút gạt duy nhất: ấn mặt trời thì sáng, ấn mặt trăng thì tối.
// Viên nền xanh lướt sang phải khi chuyển tối, lướt ngược lại khi về sáng.
export default function ThemeToggle({ theme, onChange }) {
  return (
    <div className={`theme-toggle ${theme}`} role="group" aria-label="Chế độ sáng tối">
      <span className="theme-thumb" aria-hidden="true" />
      <button
        type="button"
        className={theme === 'light' ? 'theme-icon active' : 'theme-icon'}
        onClick={() => onChange('light')}
        aria-label="Chế độ sáng"
        title="Chế độ sáng"
      >
        ☀
      </button>
      <button
        type="button"
        className={theme === 'dark' ? 'theme-icon active' : 'theme-icon'}
        onClick={() => onChange('dark')}
        aria-label="Chế độ tối"
        title="Chế độ tối"
      >
        ⏾
      </button>
    </div>
  );
}

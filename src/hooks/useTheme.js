import { useEffect, useState } from 'react';

// Theme sáng/tối: nhớ lựa chọn ở localStorage, mặc định theo hệ điều hành.
export function useTheme() {
  const [theme, setTheme] = useState(
    () => document.documentElement.dataset.theme || 'light',
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('spider-web-theme', theme);
  }, [theme]);

  return { theme, setTheme };
}

import { useEffect, useState } from 'react';

const THEME_STORAGE_KEY = 'dongbei_drill_v1_theme';
const VALID_THEMES = new Set(['warm', 'light', 'dark']);

function readSavedTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && VALID_THEMES.has(saved)) {
      return saved;
    }
  } catch {
    // 忽略隐私模式下 localStorage 不可用异常
  }
  return 'warm';
}

const THEME_META_COLORS = {
  warm: '#f5f0e4',
  light: '#f4f6f9',
  dark: '#131720',
};

export function useTheme() {
  const [theme, setThemeState] = useState(readSavedTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_META_COLORS[theme] || THEME_META_COLORS.warm);
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const setTheme = (nextTheme) => {
    if (VALID_THEMES.has(nextTheme)) {
      setThemeState(nextTheme);
    }
  };

  return { theme, setTheme };
}

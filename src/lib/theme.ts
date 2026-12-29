import { useState } from 'react';

type Theme = 'light' | 'dark';
const KEY = 'fssa_theme';

/** index.html sets the first value: the saved choice, else the device's. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  );
  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private browsing: the choice lasts until the page is closed.
    }
    setTheme(next);
  };
  return { theme, toggle };
}

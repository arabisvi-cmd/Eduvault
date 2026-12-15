import { useState, useEffect } from 'react';

export function useTheme() {
  const [colorTheme, setColorTheme] = useState(() => {
    if (typeof document !== 'undefined') {
      const attr = document.documentElement.getAttribute('data-theme');
      if (attr === 'light' || attr === 'dark') return attr;
    }
    return 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', colorTheme);
    try {
      localStorage.setItem('eduvault-theme', colorTheme);
    } catch {
      /* ignored */
    }
  }, [colorTheme]);

  const toggleColorTheme = () => {
    setColorTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  };

  return { colorTheme, toggleColorTheme };
}

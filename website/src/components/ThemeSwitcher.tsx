'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Moon, Sun, Terminal } from 'lucide-react';

type ThemeId = 'full-black' | 'dark' | 'sepia' | 'light';

const THEMES: { id: ThemeId; title: string; icon: React.ReactNode }[] = [
  { id: 'full-black', title: 'Terminal Black & Blue', icon: <Terminal size={13} /> },
  { id: 'dark', title: 'Dark Theme', icon: <Moon size={13} /> },
  { id: 'sepia', title: 'Sepia Reading', icon: <BookOpen size={13} /> },
  { id: 'light', title: 'Light Theme', icon: <Sun size={13} /> },
];

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState<ThemeId>('full-black');

  useEffect(() => {
    const saved = window.localStorage.getItem('nodir_web_theme') as ThemeId | null;
    const initial = saved && THEMES.some((t) => t.id === saved) ? saved : 'full-black';
    setTheme(initial);
    document.documentElement.setAttribute('data-theme', initial);
  }, []);

  const handleSelect = (next: ThemeId) => {
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      window.localStorage.setItem('nodir_web_theme', next);
    } catch {}
  };

  return (
    <div className="theme-pill" role="group" aria-label="Theme Switcher">
      {THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`theme-btn ${theme === t.id ? 'active' : ''}`}
          onClick={() => handleSelect(t.id)}
          title={t.title}
          aria-label={t.title}
        >
          {t.icon}
        </button>
      ))}
    </div>
  );
}

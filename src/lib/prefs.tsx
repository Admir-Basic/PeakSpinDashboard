'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { SIDEBAR_COOKIE, THEME_COOKIE, type Theme } from './prefs-shared';

export type { Theme } from './prefs-shared';

/**
 * Izgled dashboarda: tema (svijetla / tamna / kao sistem) i sklopljen sidebar. Čuva se u kolačićima, pa ih
 * server (layout) zna već pri prvom crtanju i nema treptanja (vidi `src/app/layout.tsx`).
 */
const setCookie = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
};
const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;
const apply = (t: Theme) => document.documentElement.classList.toggle('dark', t === 'dark' || (t === 'system' && systemDark()));

interface Prefs {
  theme: Theme;
  setTheme: (t: Theme) => void;
  collapsed: boolean;
  toggleSidebar: () => void;
}
const Ctx = createContext<Prefs>({ theme: 'system', setTheme: () => {}, collapsed: false, toggleSidebar: () => {} });

export function PrefsProvider({ initialTheme, initialCollapsed, children }: { initialTheme: Theme; initialCollapsed: boolean; children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(initialTheme);
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    setCookie(THEME_COOKIE, t);
    apply(t);
  }, []);
  const toggleSidebar = useCallback(() => {
    setCollapsed((c) => {
      setCookie(SIDEBAR_COOKIE, c ? 'open' : 'collapsed');
      return !c;
    });
  }, []);

  // "kao sistem": prati promjenu teme operativnog sistema
  useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => apply('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [theme]);

  // Ctrl/Cmd + B sklapa i otvara sidebar
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [toggleSidebar]);

  return <Ctx.Provider value={{ theme, setTheme, collapsed, toggleSidebar }}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);

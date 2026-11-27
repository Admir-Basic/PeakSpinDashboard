'use client';

import { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'bs' | 'en';

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'bs', setLang: () => {} });

/** Jezik labela iz šeme (bs/en). UI admina je na bosanskom. */
export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('bs');
  useEffect(() => {
    try {
      const saved = localStorage.getItem('admin-lang');
      if (saved === 'bs' || saved === 'en') setLangState(saved);
    } catch {}
  }, []);
  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem('admin-lang', l);
    } catch {}
  };
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);

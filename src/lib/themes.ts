'use client';

import { THEMES, THEME_IDS, type CatalogTheme } from '@peakspin/rules-schema';
import { useEffect, useState } from 'react';
import { getRewards } from '@/lib/api';

/**
 * Teme za izbor u formama (poglavlje, nagrada, sezona): kupovne ugrađene teme i teme iz kataloga
 * (economy.catalogThemes iz snimljenih pravila nagrada). Katalog se učita jednom po otvaranju dashboarda.
 */
let cached: Promise<CatalogTheme[]> | null = null;
const loadCatalog = () =>
  (cached ??= getRewards().then((r) => (r.ok ? ((r.data.rules as { economy?: { catalogThemes?: CatalogTheme[] } }).economy?.catalogThemes ?? []) : [])));
/** poslije snimanja pravila nagrada (novi katalog) */
export const resetThemeOptions = () => {
  cached = null;
};

export function useThemeOptions(): { value: string; label: string }[] {
  const [catalog, setCatalog] = useState<CatalogTheme[]>([]);
  useEffect(() => {
    let live = true;
    void loadCatalog().then((c) => live && setCatalog(c));
    return () => {
      live = false;
    };
  }, []);
  return [
    ...THEME_IDS.filter((id) => !THEMES[id].free).map((id) => ({ value: id, label: THEMES[id].name.bs })),
    ...catalog.filter((t) => !(THEME_IDS as readonly string[]).includes(t.id)).map((t) => ({ value: t.id, label: `${t.name.bs} (katalog${t.enabled ? '' : ', isključena'})` })),
  ];
}

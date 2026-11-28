/**
 * Imena kolačića za izgled dashboarda. Odvojeno od `prefs.tsx` ('use client'): server komponenta (layout) iz
 * klijentskog modula dobije referencu, a ne vrijednost, pa bi kolačić tražila pod pogrešnim imenom.
 */
export const THEME_COOKIE = 'admin-theme';
export const SIDEBAR_COOKIE = 'admin-sidebar';
export type Theme = 'light' | 'dark' | 'system';

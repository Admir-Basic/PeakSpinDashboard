'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Nova verzija stranice (Admir 2026-12-16). Ista kopija je u ../website i ../dashboard (src/lib/update-watch.ts).
 *
 * Build upiše oznaku u public/version.json (scripts/build-id.mjs), a stranica zna svoju (NEXT_PUBLIC_BUILD_ID).
 * Provjera svake minute i kad se prozor vrati u fokus. Kad stigne nova verzija:
 * - niko ništa ne radi (nijedno polje nije promijenjeno od ulaska u njega, nema fokusa u polju, otvorenog prozora
 *   ni `data-update-busy`, a zadnjih 8 s nije bilo dodira, tipke ni skrola): stranica se sama osvježi i vrati na
 *   isto mjesto skrola;
 * - nešto se radi: `busy` = true, ekran pokaže traku dole sa dugmetom za osvježavanje;
 * - prelazak na drugu stranicu (link ili router) ide punim učitavanjem, pa se nova verzija pokupi.
 * U razvoju (`dev`) provjere nema.
 */

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? 'dev';
const CHECK_MS = 60_000;
const QUIET_MS = 8_000;
const SCROLL_KEY = 'update-watch:scroll';
/** verzija za koju je stranica već učitana iznova; ako je i dalje stara (keš), ne pokušava opet (bez petlje) */
const TRIED_KEY = 'update-watch:tried';
let newId = '';

const EDITABLE = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
/** otvoren prozor ili element koji sam kaže da se radi (`data-update-busy`) */
const BUSY_UI = '[role="dialog"], [role="alertdialog"], dialog[open], [data-update-busy]';

const valueOf = (el: HTMLElement) => (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement ? el.value : (el.textContent ?? ''));

function isEditable(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLInputElement) return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'image', 'hidden'].includes(el.type);
  return el.matches(EDITABLE);
}

/** Osvježi i zapamti skrol (vrati ga `restoreScroll` poslije učitavanja). */
export function reloadNow() {
  try {
    if (newId) sessionStorage.setItem(TRIED_KEY, newId);
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ path: location.pathname + location.search, y: window.scrollY }));
  } catch {}
  location.reload();
}

function restoreScroll() {
  try {
    const raw = sessionStorage.getItem(SCROLL_KEY);
    if (!raw) return;
    sessionStorage.removeItem(SCROLL_KEY);
    const { path, y } = JSON.parse(raw) as { path: string; y: number };
    if (path !== location.pathname + location.search || !(y > 0)) return;
    // sadržaj se nekad dopuni poslije prvog crtanja: pokušaj par puta
    let n = 0;
    const go = () => {
      window.scrollTo({ top: y, behavior: 'instant' });
      if (++n < 5 && Math.abs(window.scrollY - y) > 2) setTimeout(go, 120);
    };
    requestAnimationFrame(go);
  } catch {}
}

export function useUpdateWatch(): { busy: boolean; dismiss: () => void } {
  const pathname = usePathname();
  const pending = useRef(false);
  /** polja koja je igrač dirao i njihova vrijednost prije toga (promijenjeno polje = nešto se radi) */
  const touched = useRef(new Map<HTMLElement, string>());
  const lastActive = useRef(0);
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    restoreScroll();
  }, []);

  // na drugoj stranici ništa nije uneseno; ako je nova verzija već poznata, ova stranica se učita iznova
  const firstPath = useRef(pathname);
  useEffect(() => {
    if (pathname === firstPath.current) return;
    firstPath.current = pathname;
    touched.current.clear();
    setDismissed(false);
    if (pending.current) reloadNow();
  }, [pathname]);

  const isBusy = useCallback(() => {
    if (isEditable(document.activeElement) || document.querySelector(BUSY_UI)) return true;
    for (const [el, before] of touched.current) {
      if (!el.isConnected) touched.current.delete(el);
      else if (valueOf(el) !== before) return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (BUILD === 'dev') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastCheck = 0;

    // dok čeka: osvježi čim se ništa ne radi, inače traka
    const settle = () => {
      if (!pending.current) return;
      if (timer) clearTimeout(timer);
      timer = null;
      if (isBusy()) {
        setBusy(true);
        timer = setTimeout(settle, 2000);
        return;
      }
      if (document.hidden || Date.now() - lastActive.current >= QUIET_MS) return reloadNow();
      setBusy(false);
      timer = setTimeout(settle, 1500);
    };

    const check = async () => {
      if (pending.current) return settle();
      if (Date.now() - lastCheck < 10_000) return;
      lastCheck = Date.now();
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const v = (await res.json()) as { id?: string };
        let tried = '';
        try {
          tried = sessionStorage.getItem(TRIED_KEY) ?? '';
        } catch {}
        if (v.id && v.id !== BUILD && v.id !== tried) {
          newId = v.id;
          pending.current = true;
          settle();
        }
      } catch {}
    };

    const active = () => (lastActive.current = Date.now());
    // vrijednost polja pri prvom ulasku u njega (poslije slanja forma se isprazni, pa više nije "promijenjeno")
    const touch = (e: Event) => {
      const el = e.target as HTMLElement;
      if (isEditable(el) && !touched.current.has(el)) touched.current.set(el, e.type === 'focusin' ? valueOf(el) : '');
    };
    // link na drugu stranicu ovog sajta: puno učitavanje (prije Next routera, zato capture na window)
    const click = (e: MouseEvent) => {
      if (!pending.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        sessionStorage.setItem(TRIED_KEY, newId);
      } catch {}
      location.assign(url.href);
    };
    const visible = () => {
      if (!document.hidden) check();
      else settle();
    };

    const opts = { capture: true, passive: true } as const;
    for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const) window.addEventListener(ev, active, opts);
    window.addEventListener('focusin', touch, true);
    window.addEventListener('input', touch, true);
    window.addEventListener('click', click, true);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', visible);
    const iv = setInterval(check, CHECK_MS);
    check();
    return () => {
      for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const) window.removeEventListener(ev, active, opts);
      window.removeEventListener('focusin', touch, true);
      window.removeEventListener('input', touch, true);
      window.removeEventListener('click', click, true);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', visible);
      clearInterval(iv);
      if (timer) clearTimeout(timer);
    };
  }, [isBusy]);

  return { busy: busy && !dismissed, dismiss: () => setDismissed(true) };
}

'use client';

import { type LucideIcon, Bell, Crown, ShieldCheck, Smartphone, CalendarRange, Coins, Gauge, Globe, Grid3x3, LogOut, Mail, Map, Monitor, Moon, PanelLeftClose, PanelLeftOpen, ScrollText, ShoppingCart, Sun, Target, Trophy, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logout } from '@/app/login/actions';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useLang } from '@/lib/lang';
import { usePrefs, type Theme } from '@/lib/prefs';

type Item = { href: string; label: string; icon: LucideIcon };
const SECTIONS: { title: string; items: Item[] }[] = [
  { title: '', items: [{ href: '/', label: 'Pregled', icon: Gauge }] },
  {
    title: 'Sadržaj',
    items: [
      { href: '/rulesets', label: 'Pravila (RuleSet)', icon: ScrollText },
      { href: '/layouts', label: 'Nivoi (Solitaire)', icon: Grid3x3 },
      { href: '/campaigns', label: 'Kampanje', icon: Map },
    ],
  },
  {
    title: 'Igrači i nagrade',
    items: [
      { href: '/players', label: 'Igrači', icon: Users },
      { href: '/countries', label: 'Države', icon: Globe },
      { href: '/rewards', label: 'Nagrade', icon: Coins },
      { href: '/economy', label: 'Ekonomija', icon: ShoppingCart },
      { href: '/missions', label: 'Misije', icon: Target },
      { href: '/tournaments', label: 'Turniri', icon: Trophy },
      { href: '/seasons', label: 'Sezone', icon: CalendarRange },
    ],
  },
  { title: 'Podrška', items: [{ href: '/contact', label: 'Kontakt', icon: Mail }] },
  {
    title: 'Aplikacija',
    items: [
      { href: '/app-version', label: 'Verzija aplikacije', icon: Smartphone },
      { href: '/push', label: 'Push obavijesti', icon: Bell },
    ],
  },
  { title: 'Pristup', items: [{ href: '/admins', label: 'Admini i pristup', icon: ShieldCheck }] },
];

const THEMES: { value: Theme; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Svijetla', icon: Sun },
  { value: 'system', label: 'Kao sistem', icon: Monitor },
  { value: 'dark', label: 'Tamna', icon: Moon },
];

/** Sa tooltipom kad je sidebar sklopljen (vidi se samo ikonica). */
function Hint({ show, label, children }: { show: boolean; label: string; children: React.ReactElement }) {
  if (!show) return children;
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Sidebar: grupe stranica, tema (svijetla / sistem / tamna), jezik labela iz šeme, odjava. Sklapa se na same
 * ikonice (dugme dole ili Ctrl/Cmd + B); stanje i tema se pamte u kolačićima (`src/lib/prefs.tsx`).
 */
export function Nav({ me }: { me: { username: string; role: 'owner' | 'admin' } | null }) {
  const path = usePathname();
  const { lang, setLang } = useLang();
  const { theme, setTheme, collapsed, toggleSidebar } = usePrefs();
  if (path === '/login') return null;
  const nextTheme = THEMES[(THEMES.findIndex((t) => t.value === theme) + 1) % THEMES.length]!;
  const ThemeIcon = THEMES.find((t) => t.value === theme)?.icon ?? Monitor;

  return (
    <aside
      className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground backdrop-blur-xl transition-[width] duration-200 ${collapsed ? 'w-16' : 'w-60'}`}
    >
      <Link href="/" className={`flex h-[4.5rem] shrink-0 items-center gap-3 ${collapsed ? 'justify-center px-2' : 'px-4'}`} aria-label="Pregled">
        <span className="relative grid size-11 shrink-0 place-items-center">
          <span className="nav-ring absolute inset-0 rounded-full" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={32} height={32} className="relative size-8 rounded-[10px] shadow-md shadow-black/40" />
        </span>
        {!collapsed && (
          <span className="min-w-0">
            <span className="block text-[17px] leading-tight font-black tracking-tight">
              Peak<span className="text-[#e0a400] dark:text-[#ffcc33]">Spin</span>
            </span>
            <span className="mt-0.5 inline-block rounded-full border border-[#f0a500]/35 bg-[#ffcc33]/10 px-1.5 text-[9.5px] font-bold tracking-[0.16em] text-[#b77f00] uppercase dark:text-[#ffcc33]">
              Kontrolna soba
            </span>
          </span>
        )}
      </Link>

      <nav className="flex-1 overflow-y-auto px-2 pb-2">
        {SECTIONS.map((sec, si) => (
          <div key={si} className="mt-3 first:mt-1">
            {sec.title &&
              (collapsed ? (
                <div className="mx-3 mb-2 border-t border-sidebar-border" />
              ) : (
                <div className="mb-1 px-3 text-[10.5px] font-bold tracking-[0.14em] text-muted-foreground/80 uppercase">{sec.title}</div>
              ))}
            <div className="grid gap-0.5">
              {sec.items.map(({ href, label, icon: Icon }) => {
                const active = href === '/' ? path === '/' : path.startsWith(href);
                return (
                  <Hint key={href} show={collapsed} label={label}>
                    <Link
                      href={href}
                      aria-label={label}
                      className={`group relative flex h-9 items-center gap-2.5 rounded-lg text-sm transition-colors ${collapsed ? 'justify-center' : 'px-3'} ${
                        active
                          ? 'bg-gradient-to-r from-[#ffcc33]/22 to-[#ffcc33]/[0.04] font-semibold text-sidebar-accent-foreground ring-1 ring-[#f0a500]/25'
                          : 'text-sidebar-foreground/75 hover:bg-foreground/[0.06] hover:text-sidebar-foreground'
                      }`}
                    >
                      {active && <span className="absolute top-1.5 bottom-1.5 left-0 w-1 rounded-r-full bg-gradient-to-b from-[#ffd84d] to-[#f0a500] shadow-[0_0_8px_#ffcc3388]" />}
                      <Icon className={`size-[18px] shrink-0 ${active ? 'text-[#d99a00] dark:text-[#ffcc33]' : ''}`} />
                      {!collapsed && <span className="truncate">{label}</span>}
                    </Link>
                  </Hint>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="grid gap-1 border-t border-sidebar-border p-2">
        {collapsed ? (
          <Hint show label={`Tema: ${THEMES.find((t) => t.value === theme)?.label} (dodir: ${nextTheme.label.toLowerCase()})`}>
            <button onClick={() => setTheme(nextTheme.value)} className="flex h-9 items-center justify-center rounded-lg text-sidebar-foreground/80 hover:bg-sidebar-accent/60" aria-label="Tema">
              <ThemeIcon className="size-[18px]" />
            </button>
          </Hint>
        ) : (
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-sidebar-accent/50 p-1">
            {THEMES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => setTheme(value)}
                title={label}
                className={`flex h-7 items-center justify-center gap-1 rounded-md text-xs transition-colors ${theme === value ? 'bg-background font-semibold text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                <Icon className="size-3.5" />
              </button>
            ))}
          </div>
        )}
        {!collapsed && (
          <div className="flex items-center justify-between px-2 py-1 text-xs text-muted-foreground">
            <span>Labele polja</span>
            <div className="flex gap-0.5">
              {(['bs', 'en'] as const).map((l) => (
                <button key={l} onClick={() => setLang(l)} className={`rounded px-1.5 py-0.5 ${lang === l ? 'bg-sidebar-accent font-semibold text-foreground' : 'hover:text-foreground'}`}>
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        )}
        {me && (
          <Hint show={collapsed} label={`${me.username} · ${me.role === 'owner' ? 'vlasnik' : 'admin'}`}>
            <Link
              href="/admins"
              className={`flex h-10 items-center gap-2.5 rounded-lg text-sm hover:bg-sidebar-accent/60 ${collapsed ? 'justify-center' : 'px-2'}`}
              aria-label="Moj nalog"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-gold/15 text-xs font-bold text-gold uppercase">{me.username.slice(0, 2)}</span>
              {!collapsed && (
                <span className="min-w-0 leading-tight">
                  <span className="block truncate font-semibold">{me.username}</span>
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    {me.role === 'owner' && <Crown className="size-3 text-gold" />}
                    {me.role === 'owner' ? 'Vlasnik' : 'Admin'}
                  </span>
                </span>
              )}
            </Link>
          </Hint>
        )}
        <form action={logout}>
          <Hint show={collapsed} label="Odjava">
            <button type="submit" className={`flex h-9 w-full items-center gap-2.5 rounded-lg text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent/60 ${collapsed ? 'justify-center' : 'px-3'}`}>
              <LogOut className="size-[18px] shrink-0" />
              {!collapsed && 'Odjava'}
            </button>
          </Hint>
        </form>
        <Hint show={collapsed} label="Proširi meni (Ctrl+B)">
          <button
            onClick={toggleSidebar}
            className={`flex h-9 w-full items-center gap-2.5 rounded-lg text-sm text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground ${collapsed ? 'justify-center' : 'px-3'}`}
            aria-label={collapsed ? 'Proširi meni' : 'Sklopi meni'}
          >
            {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px] shrink-0" />}
            {!collapsed && (
              <>
                Sklopi meni <kbd className="ml-auto rounded border border-sidebar-border px-1 text-[10px]">Ctrl B</kbd>
              </>
            )}
          </button>
        </Hint>
      </div>
    </aside>
  );
}

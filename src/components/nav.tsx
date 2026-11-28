'use client';

import { CalendarRange, Coins, Gauge, Grid3x3, LogOut, Mail, Map, ScrollText, ShoppingCart, Target, Trophy } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logout } from '@/app/login/actions';
import { useLang } from '@/lib/lang';

const ITEMS = [
  { href: '/', label: 'Pregled', icon: Gauge },
  { href: '/rulesets', label: 'Pravila (RuleSet)', icon: ScrollText },
  { href: '/layouts', label: 'Nivoi (Peaks)', icon: Grid3x3 },
  { href: '/campaigns', label: 'Kampanje', icon: Map },
  { href: '/rewards', label: 'Nagrade', icon: Coins },
  { href: '/economy', label: 'Ekonomija', icon: ShoppingCart },
  { href: '/missions', label: 'Misije', icon: Target },
  { href: '/tournaments', label: 'Turniri', icon: Trophy },
  { href: '/seasons', label: 'Sezone', icon: CalendarRange },
  { href: '/contact', label: 'Kontakt', icon: Mail },
];

export function Nav() {
  const path = usePathname();
  const { lang, setLang } = useLang();
  if (path === '/login') return null;
  return (
    <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r bg-background p-4">
      <div className="mb-6 flex items-center gap-2.5 px-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" width={36} height={36} className="size-9 rounded-lg" />
        <div>
          <div className="text-lg leading-tight font-bold">PeakSpin</div>
          <div className="text-xs text-muted-foreground">Admin</div>
        </div>
      </div>
      <nav className="grid gap-1">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? path === '/' : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${active ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          );
        })}
      </nav>
      <form action={logout} className="mt-auto">
        <button type="submit" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted">
          <LogOut className="size-4" />
          Odjava
        </button>
      </form>
      <div className="mt-2 px-2 text-xs text-muted-foreground">
        Labele polja:{' '}
        {(['bs', 'en'] as const).map((l) => (
          <button key={l} onClick={() => setLang(l)} className={`ml-1 rounded px-1.5 py-0.5 ${lang === l ? 'bg-muted font-semibold text-foreground' : ''}`}>
            {l.toUpperCase()}
          </button>
        ))}
      </div>
    </aside>
  );
}

import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { cookies } from 'next/headers';
import { Nav } from '@/components/nav';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { UpdateBanner } from '@/components/update-banner';
import { LangProvider } from '@/lib/lang';
import { PrefsProvider } from '@/lib/prefs';
import { SIDEBAR_COOKIE, THEME_COOKIE, type Theme } from '@/lib/prefs-shared';
import { ACCESS_COOKIE, readAccess } from '@/lib/session';
import './globals.css';

const geistSans = Geist({ variable: '--font-sans', subsets: ['latin', 'latin-ext'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'PeakSpin Admin',
  description: 'Pravila, nivoi i mečevi za PeakSpin',
};

/** "kao sistem": tamna klasa prije prvog crtanja, da stranica ne trepne svijetlo */
const SYSTEM_THEME_SCRIPT = "try{if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')}catch(e){}";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const raw = jar.get(THEME_COOKIE)?.value;
  const theme: Theme = raw === 'light' || raw === 'dark' ? raw : 'system';
  const collapsed = jar.get(SIDEBAR_COOKIE)?.value === 'collapsed';
  const access = await readAccess(jar.get(ACCESS_COOKIE)?.value);
  const me = access ? { username: access.u, role: access.r } : null;
  return (
    <html lang="bs" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased ${theme === 'dark' ? 'dark' : ''}`} suppressHydrationWarning>
      <head>{theme === 'system' && <script dangerouslySetInnerHTML={{ __html: SYSTEM_THEME_SCRIPT }} />}</head>
      <body className="flex min-h-full bg-background">
        <div className="app-backdrop" aria-hidden>
          <i className="g1" />
          <i className="g2" />
          <i className="g3" />
          <div className="grid-bg" />
        </div>
        <PrefsProvider initialTheme={theme} initialCollapsed={collapsed}>
          <LangProvider>
            <TooltipProvider delay={150}>
              <Nav me={me} />
              <main className="min-w-0 flex-1 px-5 pt-5 pb-10 xl:px-8">{children}</main>
            </TooltipProvider>
            <Toaster richColors position="bottom-right" />
            <UpdateBanner />
          </LangProvider>
        </PrefsProvider>
      </body>
    </html>
  );
}

import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { Nav } from '@/components/nav';
import { Toaster } from '@/components/ui/sonner';
import { LangProvider } from '@/lib/lang';
import './globals.css';

const geistSans = Geist({ variable: '--font-sans', subsets: ['latin', 'latin-ext'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'PeakSpin Admin',
  description: 'Pravila, nivoi i mečevi za PeakSpin',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bs" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full bg-muted">
        <LangProvider>
          <Nav />
          <main className="min-w-0 flex-1 p-6">{children}</main>
          <Toaster richColors position="bottom-right" />
        </LangProvider>
      </body>
    </html>
  );
}

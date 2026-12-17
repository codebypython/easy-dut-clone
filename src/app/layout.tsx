import type { ReactNode } from 'react';
import AppHeader from '@/components/app-header';
import MiniPlayer from '@/components/music/mini-player';
import { MusicProvider } from '@/components/music/music-provider';
import { ThemeProvider } from '@/components/theme-provider';
import './globals.css';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body className="flex min-h-screen flex-col overflow-x-hidden bg-[var(--background)] text-[var(--foreground)]">
        <ThemeProvider>
          <MusicProvider>
            <AppHeader />
            <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6 pb-24">
              {children}
            </main>
            <footer className="w-full border-t border-[var(--border)] px-4 py-5 text-center text-sm text-[var(--muted-fg)]">
              Nguyen Trung Kien — Easy DUT
            </footer>
            <MiniPlayer />
          </MusicProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

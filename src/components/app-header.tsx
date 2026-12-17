'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Database, Moon, Sun, UserCog } from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import ProfileModal from '@/components/profile-modal';
import BackupModal from '@/components/backup-modal';

const links = [
  ['Thời khóa biểu', '/schedule-parser'],
  ['Lịch thi', '/exam-schedule'],
  ['Tính GPA', '/gpa-calculator'],
  ['Học & Nhạc', '/focus-music'],
  ['IT Workspace', '/it-workspace'],
] as const;

export default function AppHeader() {
  const { theme, toggleTheme } = useTheme();
  const [profileOpen, setProfileOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);

  return (
    <>
      <header className="w-full border-b border-[var(--border)] bg-[var(--card)] text-[var(--card-fg)]">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="shrink-0 text-lg font-bold tracking-tight">Easy DUT</Link>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setProfileOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-sm hover:bg-[var(--muted)]">
              <UserCog size={16} /> <span className="hidden sm:inline">Cá nhân hóa</span>
            </button>
            <button type="button" onClick={() => setBackupOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-sm hover:bg-[var(--muted)]">
              <Database size={16} /> <span className="hidden sm:inline">Sao lưu</span>
            </button>
            <button type="button" onClick={toggleTheme} className="inline-flex size-10 items-center justify-center rounded-xl border border-[var(--border)] hover:bg-[var(--muted)]" aria-label="Đổi giao diện">
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </div>
        <nav aria-label="Điều hướng chính" className="mx-auto flex w-full max-w-7xl gap-1 overflow-x-auto px-4 pb-3 md:flex-wrap md:overflow-visible">
          {links.map(([label, href]) => (
            <Link key={href} href={href} className="shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm text-[var(--muted-fg)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)]">
              {label}
            </Link>
          ))}
        </nav>
      </header>
      <ProfileModal open={profileOpen} onOpenChange={setProfileOpen} />
      <BackupModal
        open={backupOpen}
        onOpenChange={setBackupOpen}
        onRestored={() => window.dispatchEvent(new CustomEvent('easy-dut-storage-updated'))}
      />
    </>
  );
}

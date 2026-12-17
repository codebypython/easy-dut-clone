'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowUpRight, BookOpen, CalendarDays, GraduationCap, Headphones, Layers3 } from 'lucide-react';
import {
  loadExamData,
  loadGpaData,
  loadItTasks,
  loadProfile,
  loadScheduleData,
  loadWidgetConfig,
  defaultProfile,
  defaultWidgetConfig,
  loadPomodoroData,
} from '@/lib/storage';
import type { HomeWidgetConfig, UserProfile } from '@/lib/types';
import { useMusic } from '@/components/music/music-provider';

const tools = [
  { key: 'showSchedule', title: 'Thời khóa biểu', description: 'Theo dõi lịch học và các môn trong học kỳ.', href: '/schedule-parser', icon: CalendarDays },
  { key: 'showExams', title: 'Lịch thi', description: 'Tổng hợp lịch thi, thời gian và phòng thi.', href: '/exam-schedule', icon: BookOpen },
  { key: 'showGpa', title: 'Tính GPA', description: 'Theo dõi điểm số và mục tiêu học tập.', href: '/gpa-calculator', icon: GraduationCap },
  { key: 'showFocusMusic', title: 'Học & Nhạc', description: 'Tập trung với Pomodoro và âm thanh nền.', href: '/focus-music', icon: Headphones },
  { key: 'showItWorkspace', title: 'IT Workspace', description: 'Quản lý công việc và ghi chú môn học.', href: '/it-workspace', icon: Layers3 },
] as const;

export default function HomePage() {
  const music = useMusic();
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);
  const [widgets, setWidgets] = useState<HomeWidgetConfig>(defaultWidgetConfig);
  const [counts, setCounts] = useState({ deadlines: 0, courses: 0, exams: 0, focus: 0 });

  useEffect(() => {
    const refresh = () => {
      setProfile(loadProfile());
      setWidgets(loadWidgetConfig());
      const now = Date.now();
      const inSevenDays = now + 7 * 24 * 60 * 60 * 1000;
      const deadlines = loadItTasks().filter((task) => {
        const due = Date.parse(task.deadlineIso);
        return task.status !== 'done' && Number.isFinite(due) && due >= now && due <= inSevenDays;
      }).length;
      setCounts({
        deadlines,
        courses: loadScheduleData().courses.length,
        exams: loadExamData().exams.length,
        focus: loadPomodoroData().totalFocusMinutes,
      });
      void loadGpaData();
    };
    refresh();
    window.addEventListener('easy-dut-storage-updated', refresh);
    return () => window.removeEventListener('easy-dut-storage-updated', refresh);
  }, []);

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-sm font-medium text-[var(--muted-fg)]">Không gian học tập của bạn</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Xin chào, {profile.displayName.trim() || 'Easy DUT'}
            </h1>
            {(profile.studentId || profile.className || profile.semesterGoal) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {[profile.studentId, profile.className, profile.semesterGoal].filter(Boolean).map((value) => (
                  <span key={value} className="rounded-full bg-[var(--muted)] px-3 py-1.5 text-sm text-[var(--muted-fg)]">{value}</span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('easy-dut-open-profile'))}
            className="rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--muted)]"
          >
            Cá nhân hóa
          </button>
        </div>
      </section>

      {widgets.showQuickStats && (
        <section aria-label="Thống kê nhanh" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Deadline IT trong 7 ngày', counts.deadlines],
            ['Phút tập trung', music.pomodoro.totalFocusMinutes || counts.focus],
            ['Môn học đã lưu', counts.courses],
            ['Kỳ thi đã lưu', counts.exams],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
              <p className="text-sm text-[var(--muted-fg)]">{label}</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
            </div>
          ))}
        </section>
      )}

      <section>
        <div className="mb-4">
          <h2 className="text-xl font-semibold">Công cụ học tập</h2>
          <p className="mt-1 text-sm text-[var(--muted-fg)]">Chọn tiện ích để tiếp tục công việc của bạn.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.filter((tool) => widgets[tool.key]).map((tool) => {
            const Icon = tool.icon;
            return (
              <Link key={tool.href} href={tool.href} className="group rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 transition-colors hover:border-[var(--accent)] hover:bg-[var(--muted)]">
                <div className="flex items-start justify-between">
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-[var(--muted)] text-[var(--accent)]"><Icon size={21} /></span>
                  <ArrowUpRight size={18} className="text-[var(--muted-fg)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </div>
                <h3 className="mt-4 font-semibold">{tool.title}</h3>
                <p className="mt-1 text-sm leading-6 text-[var(--muted-fg)]">{tool.description}</p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

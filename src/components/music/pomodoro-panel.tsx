'use client';

import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useMusic } from '@/components/music/music-provider';
import { loadScheduleData } from '@/lib/storage';
import type { PomodoroMode } from '@/lib/types';

const MODES: ReadonlyArray<{ id: PomodoroMode; label: string }> = [
  { id: 'focus', label: 'Tập trung (25p)' },
  { id: 'shortBreak', label: 'Nghỉ ngắn (5p)' },
  { id: 'longBreak', label: 'Nghỉ dài (15p)' },
];

export function PomodoroPanel() {
  const {
    pomodoro,
    mode,
    secondsLeft,
    isRunning,
    startPausePomodoro,
    resetPomodoro,
    switchPomodoroMode,
    setPomodoroDurations,
    setActiveCourseCode,
  } = useMusic();
  const [courses, setCourses] = useState<
    ReturnType<typeof loadScheduleData>['courses']
  >([]);
  const [focusInput, setFocusInput] = useState(String(pomodoro.focusMinutes));
  const [shortInput, setShortInput] = useState(
    String(pomodoro.shortBreakMinutes),
  );
  const [longInput, setLongInput] = useState(String(pomodoro.longBreakMinutes));

  useEffect(() => {
    setCourses(loadScheduleData().courses);
  }, []);

  useEffect(() => {
    setFocusInput(String(pomodoro.focusMinutes));
    setShortInput(String(pomodoro.shortBreakMinutes));
    setLongInput(String(pomodoro.longBreakMinutes));
  }, [
    pomodoro.focusMinutes,
    pomodoro.longBreakMinutes,
    pomodoro.shortBreakMinutes,
  ]);

  const currentDuration = useMemo(() => {
    if (mode === 'shortBreak') return pomodoro.shortBreakMinutes * 60;
    if (mode === 'longBreak') return pomodoro.longBreakMinutes * 60;
    return pomodoro.focusMinutes * 60;
  }, [
    mode,
    pomodoro.focusMinutes,
    pomodoro.longBreakMinutes,
    pomodoro.shortBreakMinutes,
  ]);
  const progress =
    currentDuration > 0
      ? ((currentDuration - secondsLeft) / currentDuration) * 100
      : 0;
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;

  function saveDurations(): void {
    const focus = Number(focusInput);
    const short = Number(shortInput);
    const long = Number(longInput);
    if (
      Number.isFinite(focus) &&
      Number.isFinite(short) &&
      Number.isFinite(long) &&
      focus > 0 &&
      short > 0 &&
      long > 0
    ) {
      setPomodoroDurations(focus, short, long);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="mb-5">
        <p className="text-sm font-medium text-muted-foreground">Phiên học</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">Pomodoro</h2>
      </div>

      <div
        aria-label="Chọn chế độ Pomodoro"
        className="grid grid-cols-1 gap-2 rounded-xl bg-muted p-1 sm:grid-cols-3"
      >
        {MODES.map((item) => (
          <button
            aria-pressed={mode === item.id}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
              mode === item.id
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
            key={item.id}
            onClick={() => switchPomodoroMode(item.id)}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="py-8 text-center">
        <div
          aria-label={`${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')} còn lại`}
          className="font-mono text-6xl font-semibold tabular-nums tracking-tight sm:text-7xl"
          role="timer"
        >
          {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
        </div>
        <div
          aria-label="Tiến độ phiên"
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={Math.round(progress)}
          className="mx-auto mt-6 h-2 max-w-sm overflow-hidden rounded-full bg-muted"
          role="progressbar"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <label className="mb-5 block">
        <span className="mb-2 block text-sm font-medium">Gắn với môn học</span>
        <select
          className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onChange={(event) => setActiveCourseCode(event.target.value)}
          value={pomodoro.activeCourseCode}
        >
          <option value="">Không gắn môn</option>
          {courses.map((course) => (
            <option key={course.id} value={course.code}>
              {course.code} · {course.name}
            </option>
          ))}
        </select>
      </label>

      <div className="mb-6 flex gap-3">
        <button
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 font-medium text-primary-foreground transition hover:opacity-90"
          onClick={startPausePomodoro}
          type="button"
        >
          {isRunning ? <Pause aria-hidden="true" size={18} /> : <Play aria-hidden="true" size={18} />}
          {isRunning ? 'Tạm dừng' : 'Bắt đầu'}
        </button>
        <button
          aria-label="Đặt lại bộ đếm"
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-input px-4 py-3 text-sm font-medium transition hover:bg-muted"
          onClick={resetPomodoro}
          type="button"
        >
          <RotateCcw aria-hidden="true" size={17} />
          Đặt lại
        </button>
      </div>

      <div className="border-t border-border pt-5">
        <h3 className="mb-3 text-sm font-semibold">Thời lượng tùy chỉnh</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { label: 'Phút tập trung', value: focusInput, set: setFocusInput },
            { label: 'Nghỉ ngắn', value: shortInput, set: setShortInput },
            { label: 'Nghỉ dài', value: longInput, set: setLongInput },
          ].map((item) => (
            <label className="block" key={item.label}>
              <span className="mb-1.5 block text-xs text-muted-foreground">
                {item.label}
              </span>
              <input
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                max={180}
                min={1}
                onBlur={saveDurations}
                onChange={(event) => item.set(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.currentTarget.blur();
                  }
                }}
                type="number"
                value={item.value}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-muted/60 p-4">
          <p className="text-xs text-muted-foreground">Phiên đã hoàn thành</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {pomodoro.completedSessions}
          </p>
        </div>
        <div className="rounded-xl bg-muted/60 p-4">
          <p className="text-xs text-muted-foreground">Tổng phút tập trung</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {pomodoro.totalFocusMinutes}
          </p>
        </div>
      </div>
    </section>
  );
}

export default PomodoroPanel;

'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Clock3, Filter, Plus, Search, Trash2 } from 'lucide-react';
import { getSampleItTasks } from '@/lib/sample-data';
import { loadItTasks, loadScheduleData, saveItTasks } from '@/lib/storage';
import type { ItTask, ItTaskPriority, ItTaskStatus } from '@/lib/types';

const statuses: Array<{ value: 'all' | ItTaskStatus; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'todo', label: 'Cần làm' },
  { value: 'doing', label: 'Đang làm' },
  { value: 'done', label: 'Hoàn thành' },
];

const priorityLabels: Record<ItTaskPriority, string> = {
  low: 'Thấp',
  medium: 'Trung bình',
  high: 'Cao',
};

const statusLabels: Record<ItTaskStatus, string> = {
  todo: 'Cần làm',
  doing: 'Đang làm',
  done: 'Hoàn thành',
};

function countdown(deadlineIso: string, now: number): string {
  const distance = new Date(deadlineIso).getTime() - now;
  if (distance <= 0) return 'Đã quá hạn';

  const days = Math.floor(distance / 86_400_000);
  const hours = Math.floor((distance % 86_400_000) / 3_600_000);
  const minutes = Math.floor((distance % 3_600_000) / 60_000);

  if (days > 0) return `Còn ${days} ngày ${hours} giờ`;
  if (hours > 0) return `Còn ${hours} giờ ${minutes} phút`;
  return `Còn ${Math.max(minutes, 1)} phút`;
}

function localDateValue(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

export default function DeadlinesTab() {
  const [tasks, setTasks] = useState<ItTask[]>([]);
  const [courses, setCourses] = useState<string[]>([]);
  const [filter, setFilter] = useState<'all' | ItTaskStatus>('all');
  const [search, setSearch] = useState('');
  const [now, setNow] = useState(Date.now());
  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState<ItTaskPriority>('medium');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setTasks(loadItTasks());
    setCourses(loadScheduleData().courses.map((course) => course.code));
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const visibleTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchesStatus = filter === 'all' || task.status === filter;
      const matchesSearch =
        !query ||
        `${task.title} ${task.courseCode} ${task.notes}`.toLowerCase().includes(query);
      return matchesStatus && matchesSearch;
    });
  }, [filter, search, tasks]);

  function updateTasks(next: ItTask[]): void {
    setTasks(next);
    saveItTasks(next);
  }

  function addTask(): void {
    if (!title.trim() || !deadline) return;
    const next: ItTask = {
      id: `it-task-${Date.now()}`,
      title: title.trim(),
      courseCode: courseCode.trim(),
      deadlineIso: new Date(`${deadline}T23:59:00`).toISOString(),
      priority,
      status: 'todo',
      notes: notes.trim(),
    };
    updateTasks([next, ...tasks]);
    setTitle('');
    setCourseCode('');
    setDeadline('');
    setPriority('medium');
    setNotes('');
  }

  function cycleStatus(task: ItTask): void {
    const nextStatus: ItTaskStatus =
      task.status === 'todo' ? 'doing' : task.status === 'doing' ? 'done' : 'todo';
    updateTasks(tasks.map((item) => item.id === task.id ? { ...item, status: nextStatus } : item));
  }

  function loadSamples(): void {
    updateTasks(getSampleItTasks());
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Deadline & Đồ án</h2>
          <p className="text-sm text-muted-foreground">Theo dõi tiến độ học tập và các mốc nộp bài.</p>
        </div>
        <button className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted" onClick={loadSamples}>
          <Clock3 className="h-4 w-4" /> Nạp deadline mẫu
        </button>
      </div>

      <div className="rounded-xl border bg-card p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span>Tên công việc / Deadline</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} className="w-full rounded-lg border bg-background px-3 py-2" placeholder="Ví dụ: Nộp báo cáo đồ án" />
          </label>
          <label className="space-y-1 text-sm">
            <span>Mã môn</span>
            <input list="it-course-codes" value={courseCode} onChange={(event) => setCourseCode(event.target.value)} className="w-full rounded-lg border bg-background px-3 py-2" placeholder="Chọn hoặc nhập mã môn" />
            <datalist id="it-course-codes">{courses.map((course) => <option key={course} value={course} />)}</datalist>
          </label>
          <label className="space-y-1 text-sm">
            <span>Hạn chót</span>
            <input type="date" min={localDateValue(new Date())} value={deadline} onChange={(event) => setDeadline(event.target.value)} className="w-full rounded-lg border bg-background px-3 py-2" />
          </label>
          <label className="space-y-1 text-sm">
            <span>Độ ưu tiên</span>
            <select value={priority} onChange={(event) => setPriority(event.target.value as ItTaskPriority)} className="w-full rounded-lg border bg-background px-3 py-2">
              <option value="low">Thấp</option>
              <option value="medium">Trung bình</option>
              <option value="high">Cao</option>
            </select>
          </label>
          <label className="space-y-1 text-sm md:col-span-2">
            <span>Ghi chú</span>
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-20 w-full rounded-lg border bg-background px-3 py-2" placeholder="Mô tả yêu cầu, tài liệu cần chuẩn bị..." />
          </label>
        </div>
        <button onClick={addTask} disabled={!title.trim() || !deadline} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">
          <Plus className="h-4 w-4" /> Thêm deadline
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Filter className="h-4 w-4 text-muted-foreground" />
        {statuses.map((item) => (
          <button key={item.value} onClick={() => setFilter(item.value)} className={`rounded-full px-3 py-1.5 text-sm ${filter === item.value ? 'bg-primary text-primary-foreground' : 'border hover:bg-muted'}`}>
            {item.label}{item.value !== 'all' ? ` (${item.value})` : ''}
          </button>
        ))}
        <label className="ml-auto flex min-w-56 items-center gap-2 rounded-lg border px-3 py-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} className="w-full bg-transparent text-sm outline-none" placeholder="Tìm deadline..." />
        </label>
      </div>

      <div className="grid gap-3">
        {visibleTasks.map((task) => {
          const overdue = new Date(task.deadlineIso).getTime() <= now && task.status !== 'done';
          return (
            <article key={task.id} className="rounded-xl border bg-card p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className={`font-medium ${task.status === 'done' ? 'text-muted-foreground line-through' : ''}`}>{task.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{task.courseCode || 'Chưa gắn mã môn'} · {new Date(task.deadlineIso).toLocaleString('vi-VN')}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs ${overdue ? 'bg-destructive/15 text-destructive' : 'bg-primary/10 text-primary'}`}>{task.status === 'done' ? 'Đã hoàn thành' : countdown(task.deadlineIso, now)}</span>
                  <button aria-label="Xóa deadline" onClick={() => updateTasks(tasks.filter((item) => item.id !== task.id))} className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button onClick={() => cycleStatus(task)} className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs hover:bg-muted">
                  {task.status === 'done' && <Check className="h-3 w-3" />}
                  Trạng thái: {statusLabels[task.status]}
                </button>
                <span className="rounded-full bg-secondary px-3 py-1 text-xs">Ưu tiên: {priorityLabels[task.priority]}</span>
              </div>
              {task.notes && <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{task.notes}</p>}
            </article>
          );
        })}
        {visibleTasks.length === 0 && <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Chưa có deadline phù hợp.</div>}
      </div>
    </section>
  );
}

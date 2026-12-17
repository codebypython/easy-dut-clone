'use client';

import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { useTheme } from '@/components/theme-provider';
import {
  defaultProfile,
  defaultWidgetConfig,
  loadProfile,
  loadWidgetConfig,
  saveProfile,
  saveWidgetConfig,
} from '@/lib/storage';
import type { AccentTheme, HomeWidgetConfig, UserProfile } from '@/lib/types';

interface ProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const accents: AccentTheme[] = ['blue', 'emerald', 'violet', 'amber', 'rose'];
const widgetLabels: Record<keyof HomeWidgetConfig, string> = {
  showQuickStats: 'Thống kê nhanh',
  showSchedule: 'Thời khóa biểu',
  showExams: 'Lịch thi',
  showGpa: 'Tính GPA',
  showFocusMusic: 'Học & Nhạc',
  showItWorkspace: 'IT Workspace',
};

export default function ProfileModal({ open, onOpenChange }: ProfileModalProps) {
  const { accent, setAccent } = useTheme();
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);
  const [widgets, setWidgets] = useState<HomeWidgetConfig>(defaultWidgetConfig);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    setProfile(loadProfile());
    setWidgets(loadWidgetConfig());
    setSaved(false);
  }, [open]);

  const updateProfile = (key: keyof UserProfile, value: string) => {
    setProfile((current) => ({ ...current, [key]: value }));
  };

  const save = () => {
    saveProfile(profile);
    saveWidgetConfig(widgets);
    window.dispatchEvent(new Event('easy-dut-storage-updated'));
    setSaved(true);
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Cá nhân hóa & Hồ sơ sinh viên"
      description="Cập nhật thông tin cá nhân và lựa chọn nội dung hiển thị trên trang chủ."
      size="lg"
      footer={
        <button type="button" onClick={save} className="rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-[var(--primary-fg)] hover:opacity-90">
          {saved ? 'Đã lưu' : 'Lưu thay đổi'}
        </button>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {([
            ['displayName', 'Họ và tên'],
            ['studentId', 'MSSV'],
            ['className', 'Lớp / Ngành'],
            ['semesterGoal', 'Mục tiêu học kỳ'],
          ] as const).map(([key, label]) => (
            <label key={key} className="grid gap-1.5 text-sm font-medium">
              {label}
              <input
                value={profile[key]}
                onChange={(event) => updateProfile(key, event.target.value)}
                className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-[var(--foreground)] outline-none focus:ring-2 focus:ring-[var(--ring)]"
              />
            </label>
          ))}
        </div>

        <fieldset>
          <legend className="mb-3 text-sm font-semibold">Màu chủ đề</legend>
          <div className="flex flex-wrap gap-2">
            {accents.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setAccent(option)}
                aria-pressed={accent === option}
                className={`rounded-xl border px-3 py-2 text-sm capitalize transition-colors ${accent === option ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]' : 'border-[var(--border)] hover:bg-[var(--muted)]'}`}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-3 text-sm font-semibold">Nội dung trang chủ</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(widgetLabels) as Array<keyof HomeWidgetConfig>).map((key) => (
              <label key={key} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={widgets[key]}
                  onChange={(event) => setWidgets((current) => ({ ...current, [key]: event.target.checked }))}
                  className="size-4 accent-[var(--primary)]"
                />
                {widgetLabels[key]}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </Modal>
  );
}

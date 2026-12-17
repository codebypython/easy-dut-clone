'use client';

import { Headphones, Timer } from 'lucide-react';
import { AmbientMixerPanel } from '@/components/music/ambient-mixer-panel';
import { PlaylistPanel } from '@/components/music/playlist-panel';
import { PomodoroPanel } from '@/components/music/pomodoro-panel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function FocusMusicPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8">
        <p className="text-sm font-medium text-primary">Không gian học tập</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Tập trung & âm nhạc
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Quản lý thời gian học, âm thanh nền và playlist yêu thích trong cùng
          một không gian.
        </p>
      </header>

      <div className="hidden items-start gap-6 lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="space-y-6">
          <PomodoroPanel />
          <AmbientMixerPanel />
        </div>
        <PlaylistPanel />
      </div>

      <div className="mt-6 lg:hidden">
        <Tabs defaultValue="focus">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="focus">
              <Timer aria-hidden="true" className="mr-2" size={16} />
              Bộ đếm
            </TabsTrigger>
            <TabsTrigger value="music">
              <Headphones aria-hidden="true" className="mr-2" size={16} />
              Âm nhạc
            </TabsTrigger>
          </TabsList>
          <TabsContent className="mt-4" value="focus">
            <div className="space-y-4">
              <PomodoroPanel />
              <AmbientMixerPanel />
            </div>
          </TabsContent>
          <TabsContent className="mt-4" value="music">
            <PlaylistPanel />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { Code2, FileText, LayoutDashboard } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import DeadlinesTab from '@/components/it/deadlines-tab';
import NotesTab from '@/components/it/notes-tab';
import DevToolsTab from '@/components/it/dev-tools-tab';

export default function ItWorkspacePage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <main className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
        <div className="h-10 w-72 animate-pulse rounded-lg bg-muted" />
        <div className="h-12 animate-pulse rounded-xl bg-muted" />
        <div className="h-[520px] animate-pulse rounded-xl bg-muted" />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
      <header>
        <p className="text-sm font-medium text-primary">Easy DUT · IT Workspace</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Không gian Sinh viên IT</h1>
        <p className="mt-2 text-muted-foreground">Quản lý deadline, ghi chú kỹ thuật và các công cụ phát triển thường dùng.</p>
      </header>

      <Tabs defaultValue="deadlines" className="space-y-6">
        <TabsList className="flex w-full overflow-x-auto rounded-xl p-1 sm:grid sm:grid-cols-3">
          <TabsTrigger value="deadlines" className="shrink-0 gap-2 whitespace-nowrap py-3"><LayoutDashboard className="h-4 w-4" />Deadline & Đồ án</TabsTrigger>
          <TabsTrigger value="notes" className="shrink-0 gap-2 whitespace-nowrap py-3"><FileText className="h-4 w-4" />Ghi chú Markdown</TabsTrigger>
          <TabsTrigger value="tools" className="shrink-0 gap-2 whitespace-nowrap py-3"><Code2 className="h-4 w-4" />Công cụ IT</TabsTrigger>
        </TabsList>
        <TabsContent value="deadlines"><DeadlinesTab /></TabsContent>
        <TabsContent value="notes"><NotesTab /></TabsContent>
        <TabsContent value="tools"><DevToolsTab /></TabsContent>
      </Tabs>
    </main>
  );
}

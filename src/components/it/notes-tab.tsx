'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Clipboard, FilePlus2, Search } from 'lucide-react';
import { SAMPLE_IT_NOTES } from '@/lib/sample-data';
import { loadItNotes, saveItNotes } from '@/lib/storage';
import { parseMarkdownBlocks, toggleMarkdownChecklistLine } from '@/lib/it-tools';
import type { MarkdownBlock } from '@/lib/it-tools';
import type { ItNote } from '@/lib/types';

type ViewMode = 'edit' | 'preview' | 'split';

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function Preview({ note, onToggle }: { note: ItNote; onToggle: (lineIndex: number) => void }) {
  const blocks = useMemo(() => parseMarkdownBlocks(note.content), [note.content]);
  const [copied, setCopied] = useState<number | null>(null);

  async function copyCode(code: string, index: number): Promise<void> {
    await navigator.clipboard.writeText(code);
    setCopied(index);
    window.setTimeout(() => setCopied(null), 1200);
  }

  return (
    <div className="prose prose-sm max-w-none dark:prose-invert">
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          const Tag = block.level === 1 ? 'h1' : block.level === 2 ? 'h2' : 'h3';
          return <Tag key={index}>{renderInlineMarkdown(block.text)}</Tag>;
        }
        if (block.type === 'paragraph') return <p key={index} className="whitespace-pre-wrap">{renderInlineMarkdown(block.text)}</p>;
        if (block.type === 'code') return (
          <div key={index} className="not-prose my-4 overflow-hidden rounded-lg border bg-muted/50">
            <div className="flex items-center justify-between border-b px-3 py-2 text-xs text-muted-foreground">
              <span>{block.lang || 'code'}</span>
              <button onClick={() => void copyCode(block.code, index)} className="inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-background"><Clipboard className="h-3 w-3" />{copied === index ? 'Đã chép' : 'Sao chép'}</button>
            </div>
            <pre className="overflow-x-auto p-4 text-xs"><code>{block.code}</code></pre>
          </div>
        );
        if (block.type === 'list') {
          const List = block.ordered ? 'ol' : 'ul';
          return <List key={index}>{block.items.map((item, itemIndex) => <li key={itemIndex}>{renderInlineMarkdown(item)}</li>)}</List>;
        }
        return (
          <div key={index} className="my-3 space-y-2">
            {block.items.map((item) => (
              <label key={item.lineIndex} className="flex items-start gap-2">
                <input type="checkbox" checked={item.checked} onChange={() => onToggle(item.lineIndex)} className="mt-1" />
                <span className={item.checked ? 'text-muted-foreground line-through' : ''}>{renderInlineMarkdown(item.text)}</span>
              </label>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export default function NotesTab() {
  const [notes, setNotes] = useState<ItNote[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<ViewMode>('split');

  useEffect(() => {
    const stored = loadItNotes();
    setNotes(stored);
    setSelectedId(stored[0]?.id ?? '');
  }, []);

  const note = notes.find((item) => item.id === selectedId) ?? null;
  const visibleNotes = notes.filter((item) => `${item.title} ${item.courseCode}`.toLowerCase().includes(query.toLowerCase()));

  function updateNote(patch: Partial<ItNote>): void {
    if (!note) return;
    const next = notes.map((item) => item.id === note.id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item);
    setNotes(next);
    saveItNotes(next);
  }

  function loadSamples(): void {
    setNotes(SAMPLE_IT_NOTES);
    saveItNotes(SAMPLE_IT_NOTES);
    setSelectedId(SAMPLE_IT_NOTES[0]?.id ?? '');
  }

  function createNote(): void {
    const created: ItNote = { id: `it-note-${Date.now()}`, title: 'Ghi chú mới', courseCode: '', content: '# Ghi chú mới\n\n', updatedAt: new Date().toISOString() };
    const next = [created, ...notes];
    setNotes(next);
    saveItNotes(next);
    setSelectedId(created.id);
  }

  function toggleChecklist(lineIndex: number): void {
    if (note) updateNote({ content: toggleMarkdownChecklistLine(note.content, lineIndex) });
  }

  return (
    <section className="grid min-h-[640px] gap-4 lg:grid-cols-[260px_1fr]">
      <aside className="rounded-xl border bg-card p-3">
        <div className="flex gap-2">
          <button onClick={loadSamples} className="flex-1 rounded-lg border px-2 py-2 text-xs hover:bg-muted">Nạp ghi chú mẫu</button>
          <button aria-label="Ghi chú mới" onClick={createNote} className="rounded-lg border p-2 hover:bg-muted"><FilePlus2 className="h-4 w-4" /></button>
        </div>
        <label className="mt-3 flex items-center gap-2 rounded-lg border px-2 py-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} className="w-full bg-transparent text-sm outline-none" placeholder="Tìm ghi chú..." />
        </label>
        <div className="mt-3 space-y-1">
          {visibleNotes.map((item) => <button key={item.id} onClick={() => setSelectedId(item.id)} className={`w-full rounded-lg p-3 text-left ${item.id === selectedId ? 'bg-primary/10' : 'hover:bg-muted'}`}><div className="truncate text-sm font-medium">{item.title}</div><div className="mt-1 text-xs text-muted-foreground">{item.courseCode || 'Chưa có mã môn'}</div></button>)}
        </div>
      </aside>

      <div className="overflow-hidden rounded-xl border bg-card">
        {note ? (
          <>
            <div className="border-b p-4">
              <div className="grid gap-3 md:grid-cols-[1fr_220px]">
                <input value={note.title} onChange={(event) => updateNote({ title: event.target.value })} className="rounded-lg border bg-background px-3 py-2 text-lg font-semibold" />
                <input value={note.courseCode} onChange={(event) => updateNote({ courseCode: event.target.value })} className="rounded-lg border bg-background px-3 py-2" placeholder="Mã môn" />
              </div>
              <div className="mt-3 flex gap-1 rounded-lg bg-muted p-1">
                {([['edit', 'Soạn thảo'], ['preview', 'Xem trước'], ['split', 'Chia đôi']] as const).map(([value, label]) => <button key={value} onClick={() => setView(value)} className={`rounded-md px-3 py-1.5 text-sm ${view === value ? 'bg-background shadow-sm' : ''}`}>{label}</button>)}
              </div>
            </div>
            <div className={`grid min-h-[520px] ${view === 'split' ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
              {view !== 'preview' && <textarea value={note.content} onChange={(event) => updateNote({ content: event.target.value })} className="min-h-[520px] resize-none border-r bg-background p-5 font-mono text-sm outline-none" spellCheck={false} />}
              {view !== 'edit' && <div className="overflow-auto p-5"><Preview note={note} onToggle={toggleChecklist} /></div>}
            </div>
          </>
        ) : <div className="flex h-full min-h-64 items-center justify-center text-sm text-muted-foreground">Chọn một ghi chú để bắt đầu.</div>}
      </div>
    </section>
  );
}

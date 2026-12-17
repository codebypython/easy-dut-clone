'use client';

import { useState } from 'react';
import { Clipboard, Code2, Copy, Link2, ShieldCheck, Timer } from 'lucide-react';
import {
  base64DecodeUtf8,
  base64EncodeUtf8,
  convertTimestamp,
  decodeJwtToken,
  formatJsonTool,
  testRegexPattern,
  urlDecodeText,
  urlEncodeText,
} from '@/lib/it-tools';

type ToolKey = 'json' | 'base64' | 'jwt' | 'regex' | 'timestamp';

const toolNames: Array<{ key: ToolKey; label: string }> = [
  { key: 'json', label: 'JSON' },
  { key: 'base64', label: 'Base64 & URL' },
  { key: 'jwt', label: 'JWT' },
  { key: 'regex', label: 'Regex' },
  { key: 'timestamp', label: 'Timestamp' },
];

function CopyButton({ value }: { value: string }) {
  return <button onClick={() => void navigator.clipboard.writeText(value)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm hover:bg-muted"><Copy className="h-4 w-4" /> Copy</button>;
}

function JsonTool() {
  const [input, setInput] = useState('{"name":"Easy DUT","active":true}');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  function run(mode: 'pretty' | 'minify'): void {
    const result = formatJsonTool(input, mode);
    if (result.ok) { setOutput(result.output); setError(''); } else { setOutput(''); setError(result.error); }
  }
  return <ToolCard icon={<Code2 className="h-5 w-5" />} title="JSON Formatter & Validator"><textarea value={input} onChange={(event) => setInput(event.target.value)} className="min-h-32 w-full rounded-lg border bg-background p-3 font-mono text-sm" /><div className="mt-3 flex flex-wrap gap-2"><button onClick={() => run('pretty')} className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground">Pretty (2 spaces)</button><button onClick={() => run('minify')} className="rounded-lg border px-3 py-2 text-sm">Minify</button>{output && <CopyButton value={output} />}</div>{error && <p className="mt-3 text-sm text-destructive">{error}</p>}{output && <pre className="mt-3 max-h-72 overflow-auto rounded-lg bg-muted p-3 text-xs">{output}</pre>}</ToolCard>;
}

function Base64Tool() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  function run(action: 'b64e' | 'b64d' | 'urle' | 'urld'): void {
    try {
      const result = action === 'b64e' ? base64EncodeUtf8(input) : action === 'b64d' ? base64DecodeUtf8(input) : action === 'urle' ? urlEncodeText(input) : urlDecodeText(input);
      setOutput(result); setError('');
    } catch (caught: unknown) { setOutput(''); setError(caught instanceof Error ? caught.message : 'Không thể xử lý dữ liệu.'); }
  }
  return <ToolCard icon={<Link2 className="h-5 w-5" />} title="Base64 & URL (UTF-8)"><textarea value={input} onChange={(event) => setInput(event.target.value)} className="min-h-28 w-full rounded-lg border bg-background p-3 text-sm" placeholder="Nhập văn bản hoặc chuỗi đã mã hóa..." /><div className="mt-3 flex flex-wrap gap-2">{[['b64e', 'Base64 Encode'], ['b64d', 'Base64 Decode'], ['urle', 'URL Encode'], ['urld', 'URL Decode']].map(([key, label]) => <button key={key} onClick={() => run(key as 'b64e' | 'b64d' | 'urle' | 'urld')} className="rounded-lg border px-3 py-2 text-sm hover:bg-muted">{label}</button>)}</div>{error && <p className="mt-3 text-sm text-destructive">{error}</p>}{output && <div className="mt-3 flex gap-2"><pre className="flex-1 whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{output}</pre><CopyButton value={output} /></div>}</ToolCard>;
}

function JwtTool() {
  const [input, setInput] = useState('');
  const result = input ? decodeJwtToken(input) : null;
  return <ToolCard icon={<ShieldCheck className="h-5 w-5" />} title="JWT Decoder"><textarea value={input} onChange={(event) => setInput(event.target.value)} className="min-h-24 w-full rounded-lg border bg-background p-3 font-mono text-sm" placeholder="Dán JWT vào đây..." />{result && !result.ok && <p className="mt-3 text-sm text-destructive">{result.error}</p>}{result?.ok && <div className="mt-4 space-y-3"><div className="flex flex-wrap gap-2"><span className={`rounded-full px-3 py-1 text-sm ${result.isExpired === true ? 'bg-destructive/15 text-destructive' : 'bg-primary/10 text-primary'}`}>{result.isExpired === true ? 'Expired' : result.isExpired === false ? 'Valid' : 'Không có exp'}</span>{result.issuedAtIso && <span className="rounded-full bg-muted px-3 py-1 text-sm">iat: {result.issuedAtIso}</span>}{result.expiresAtIso && <span className="rounded-full bg-muted px-3 py-1 text-sm">exp: {result.expiresAtIso}</span>}</div><JsonBlock title="Header" value={result.header} /><JsonBlock title="Payload" value={result.payload} /></div>}</ToolCard>;
}

function RegexTool() {
  const [pattern, setPattern] = useState('\\b\\w+\\b');
  const [flags, setFlags] = useState('g');
  const [sample, setSample] = useState('Easy DUT helps IT students practice coding.');
  const result = testRegexPattern(pattern, flags, sample);
  return <ToolCard icon={<Code2 className="h-5 w-5" />} title="Regex Tester"><div className="grid gap-3 md:grid-cols-[1fr_120px]"><input value={pattern} onChange={(event) => setPattern(event.target.value)} className="rounded-lg border bg-background px-3 py-2 font-mono text-sm" placeholder="Pattern" /><input value={flags} onChange={(event) => setFlags(event.target.value)} className="rounded-lg border bg-background px-3 py-2 font-mono text-sm" placeholder="Flags" /></div><textarea value={sample} onChange={(event) => setSample(event.target.value)} className="mt-3 min-h-24 w-full rounded-lg border bg-background p-3 text-sm" placeholder="Sample text" />{result.ok ? <div className="mt-3"><p className="text-sm font-medium">Tìm thấy {result.matches.length} match</p><div className="mt-2 space-y-2">{result.matches.map((match, index) => <div key={`${match.index}-${index}`} className="rounded-lg bg-muted p-3 text-sm"><code className="font-semibold">{match.match || '(empty)'}</code><span className="ml-2 text-muted-foreground">index {match.index}</span>{match.groups.length > 0 && <div className="mt-1 text-xs text-muted-foreground">Capture groups: {match.groups.join(' · ')}</div>}</div>)}</div></div> : <p className="mt-3 text-sm text-destructive">{result.error}</p>}</ToolCard>;
}

function TimestampTool() {
  const [input, setInput] = useState('now');
  const result = convertTimestamp(input);
  return <ToolCard icon={<Timer className="h-5 w-5" />} title="Timestamp Converter"><div className="flex gap-2"><input value={input} onChange={(event) => setInput(event.target.value)} className="flex-1 rounded-lg border bg-background px-3 py-2 text-sm" placeholder="Unix seconds, milliseconds, ISO hoặc now" /><button onClick={() => setInput('now')} className="rounded-lg border px-3 py-2 text-sm">Lấy hiện tại</button></div>{result.ok ? <div className="mt-4 grid gap-3 sm:grid-cols-2"><Value label="Unix seconds" value={String(result.unixSeconds)} /><Value label="Unix milliseconds" value={String(result.unixMillis)} /><Value label="ISO 8601 UTC" value={result.isoUtc} /><Value label="Asia/Ho_Chi_Minh (UTC+7)" value={result.vnTime} /></div> : <p className="mt-3 text-sm text-destructive">{result.error}</p>}</ToolCard>;
}

function ToolCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return <article className="rounded-xl border bg-card p-4 shadow-sm"><h3 className="mb-4 flex items-center gap-2 font-semibold">{icon}{title}</h3>{children}</article>;
}
function JsonBlock({ title, value }: { title: string; value: Record<string, unknown> }) {
  const output = JSON.stringify(value, null, 2);
  return <div><div className="mb-1 flex items-center justify-between text-sm font-medium"><span>{title}</span><CopyButton value={output} /></div><pre className="max-h-48 overflow-auto rounded-lg bg-muted p-3 text-xs">{output}</pre></div>;
}
function Value({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-muted p-3"><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 break-all font-mono text-sm">{value}</div></div>;
}

export default function DevToolsTab() {
  const [active, setActive] = useState<ToolKey>('json');
  const tools: Record<ToolKey, React.ReactNode> = { json: <JsonTool />, base64: <Base64Tool />, jwt: <JwtTool />, regex: <RegexTool />, timestamp: <TimestampTool /> };
  return <section className="space-y-4"><div className="flex flex-wrap gap-2 rounded-xl border bg-card p-2">{toolNames.map((tool) => <button key={tool.key} onClick={() => setActive(tool.key)} className={`rounded-lg px-3 py-2 text-sm ${active === tool.key ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>{tool.label}</button>)}</div>{tools[active]}</section>;
}

type ToolError = {
  ok: false;
  error: string;
};

type JsonToolResult = { ok: true; output: string } | ToolError;

type JwtToolResult =
  | {
      ok: true;
      header: Record<string, unknown>;
      payload: Record<string, unknown>;
      signature: string;
      isExpired: boolean | null;
      expiresAtIso: string | null;
      issuedAtIso: string | null;
    }
  | ToolError;

type RegexMatch = {
  match: string;
  index: number;
  groups: string[];
};

type RegexToolResult = { ok: true; matches: RegexMatch[] } | ToolError;

type TimestampToolResult =
  | {
      ok: true;
      unixSeconds: number;
      unixMillis: number;
      isoUtc: string;
      vnTime: string;
    }
  | ToolError;

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function formatJsonTool(raw: string, mode: 'pretty' | 'minify'): JsonToolResult {
  try {
    const value: unknown = JSON.parse(raw);
    const output = JSON.stringify(value, null, mode === 'pretty' ? 2 : undefined);
    if (output === undefined) {
      return { ok: false, error: 'Không thể chuyển đổi dữ liệu JSON.' };
    }
    return { ok: true, output };
  } catch (error: unknown) {
    return {
      ok: false,
      error: `JSON không hợp lệ: ${errorMessage(error, 'Vui lòng kiểm tra cú pháp.')}`,
    };
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunks: string[] = [];
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    chunks.push(String.fromCharCode(...chunk));
  }
  return btoa(chunks.join(''));
}

function base64ToBytes(raw: string): Uint8Array {
  const normalized = raw.replace(/[\t\n\r ]/g, '');
  if (
    !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)
    || normalized.length % 4 === 1
    || (normalized.includes('=') && normalized.length % 4 !== 0)
  ) {
    throw new Error('Chuỗi Base64 không hợp lệ.');
  }

  const padded = normalized.padEnd(normalized.length + ((4 - normalized.length % 4) % 4), '=');
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new Error('Chuỗi Base64 không hợp lệ.');
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function base64EncodeUtf8(raw: string): string {
  return bytesToBase64(new TextEncoder().encode(raw));
}

export function base64DecodeUtf8(raw: string): string {
  const bytes = base64ToBytes(raw);
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new Error('Dữ liệu Base64 không chứa văn bản UTF-8 hợp lệ.');
  }
}

export function urlEncodeText(raw: string): string {
  try {
    return encodeURIComponent(raw);
  } catch {
    throw new Error('Văn bản chứa ký tự Unicode không hợp lệ.');
  }
}

export function urlDecodeText(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    throw new Error('Chuỗi mã hóa URL không hợp lệ.');
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function decodeJwtPart(segment: string, name: string): Record<string, unknown> {
  if (!/^[A-Za-z0-9_-]+$/.test(segment) || segment.length % 4 === 1) {
    throw new Error(`${name} JWT không đúng định dạng Base64URL.`);
  }

  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  let value: unknown;
  try {
    value = JSON.parse(base64DecodeUtf8(base64));
  } catch {
    throw new Error(`${name} JWT không chứa JSON UTF-8 hợp lệ.`);
  }

  if (!isRecord(value)) {
    throw new Error(`${name} JWT phải là một đối tượng JSON.`);
  }
  return value;
}

function numericDateMillis(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }
  const millis = value * 1000;
  return Number.isFinite(new Date(millis).getTime()) ? millis : null;
}

/** Decodes claims locally. This does not verify the signature or establish trust. */
export function decodeJwtToken(token: string): JwtToolResult {
  const input = token.trim();
  if (!input || input.length > 1_000_000) {
    return { ok: false, error: 'JWT trống hoặc vượt quá độ dài cho phép.' };
  }

  const parts = input.split('.');
  const [headerPart, payloadPart, signature] = parts;
  if (parts.length !== 3 || !headerPart || !payloadPart || signature === undefined) {
    return { ok: false, error: 'JWT phải có ba phần: header.payload.signature.' };
  }

  if (!/^[A-Za-z0-9_-]*$/.test(signature)) {
    return { ok: false, error: 'Chữ ký JWT chứa ký tự không hợp lệ.' };
  }

  try {
    const header = decodeJwtPart(headerPart, 'Header');
    const payload = decodeJwtPart(payloadPart, 'Payload');
    const expiration = numericDateMillis(payload.exp);
    const issuedAt = numericDateMillis(payload.iat);

    return {
      ok: true,
      header,
      payload,
      signature,
      isExpired: expiration === null ? null : Date.now() >= expiration,
      expiresAtIso: expiration === null ? null : new Date(expiration).toISOString(),
      issuedAtIso: issuedAt === null ? null : new Date(issuedAt).toISOString(),
    };
  } catch (error: unknown) {
    return { ok: false, error: errorMessage(error, 'Không thể giải mã JWT.') };
  }
}

const MAX_REGEX_PATTERN_LENGTH = 1000;
const MAX_REGEX_SAMPLE_LENGTH = 50_000;
const MAX_REGEX_MATCHES = 500;

function advanceRegexIndex(sample: string, index: number, unicode: boolean): number {
  if (!unicode || index + 1 >= sample.length) {
    return index + 1;
  }
  const first = sample.charCodeAt(index);
  const second = sample.charCodeAt(index + 1);
  const surrogatePair = first >= 0xd800 && first <= 0xdbff
    && second >= 0xdc00 && second <= 0xdfff;
  return index + (surrogatePair ? 2 : 1);
}

/** Length and iteration limits do not provide a timeout for a single native regex execution. */
export function testRegexPattern(
  pattern: string,
  flags: string,
  sample: string,
): RegexToolResult {
  if (pattern.length > MAX_REGEX_PATTERN_LENGTH) {
    return { ok: false, error: `Biểu thức chính quy tối đa ${MAX_REGEX_PATTERN_LENGTH} ký tự.` };
  }
  if (sample.length > MAX_REGEX_SAMPLE_LENGTH) {
    return { ok: false, error: `Văn bản kiểm tra tối đa ${MAX_REGEX_SAMPLE_LENGTH} ký tự.` };
  }
  if (flags.length > 8 || !/^[dgimsuvy]*$/.test(flags)) {
    return { ok: false, error: 'Cờ biểu thức chính quy không hợp lệ.' };
  }

  try {
    const regex = new RegExp(pattern, flags);
    const matches: RegexMatch[] = [];
    const unicode = flags.includes('u') || flags.includes('v');

    for (let iteration = 0; iteration < MAX_REGEX_MATCHES; iteration += 1) {
      const result = regex.exec(sample);
      if (!result) {
        break;
      }

      matches.push({
        match: result[0],
        index: result.index,
        groups: result.slice(1).map((group) => group ?? ''),
      });

      if (!regex.global) {
        break;
      }

      if (result[0].length === 0) {
        if (regex.lastIndex >= sample.length) {
          break;
        }
        regex.lastIndex = advanceRegexIndex(sample, regex.lastIndex, unicode);
      }
    }

    return { ok: true, matches };
  } catch (error: unknown) {
    return {
      ok: false,
      error: `Biểu thức chính quy không hợp lệ: ${errorMessage(error, 'Vui lòng kiểm tra cú pháp.')}`,
    };
  }
}

function validCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) {
    return false;
  }
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= (days[month - 1] ?? 0);
}

function parseTimestampMillis(input: string): number {
  if (input.toLowerCase() === 'now') {
    return Date.now();
  }

  if (/^[+-]?\d+(?:\.\d+)?$/.test(input)) {
    const value = Number(input);
    if (!Number.isFinite(value)) {
      return Number.NaN;
    }
    // Contemporary Unix seconds have up to 10 digits; longer values are milliseconds.
    return Math.abs(value) < 10_000_000_000 ? value * 1000 : value;
  }

  const calendar = /^(\d{4})-(\d{2})-(\d{2})(?:$|[Tt ])/.exec(input);
  if (calendar && !validCalendarDate(Number(calendar[1]), Number(calendar[2]), Number(calendar[3]))) {
    return Number.NaN;
  }

  // Treat timezone-free ISO dates and times as UTC for reproducible results.
  if (/^\d{4}-\d{2}-\d{2}[Tt ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(input)) {
    return Date.parse(`${input.replace(/[t ]/, 'T')}Z`);
  }
  return Date.parse(input);
}

export function convertTimestamp(input: string): TimestampToolResult {
  const raw = input.trim();
  if (!raw || raw.length > 256) {
    return { ok: false, error: 'Vui lòng nhập thời gian hợp lệ hoặc từ khóa now.' };
  }

  const date = new Date(parseTimestampMillis(raw));
  const unixMillis = date.getTime();
  if (!Number.isFinite(unixMillis)) {
    return { ok: false, error: 'Thời gian không hợp lệ. Hãy nhập Unix timestamp hoặc chuỗi ngày giờ.' };
  }

  try {
    const vnTime = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).format(date);

    return {
      ok: true,
      unixSeconds: Math.floor(unixMillis / 1000),
      unixMillis,
      isoUtc: date.toISOString(),
      vnTime,
    };
  } catch (error: unknown) {
    return { ok: false, error: errorMessage(error, 'Không thể định dạng thời gian.') };
  }
}

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'code'; lang: string; code: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | {
      type: 'checklist';
      items: Array<{ text: string; checked: boolean; lineIndex: number }>;
    };

type MarkdownChecklistItem = Extract<MarkdownBlock, { type: 'checklist' }>['items'][number];

type MarkdownFence = {
  marker: string;
  length: number;
  lang: string;
};

const HEADING_PATTERN = /^ {0,3}(#{1,3})(?:[\t ]+(.+?)|[\t ]*)$/;
const CHECKLIST_PATTERN = /^([\t ]*[-+*][\t ]+\[)([ xX])(\])(?:[\t ]+(.*)|$)/;
const UNORDERED_LIST_PATTERN = /^[\t ]*[-+*][\t ]+(.*)$/;
const ORDERED_LIST_PATTERN = /^[\t ]*\d{1,9}[.)][\t ]+(.*)$/;
const FENCE_PATTERN = /^ {0,3}(`{3,}|~{3,})(.*)$/;

function readFence(line: string): MarkdownFence | null {
  const match = FENCE_PATTERN.exec(line);
  const markers = match?.[1];
  if (!markers) {
    return null;
  }

  const info = (match?.[2] ?? '').trim();
  if (markers.startsWith('`') && info.includes('`')) {
    return null;
  }

  const language = info.split(/\s+/, 1)[0] ?? '';
  return {
    marker: markers.charAt(0),
    length: markers.length,
    lang: /^[A-Za-z0-9_+#.-]{1,40}$/.test(language) ? language : '',
  };
}

function closesFence(line: string, fence: MarkdownFence): boolean {
  const match = /^ {0,3}(`{3,}|~{3,})[\t ]*$/.exec(line);
  const markers = match?.[1];
  return Boolean(markers && markers.charAt(0) === fence.marker && markers.length >= fence.length);
}

function readChecklistItem(line: string, lineIndex: number): MarkdownChecklistItem | null {
  const match = CHECKLIST_PATTERN.exec(line);
  if (!match) {
    return null;
  }
  return {
    text: (match[4] ?? '').trim(),
    checked: match[2]?.toLowerCase() === 'x',
    lineIndex,
  };
}

function readListItem(line: string): { ordered: boolean; text: string } | null {
  if (CHECKLIST_PATTERN.test(line)) {
    return null;
  }
  const unordered = UNORDERED_LIST_PATTERN.exec(line);
  if (unordered) {
    return { ordered: false, text: (unordered[1] ?? '').trim() };
  }
  const ordered = ORDERED_LIST_PATTERN.exec(line);
  if (ordered) {
    return { ordered: true, text: (ordered[1] ?? '').trim() };
  }
  return null;
}

function startsMarkdownBlock(line: string): boolean {
  return line.trim().length === 0
    || HEADING_PATTERN.test(line)
    || CHECKLIST_PATTERN.test(line)
    || UNORDERED_LIST_PATTERN.test(line)
    || ORDERED_LIST_PATTERN.test(line)
    || readFence(line) !== null;
}

/**
 * Produces plain text blocks only. Render text and code with text nodes or
 * escaped JSX children. HTML tags and inline markup are never interpreted.
 */
export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.split(/\r\n|\n|\r/);
  const blocks: MarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? '';
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = readFence(line);
    if (fence) {
      index += 1;
      const codeLines: string[] = [];
      while (index < lines.length) {
        const codeLine = lines[index] ?? '';
        if (closesFence(codeLine, fence)) {
          index += 1;
          break;
        }
        codeLines.push(codeLine);
        index += 1;
      }
      blocks.push({ type: 'code', lang: fence.lang, code: codeLines.join('\n') });
      continue;
    }

    const heading = HEADING_PATTERN.exec(line);
    if (heading) {
      const size = heading[1]?.length ?? 1;
      const level: 1 | 2 | 3 = size === 3 ? 3 : size === 2 ? 2 : 1;
      const text = (heading[2] ?? '').replace(/[\t ]+#+[\t ]*$/, '').trim();
      blocks.push({ type: 'heading', level, text });
      index += 1;
      continue;
    }

    const checklistItem = readChecklistItem(line, index);
    if (checklistItem) {
      const items: MarkdownChecklistItem[] = [checklistItem];
      index += 1;
      while (index < lines.length) {
        const next = readChecklistItem(lines[index] ?? '', index);
        if (!next) {
          break;
        }
        items.push(next);
        index += 1;
      }
      blocks.push({ type: 'checklist', items });
      continue;
    }

    const listItem = readListItem(line);
    if (listItem) {
      const items = [listItem.text];
      index += 1;
      while (index < lines.length) {
        const next = readListItem(lines[index] ?? '');
        if (!next || next.ordered !== listItem.ordered) {
          break;
        }
        items.push(next.text);
        index += 1;
      }
      blocks.push({ type: 'list', ordered: listItem.ordered, items });
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length) {
      const next = lines[index] ?? '';
      if (startsMarkdownBlock(next)) {
        break;
      }
      paragraph.push(next.trim());
      index += 1;
    }
    blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
  }

  return blocks;
}

/** Toggles a zero-based source line while preserving all original line endings. */
export function toggleMarkdownChecklistLine(markdown: string, lineIndex: number): string {
  if (!Number.isSafeInteger(lineIndex) || lineIndex < 0) {
    return markdown;
  }

  const parts = markdown.split(/(\r\n|\n|\r)/);
  const target = lineIndex * 2;
  if (target >= parts.length) {
    return markdown;
  }

  let fence: MarkdownFence | null = null;
  for (let i = 0; i < target; i += 2) {
    const line = parts[i] ?? '';
    if (fence) {
      if (closesFence(line, fence)) {
        fence = null;
      }
    } else {
      fence = readFence(line);
    }
  }

  if (fence) {
    return markdown;
  }

  const line = parts[target] ?? '';
  const match = CHECKLIST_PATTERN.exec(line);
  const prefix = match?.[1];
  if (!match || !prefix) {
    return markdown;
  }

  const replacement = match[2]?.toLowerCase() === 'x' ? ' ' : 'x';
  parts[target] = `${prefix}${replacement}${line.slice(prefix.length + 1)}`;
  return parts.join('');
}

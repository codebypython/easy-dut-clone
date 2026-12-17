import { Buffer } from 'node:buffer';
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  base64DecodeUtf8,
  base64EncodeUtf8,
  convertTimestamp,
  decodeJwtToken,
  formatJsonTool,
  parseMarkdownBlocks,
  testRegexPattern,
  toggleMarkdownChecklistLine,
  urlDecodeText,
  urlEncodeText,
} from '@/lib/it-tools';
import type { MarkdownBlock } from '@/lib/it-tools';

const VIETNAMESE_TEXT = 'Đà Nẵng — Bách Khoa 100%';
const FIXED_NOW_ISO = '2025-01-01T00:00:00.000Z';
const FIXED_NOW_SECONDS = 1_735_689_600;
const FIXED_NOW_MILLIS = 1_735_689_600_000;

function encodeJwtSegment(value: unknown): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

function createUnsignedJwt(payload: Record<string, unknown>): string {
  const header = encodeJwtSegment({ alg: 'none', typ: 'JWT' });
  return `${header}.${encodeJwtSegment(payload)}.`;
}

function createHs256Jwt(payload: Record<string, unknown>): {
  token: string;
  signature: string;
} {
  const header = encodeJwtSegment({ alg: 'HS256', typ: 'JWT' });
  const signingInput = `${header}.${encodeJwtSegment(payload)}`;
  const signature = createHmac('sha256', 'easy-dut-unit-test-secret')
    .update(signingInput)
    .digest('base64url');

  return {
    token: `${signingInput}.${signature}`,
    signature,
  };
}

describe('formatJsonTool', () => {
  it('pretty-prints nested JSON with two-space indentation', () => {
    const raw = '{"name":"Đà Nẵng","data":{"active":true,"values":[1,null]}}';
    const expected = [
      '{',
      '  "name": "Đà Nẵng",',
      '  "data": {',
      '    "active": true,',
      '    "values": [',
      '      1,',
      '      null',
      '    ]',
      '  }',
      '}',
    ].join('\n');

    expect(formatJsonTool(raw, 'pretty')).toEqual({
      ok: true,
      output: expected,
    });
  });

  it('minifies JSON without changing whitespace inside strings', () => {
    const raw = [
      '{',
      '  "name": "Bách Khoa 100%",',
      '  "values": [1, 2, 3],',
      '  "enabled": false',
      '}',
    ].join('\n');

    expect(formatJsonTool(raw, 'minify')).toEqual({
      ok: true,
      output: '{"name":"Bách Khoa 100%","values":[1,2,3],"enabled":false}',
    });
  });

  it.each(['null', 'true', 'false', '42', '"hello"']) (
    'accepts the valid JSON primitive %s',
    (raw) => {
      expect(formatJsonTool(raw, 'pretty')).toEqual({ ok: true, output: raw });
      expect(formatJsonTool(raw, 'minify')).toEqual({ ok: true, output: raw });
    },
  );

  it.each(['', '{', '{"missing":}', '{"value":1,}', '[1,2,]', 'undefined']) (
    'returns a structured error for invalid JSON: %j',
    (raw) => {
      for (const mode of ['pretty', 'minify'] as const) {
        expect(formatJsonTool(raw, mode)).toEqual({
          ok: false,
          error: expect.stringMatching(/^JSON không hợp lệ: .+/),
        });
      }
    },
  );
});

describe('base64EncodeUtf8 and base64DecodeUtf8', () => {
  it('round-trips Vietnamese Unicode using standard UTF-8 Base64', () => {
    const encoded = base64EncodeUtf8(VIETNAMESE_TEXT);

    expect(encoded).toBe(Buffer.from(VIETNAMESE_TEXT, 'utf8').toString('base64'));
    expect(base64DecodeUtf8(encoded)).toBe(VIETNAMESE_TEXT);
  });

  it.each([
    ['', ''],
    ['f', 'Zg=='],
    ['fo', 'Zm8='],
    ['foo', 'Zm9v'],
    ['hello', 'aGVsbG8='],
  ])('encodes and decodes the known Base64 vector %j', (plain, encoded) => {
    expect(base64EncodeUtf8(plain)).toBe(encoded);
    expect(base64DecodeUtf8(encoded)).toBe(plain);
  });

  it('accepts unpadded Base64 and ASCII whitespace', () => {
    expect(base64DecodeUtf8('Zg')).toBe('f');
    expect(base64DecodeUtf8('Zm8')).toBe('fo');
    expect(base64DecodeUtf8(' \tSGVs\r\nbG8= ')).toBe('Hello');
  });

  it('preserves a leading Unicode byte order mark', () => {
    const raw = `\uFEFF${VIETNAMESE_TEXT}`;
    expect(base64DecodeUtf8(base64EncodeUtf8(raw))).toBe(raw);
  });

  it('round-trips UTF-8 data across multiple encoding chunks', () => {
    const raw = VIETNAMESE_TEXT.repeat(2_000);
    const encoded = base64EncodeUtf8(raw);

    expect(encoded).toBe(Buffer.from(raw, 'utf8').toString('base64'));
    expect(base64DecodeUtf8(encoded)).toBe(raw);
  });

  it.each(['%%%invalid%%%', 'A', 'A===', 'Zg=', 'Zm=8', 'Zm9v====', 'SGVsbG8_']) (
    'rejects malformed Base64: %j',
    (raw) => {
      expect(() => base64DecodeUtf8(raw)).toThrow('Chuỗi Base64 không hợp lệ.');
    },
  );

  it('rejects valid Base64 whose bytes are not valid UTF-8', () => {
    expect(() => base64DecodeUtf8('/w==')).toThrow(
      'Dữ liệu Base64 không chứa văn bản UTF-8 hợp lệ.',
    );
  });
});

describe('urlEncodeText and urlDecodeText', () => {
  it('round-trips Vietnamese Unicode and percent signs', () => {
    const encoded = urlEncodeText(VIETNAMESE_TEXT);

    expect(encoded).toBe(encodeURIComponent(VIETNAMESE_TEXT));
    expect(encoded).toContain('%20');
    expect(encoded).toContain('%25');
    expect(urlDecodeText(encoded)).toBe(VIETNAMESE_TEXT);
  });

  it('encodes reserved URL component characters', () => {
    const raw = 'a b+c/d?x=1&y=2#section%';
    const encoded = 'a%20b%2Bc%2Fd%3Fx%3D1%26y%3D2%23section%25';

    expect(urlEncodeText(raw)).toBe(encoded);
    expect(urlDecodeText(encoded)).toBe(raw);
  });

  it('preserves literal plus signs rather than treating them as spaces', () => {
    expect(urlDecodeText('a+b%20c')).toBe('a+b c');
  });

  it('accepts empty strings', () => {
    expect(urlEncodeText('')).toBe('');
    expect(urlDecodeText('')).toBe('');
  });

  it.each(['%', '%2', '%GG', '%E0%A4%A', '%FF']) (
    'rejects invalid URL encoding: %j',
    (raw) => {
      expect(() => urlDecodeText(raw)).toThrow('Chuỗi mã hóa URL không hợp lệ.');
    },
  );

  it('rejects an unpaired Unicode surrogate when encoding', () => {
    expect(() => urlEncodeText('\uD800')).toThrow(
      'Văn bản chứa ký tự Unicode không hợp lệ.',
    );
  });
});

describe('decodeJwtToken', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(FIXED_NOW_ISO));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('decodes an unsigned JWT with an empty signature and future expiration', () => {
    const payload = {
      sub: 'student-001',
      name: VIETNAMESE_TEXT,
      iat: FIXED_NOW_SECONDS - 3_600,
      exp: FIXED_NOW_SECONDS + 3_600,
    };
    const token = createUnsignedJwt(payload);

    expect(decodeJwtToken(token)).toEqual({
      ok: true,
      header: { alg: 'none', typ: 'JWT' },
      payload,
      signature: '',
      isExpired: false,
      issuedAtIso: '2024-12-31T23:00:00.000Z',
      expiresAtIso: '2025-01-01T01:00:00.000Z',
    });
  });

  it('marks an unsigned JWT with a past expiration as expired', () => {
    const payload = {
      sub: 'student-002',
      iat: FIXED_NOW_SECONDS - 7_200,
      exp: FIXED_NOW_SECONDS - 3_600,
    };

    expect(decodeJwtToken(createUnsignedJwt(payload))).toEqual({
      ok: true,
      header: { alg: 'none', typ: 'JWT' },
      payload,
      signature: '',
      isExpired: true,
      issuedAtIso: '2024-12-31T22:00:00.000Z',
      expiresAtIso: '2024-12-31T23:00:00.000Z',
    });
  });

  it('decodes a valid HS256 JWT and preserves its Base64URL signature', () => {
    const payload = {
      sub: 'student-003',
      name: VIETNAMESE_TEXT,
      roles: ['student'],
      iat: FIXED_NOW_SECONDS,
      exp: FIXED_NOW_SECONDS + 86_400,
    };
    const { token, signature } = createHs256Jwt(payload);

    expect(signature).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(decodeJwtToken(`  ${token}\n`)).toEqual({
      ok: true,
      header: { alg: 'HS256', typ: 'JWT' },
      payload,
      signature,
      isExpired: false,
      issuedAtIso: FIXED_NOW_ISO,
      expiresAtIso: '2025-01-02T00:00:00.000Z',
    });
  });

  it('marks a valid HS256 JWT with a past expiration as expired', () => {
    const payload = {
      sub: 'student-004',
      iat: FIXED_NOW_SECONDS - 120,
      exp: FIXED_NOW_SECONDS - 60,
    };
    const { token, signature } = createHs256Jwt(payload);

    expect(decodeJwtToken(token)).toEqual({
      ok: true,
      header: { alg: 'HS256', typ: 'JWT' },
      payload,
      signature,
      isExpired: true,
      issuedAtIso: '2024-12-31T23:58:00.000Z',
      expiresAtIso: '2024-12-31T23:59:00.000Z',
    });
  });

  it('treats an expiration exactly equal to the current time as expired', () => {
    const token = createUnsignedJwt({ exp: FIXED_NOW_SECONDS });

    expect(decodeJwtToken(token)).toMatchObject({
      ok: true,
      isExpired: true,
      expiresAtIso: FIXED_NOW_ISO,
      issuedAtIso: null,
    });
  });

  it('reports future issued-at and expiration dates without altering the claims', () => {
    const token = createUnsignedJwt({
      iat: FIXED_NOW_SECONDS + 60,
      exp: FIXED_NOW_SECONDS + 120,
    });

    expect(decodeJwtToken(token)).toMatchObject({
      ok: true,
      isExpired: false,
      issuedAtIso: '2025-01-01T00:01:00.000Z',
      expiresAtIso: '2025-01-01T00:02:00.000Z',
    });
  });

  it.each([
    { sub: 'no-dates' },
    { exp: '1735689600', iat: '1735689500' },
    { exp: null, iat: false },
    { exp: 1e30, iat: -1e30 },
  ])('returns null date metadata for absent or invalid NumericDate claims: %j', (payload) => {
    expect(decodeJwtToken(createUnsignedJwt(payload))).toMatchObject({
      ok: true,
      payload,
      isExpired: null,
      expiresAtIso: null,
      issuedAtIso: null,
    });
  });

  it('decodes claims without treating the signature as verified', () => {
    const header = encodeJwtSegment({ alg: 'HS256', typ: 'JWT' });
    const payload = encodeJwtSegment({ sub: 'local-decoding' });

    expect(decodeJwtToken(`${header}.${payload}.not-a-verified-signature`)).toMatchObject({
      ok: true,
      payload: { sub: 'local-decoding' },
      signature: 'not-a-verified-signature',
    });
  });

  it.each([
    '',
    '   ',
    'not-a-jwt',
    'header.payload',
    'header.payload.signature.extra',
    '.e30.signature',
    'e30..signature',
    '%%%.e30.signature',
    'e30.%%%.signature',
    'e30.e30.invalid+signature',
    'e30.e30.invalid=padding',
    'a.e30.signature',
    'e30.a.signature',
    'bm90LWpzb24.e30.signature',
    'e30.bm90LWpzb24.signature',
    `${encodeJwtSegment([])}.e30.signature`,
    `e30.${encodeJwtSegment([])}.signature`,
    `e30.${encodeJwtSegment(null)}.signature`,
    `e30.${encodeJwtSegment('string')}.signature`,
  ])('rejects malformed JWT input: %j', (token) => {
    expect(decodeJwtToken(token)).toEqual({
      ok: false,
      error: expect.stringMatching(/.+/),
    });
  });

  it('rejects JWT input exceeding the maximum length', () => {
    expect(decodeJwtToken('a'.repeat(1_000_001))).toEqual({
      ok: false,
      error: 'JWT trống hoặc vượt quá độ dài cho phép.',
    });
  });
});

describe('testRegexPattern', () => {
  it('captures multiple global matches with their indexes and capture groups', () => {
    const result = testRegexPattern('([A-Z]+)-(\\d+)', 'g', 'IT-101 CS-202 SE-303');

    expect(result).toEqual({
      ok: true,
      matches: [
        { match: 'IT-101', index: 0, groups: ['IT', '101'] },
        { match: 'CS-202', index: 7, groups: ['CS', '202'] },
        { match: 'SE-303', index: 14, groups: ['SE', '303'] },
      ],
    });
  });

  it('returns only the first match without the global flag', () => {
    expect(testRegexPattern('(dut)', 'i', 'Easy DUT dut')).toEqual({
      ok: true,
      matches: [{ match: 'DUT', index: 5, groups: ['DUT'] }],
    });
  });

  it('represents unmatched optional capture groups as empty strings', () => {
    expect(testRegexPattern('(a)(b)?', 'g', 'a ab')).toEqual({
      ok: true,
      matches: [
        { match: 'a', index: 0, groups: ['a', ''] },
        { match: 'ab', index: 2, groups: ['a', 'b'] },
      ],
    });
  });

  it('returns an empty match collection when nothing matches', () => {
    expect(testRegexPattern('\\d+', 'g', 'Bách Khoa')).toEqual({
      ok: true,
      matches: [],
    });
  });

  it('advances after zero-length global matches and terminates at the end', () => {
    expect(testRegexPattern('(?:)', 'g', 'abc')).toEqual({
      ok: true,
      matches: [
        { match: '', index: 0, groups: [] },
        { match: '', index: 1, groups: [] },
        { match: '', index: 2, groups: [] },
        { match: '', index: 3, groups: [] },
      ],
    });
  });

  it('handles zero-length lookaheads without repeating the same index', () => {
    expect(testRegexPattern('(?=(a))', 'g', 'aaa')).toEqual({
      ok: true,
      matches: [
        { match: '', index: 0, groups: ['a'] },
        { match: '', index: 1, groups: ['a'] },
        { match: '', index: 2, groups: ['a'] },
      ],
    });
  });

  it('advances over complete surrogate pairs in Unicode mode', () => {
    const sample = 'A\uD834\uDD1EB';

    expect(testRegexPattern('(?:)', 'gu', sample)).toEqual({
      ok: true,
      matches: [
        { match: '', index: 0, groups: [] },
        { match: '', index: 1, groups: [] },
        { match: '', index: 3, groups: [] },
        { match: '', index: 4, groups: [] },
      ],
    });
  });

  it('handles a zero-length match on an empty sample exactly once', () => {
    expect(testRegexPattern('', 'g', '')).toEqual({
      ok: true,
      matches: [{ match: '', index: 0, groups: [] }],
    });
  });

  it('limits the result to 500 matches', () => {
    const result = testRegexPattern('a', 'g', 'a'.repeat(700));

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.error);
    }

    expect(result.matches).toHaveLength(500);
    expect(result.matches[0]).toEqual({ match: 'a', index: 0, groups: [] });
    expect(result.matches[499]).toEqual({ match: 'a', index: 499, groups: [] });
  });

  it.each(['[', '(', '(abc', '[z-a]', '*invalid']) (
    'rejects invalid regular expression syntax: %s',
    (pattern) => {
      expect(testRegexPattern(pattern, 'g', 'sample')).toEqual({
        ok: false,
        error: expect.stringMatching(/^Biểu thức chính quy không hợp lệ: .+/),
      });
    },
  );

  it.each(['z', 'gx', 'gg', 'iiiiiiiii'])('rejects invalid flags: %s', (flags) => {
    expect(testRegexPattern('a', flags, 'abc')).toEqual({
      ok: false,
      error: expect.stringMatching(/.+/),
    });
  });

  it('rejects patterns longer than 1,000 characters', () => {
    expect(testRegexPattern('a'.repeat(1_001), 'g', 'abc')).toEqual({
      ok: false,
      error: 'Biểu thức chính quy tối đa 1000 ký tự.',
    });
  });

  it('rejects samples longer than 50,000 characters', () => {
    expect(testRegexPattern('a', 'g', 'a'.repeat(50_001))).toEqual({
      ok: false,
      error: 'Văn bản kiểm tra tối đa 50000 ký tự.',
    });
  });
});

describe('convertTimestamp', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(FIXED_NOW_ISO));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['Unix seconds', '1735689600'],
    ['Unix milliseconds', '1735689600000'],
    ['ISO UTC string', '2025-01-01T00:00:00.000Z'],
    ['ISO string with timezone offset', '2025-01-01T07:00:00+07:00'],
    ['timezone-free ISO datetime', '2025-01-01T00:00:00'],
    ['timezone-free datetime with a space', '2025-01-01 00:00:00'],
    ['ISO date', '2025-01-01'],
    ['trimmed numeric input', '  1735689600  '],
    ['now keyword', 'now'],
    ['case-insensitive now keyword', '  NOW  '],
  ])('converts %s to the same UTC instant and Vietnam time', (_label, input) => {
    const result = convertTimestamp(input);

    expect(result).toEqual({
      ok: true,
      unixSeconds: FIXED_NOW_SECONDS,
      unixMillis: FIXED_NOW_MILLIS,
      isoUtc: FIXED_NOW_ISO,
      vnTime: expect.any(String),
    });

    if (!result.ok) {
      throw new Error(result.error);
    }

    expect(result.vnTime).toContain('07:00:00');
    expect(result.vnTime).toContain('01/01/2025');
  });

  it('preserves subsecond precision when converting Unix milliseconds', () => {
    expect(convertTimestamp('1735689600123')).toMatchObject({
      ok: true,
      unixSeconds: FIXED_NOW_SECONDS,
      unixMillis: FIXED_NOW_MILLIS + 123,
      isoUtc: '2025-01-01T00:00:00.123Z',
    });
  });

  it('converts fractional Unix seconds to milliseconds', () => {
    expect(convertTimestamp('1735689600.5')).toMatchObject({
      ok: true,
      unixSeconds: FIXED_NOW_SECONDS,
      unixMillis: FIXED_NOW_MILLIS + 500,
      isoUtc: '2025-01-01T00:00:00.500Z',
    });
  });

  it('converts the Unix epoch', () => {
    expect(convertTimestamp('0')).toMatchObject({
      ok: true,
      unixSeconds: 0,
      unixMillis: 0,
      isoUtc: '1970-01-01T00:00:00.000Z',
    });
  });

  it('supports negative timestamps and floors negative fractional seconds', () => {
    expect(convertTimestamp('-0.5')).toMatchObject({
      ok: true,
      unixSeconds: -1,
      unixMillis: -500,
      isoUtc: '1969-12-31T23:59:59.500Z',
    });
  });

  it('accepts leap day in a leap year', () => {
    expect(convertTimestamp('2024-02-29')).toMatchObject({
      ok: true,
      isoUtc: '2024-02-29T00:00:00.000Z',
    });
  });

  it('uses the current clock for now rather than a cached timestamp', () => {
    vi.advanceTimersByTime(1_250);

    expect(convertTimestamp('now')).toMatchObject({
      ok: true,
      unixSeconds: FIXED_NOW_SECONDS + 1,
      unixMillis: FIXED_NOW_MILLIS + 1_250,
      isoUtc: '2025-01-01T00:00:01.250Z',
    });
  });

  it.each([
    '',
    '   ',
    'not-a-timestamp',
    '2025-02-29',
    '2025-02-30T12:00:00Z',
    '2025-04-31',
    '2025-13-01',
    '2025-00-10',
    '2025-01-00',
    '2025-01-01T25:00:00Z',
    '999999999999999999999999',
  ])('rejects invalid timestamp input: %j', (input) => {
    expect(convertTimestamp(input)).toEqual({
      ok: false,
      error: expect.stringMatching(/.+/),
    });
  });

  it('rejects input longer than 256 characters', () => {
    expect(convertTimestamp('1'.repeat(257))).toEqual({
      ok: false,
      error: 'Vui lòng nhập thời gian hợp lệ hoặc từ khóa now.',
    });
  });
});

describe('parseMarkdownBlocks', () => {
  it('returns no blocks for empty or whitespace-only input', () => {
    expect(parseMarkdownBlocks('')).toEqual([]);
    expect(parseMarkdownBlocks('  \n\t\r\n  ')).toEqual([]);
  });

  it('parses heading levels one through three and strips closing hashes', () => {
    const markdown = [
      '# Easy DUT',
      '## Bách Khoa ##',
      '### Kiểm thử ###',
      '#### Unsupported heading',
      '#NoSpace',
    ].join('\n');

    const expected: MarkdownBlock[] = [
      { type: 'heading', level: 1, text: 'Easy DUT' },
      { type: 'heading', level: 2, text: 'Bách Khoa' },
      { type: 'heading', level: 3, text: 'Kiểm thử' },
      { type: 'paragraph', text: '#### Unsupported heading\n#NoSpace' },
    ];

    expect(parseMarkdownBlocks(markdown)).toEqual(expected);
  });

  it('combines adjacent paragraph lines and separates paragraphs at blank lines', () => {
    const markdown = '  First line  \n Second line \n\nThird paragraph';

    expect(parseMarkdownBlocks(markdown)).toEqual([
      { type: 'paragraph', text: 'First line\nSecond line' },
      { type: 'paragraph', text: 'Third paragraph' },
    ]);
  });

  it('parses fenced code with its language and preserves indentation and blank lines', () => {
    const markdown = [
      '```typescript',
      'function add(a: number, b: number) {',
      '  return a + b;',
      '}',
      '',
      '# Not a heading',
      '- [ ] Not a checklist',
      '```',
      'After code',
    ].join('\n');

    const code = [
      'function add(a: number, b: number) {',
      '  return a + b;',
      '}',
      '',
      '# Not a heading',
      '- [ ] Not a checklist',
    ].join('\n');

    expect(parseMarkdownBlocks(markdown)).toEqual([
      { type: 'code', lang: 'typescript', code },
      { type: 'paragraph', text: 'After code' },
    ]);
  });

  it('supports tilde fences and uses the first language token', () => {
    const markdown = ['~~~sql metadata', 'SELECT 1;', '~~~'].join('\n');

    expect(parseMarkdownBlocks(markdown)).toEqual([
      { type: 'code', lang: 'sql', code: 'SELECT 1;' },
    ]);
  });

  it('does not close a fence with a shorter or different marker', () => {
    const markdown = ['````js', 'first', '```', '~~~', 'last', '````'].join('\n');

    expect(parseMarkdownBlocks(markdown)).toEqual([
      { type: 'code', lang: 'js', code: 'first\n```\n~~~\nlast' },
    ]);
  });

  it('treats the remainder of an unclosed fence as code', () => {
    expect(parseMarkdownBlocks('```\nconst a = 1;\n# Still code')).toEqual([
      { type: 'code', lang: '', code: 'const a = 1;\n# Still code' },
    ]);
  });

  it('groups unordered and ordered lists into separate blocks', () => {
    const markdown = [
      '- TypeScript',
      '* Vitest',
      '+ Node.js',
      '1. Install',
      '2. Configure',
      '3) Run tests',
      '- Review results',
    ].join('\n');

    expect(parseMarkdownBlocks(markdown)).toEqual([
      { type: 'list', ordered: false, items: ['TypeScript', 'Vitest', 'Node.js'] },
      { type: 'list', ordered: true, items: ['Install', 'Configure', 'Run tests'] },
      { type: 'list', ordered: false, items: ['Review results'] },
    ]);
  });

  it('parses checklist states and preserves zero-based source line indexes', () => {
    const markdown = [
      '# Checklist',
      '',
      '- [ ] Write tests',
      '* [x] Run tests',
      '+ [X] Review coverage',
      '- Regular list item',
      '',
      '  - [ ] Publish report',
    ].join('\r\n');

    const expected: MarkdownBlock[] = [
      { type: 'heading', level: 1, text: 'Checklist' },
      {
        type: 'checklist',
        items: [
          { text: 'Write tests', checked: false, lineIndex: 2 },
          { text: 'Run tests', checked: true, lineIndex: 3 },
          { text: 'Review coverage', checked: true, lineIndex: 4 },
        ],
      },
      { type: 'list', ordered: false, items: ['Regular list item'] },
      {
        type: 'checklist',
        items: [{ text: 'Publish report', checked: false, lineIndex: 7 }],
      },
    ];

    expect(parseMarkdownBlocks(markdown)).toEqual(expected);
  });

  it('keeps script markup as literal text in paragraph and code blocks', () => {
    const literal = '<script>alert(1)</script>';
    const markdown = [literal, '', '```html', literal, '```'].join('\n');

    expect(parseMarkdownBlocks(markdown)).toEqual([
      { type: 'paragraph', text: literal },
      { type: 'code', lang: 'html', code: literal },
    ]);
  });

  it('preserves inline markup as plain paragraph text', () => {
    const literal = '**Bold** and <script>alert(1)</script> and `code`';

    expect(parseMarkdownBlocks(literal)).toEqual([
      { type: 'paragraph', text: literal },
    ]);
  });
});

describe('toggleMarkdownChecklistLine', () => {
  it('checks an unchecked item and toggles it back without changing other lines', () => {
    const original = ['# Tasks', '', '- [ ] Write tests', '- [x] Run tests'].join('\n');
    const checked = ['# Tasks', '', '- [x] Write tests', '- [x] Run tests'].join('\n');

    expect(toggleMarkdownChecklistLine(original, 2)).toBe(checked);
    expect(toggleMarkdownChecklistLine(checked, 2)).toBe(original);
  });

  it('unchecks lowercase and uppercase checked items', () => {
    expect(toggleMarkdownChecklistLine('- [x] Done', 0)).toBe('- [ ] Done');
    expect(toggleMarkdownChecklistLine('* [X] Done', 0)).toBe('* [ ] Done');
  });

  it('preserves indentation, marker, whitespace, and mixed line endings', () => {
    const original = '# Tasks\r\n\r\n  +  [ ]  First  \n- [x] Second\rTail\r\n';
    const expected = '# Tasks\r\n\r\n  +  [x]  First  \n- [x] Second\rTail\r\n';

    expect(toggleMarkdownChecklistLine(original, 2)).toBe(expected);
  });

  it('uses the source line index returned by the Markdown parser', () => {
    const markdown = '# Tasks\n\n- [ ] First\n- [x] Second';
    const checklist = parseMarkdownBlocks(markdown).find(
      (block): block is Extract<MarkdownBlock, { type: 'checklist' }> =>
        block.type === 'checklist',
    );
    const item = checklist?.items[1];

    if (!item) {
      throw new Error('Expected a second checklist item.');
    }

    expect(item.lineIndex).toBe(3);
    const updated = toggleMarkdownChecklistLine(markdown, item.lineIndex);

    expect(updated).toBe('# Tasks\n\n- [ ] First\n- [ ] Second');
    expect(parseMarkdownBlocks(updated)).toEqual([
      { type: 'heading', level: 1, text: 'Tasks' },
      {
        type: 'checklist',
        items: [
          { text: 'First', checked: false, lineIndex: 2 },
          { text: 'Second', checked: false, lineIndex: 3 },
        ],
      },
    ]);
  });

  it.each([-1, 1.5, 10, Number.NaN, Number.POSITIVE_INFINITY]) (
    'leaves the source unchanged for invalid line index %s',
    (lineIndex) => {
      const markdown = '- [ ] First\n- [x] Second';
      expect(toggleMarkdownChecklistLine(markdown, lineIndex)).toBe(markdown);
    },
  );

  it.each(['# Heading', 'Paragraph', '- Regular item', '1. Ordered item', '- [y] Invalid', '']) (
    'does not modify a non-checklist line: %j',
    (line) => {
      expect(toggleMarkdownChecklistLine(line, 0)).toBe(line);
    },
  );

  it.each(['```', '~~~'])('does not toggle checklist syntax inside a %s fence', (fence) => {
    const markdown = [
      `${fence}markdown`,
      '- [ ] Example',
      fence,
      '- [ ] Real task',
    ].join('\n');

    expect(toggleMarkdownChecklistLine(markdown, 1)).toBe(markdown);
    expect(toggleMarkdownChecklistLine(markdown, 3)).toBe(
      [`${fence}markdown`, '- [ ] Example', fence, '- [x] Real task'].join('\n'),
    );
  });

  it('does not toggle a checklist-looking line inside an unclosed fence', () => {
    const markdown = '```markdown\n- [ ] Example';
    expect(toggleMarkdownChecklistLine(markdown, 1)).toBe(markdown);
  });
});

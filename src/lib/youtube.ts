type ParsedYouTubeUrl = {
  embedUrl: string;
  kind: 'video' | 'playlist';
  id: string;
};

const ALLOWED_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
]);

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID = /^[A-Za-z0-9_-]{2,128}$/;
const EMBED_BASE = 'https://www.youtube-nocookie.com/embed/';

function readSingleParameter(url: URL, name: string): string | null {
  const values = url.searchParams.getAll(name);
  if (values.length > 1) {
    throw new Error(`Liên kết YouTube chứa nhiều tham số ${name}.`);
  }
  return values[0] ?? null;
}

export function parseYouTubeUrl(rawUrl: string): ParsedYouTubeUrl {
  const input = rawUrl.trim();
  if (!input) {
    throw new Error('Vui lòng nhập liên kết YouTube.');
  }

  if (input.length > 8192 || /[\u0000-\u0020\u007f\\]/.test(input)) {
    throw new Error('Liên kết YouTube quá dài hoặc chứa ký tự không hợp lệ.');
  }

  if (!/^https?:\/\//i.test(input)) {
    throw new Error('Liên kết YouTube phải sử dụng giao thức HTTP hoặc HTTPS.');
  }

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error('Liên kết YouTube không đúng định dạng.');
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('Chỉ hỗ trợ liên kết HTTP hoặc HTTPS.');
  }

  const authority = /^https?:\/\/([^/?#]+)/i.exec(input)?.[1] ?? '';
  if (
    !ALLOWED_HOSTS.has(url.hostname)
    || !/^[A-Za-z0-9.-]+(?::\d+)?$/.test(authority)
    || url.username !== ''
    || url.password !== ''
    || url.port !== ''
  ) {
    throw new Error('Tên miền hoặc cổng YouTube không được hỗ trợ.');
  }

  const rawPath = input.slice(input.indexOf(authority) + authority.length).split(/[?#]/, 1)[0] ?? '';
  if (/(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(rawPath)) {
    throw new Error('Đường dẫn YouTube không hợp lệ.');
  }

  const path = url.pathname.replace(/\/$/, '') || '/';
  const list = readSingleParameter(url, 'list');
  const videoParameter = readSingleParameter(url, 'v');
  let videoId: string | null = null;
  let playlistPath = false;

  if (url.hostname === 'youtu.be') {
    const shortPath = /^\/([^/]+)$/.exec(path);
    if (!shortPath || !shortPath[1]) {
      throw new Error('Liên kết youtu.be phải chứa mã video.');
    }
    videoId = shortPath[1];
  } else if (path === '/watch') {
    videoId = videoParameter;
  } else if (path === '/playlist' || path === '/embed/videoseries' || path === '/') {
    playlistPath = true;
  } else {
    const videoPath = /^\/(?:shorts|live|embed)\/([^/]+)$/.exec(path);
    if (!videoPath || !videoPath[1]) {
      throw new Error('Đường dẫn YouTube không được hỗ trợ.');
    }
    videoId = videoPath[1];
  }

  if (videoParameter !== null && !VIDEO_ID.test(videoParameter)) {
    throw new Error('Mã video YouTube phải gồm đúng 11 ký tự hợp lệ.');
  }

  if (videoId !== null && !VIDEO_ID.test(videoId)) {
    throw new Error('Mã video YouTube phải gồm đúng 11 ký tự hợp lệ.');
  }

  if (videoId !== null && videoParameter !== null && videoId !== videoParameter) {
    throw new Error('Liên kết chứa các mã video YouTube không trùng khớp.');
  }

  // A watch URL containing both v and list represents the playlist.
  if (list !== null) {
    if (!PLAYLIST_ID.test(list)) {
      throw new Error('Mã danh sách phát YouTube không hợp lệ.');
    }
    return {
      kind: 'playlist',
      id: list,
      embedUrl: `${EMBED_BASE}videoseries?list=${encodeURIComponent(list)}`,
    };
  }

  if (playlistPath) {
    throw new Error('Liên kết thiếu mã danh sách phát YouTube (list).');
  }

  if (!videoId) {
    throw new Error('Liên kết thiếu mã video YouTube (v).');
  }

  return {
    kind: 'video',
    id: videoId,
    embedUrl: `${EMBED_BASE}${encodeURIComponent(videoId)}`,
  };
}

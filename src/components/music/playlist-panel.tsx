'use client';

import { useRef, useState, type FormEvent, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Music2,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useMusic } from '@/components/music/music-provider';
import { CURATED_YOUTUBE_PLAYLISTS } from '@/lib/sample-data';
import { parseYouTubeUrl } from '@/lib/youtube';

export function PlaylistPanel() {
  const {
    localTracks,
    activeTrackId,
    isLocalPlaying,
    localVolume,
    addLocalFiles,
    playLocalTrack,
    toggleLocalPlay,
    nextLocalTrack,
    prevLocalTrack,
    removeLocalTrack,
    setLocalVolume,
    youtubePlaylists,
    activeYoutubeId,
    addYouTubePlaylist,
    removeYouTubePlaylist,
    selectYouTubePlaylist,
  } = useMusic();
  const fileInput = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  function handleAddPlaylist(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setError('');
    try {
      parseYouTubeUrl(url);
      addYouTubePlaylist(title, url);
      setTitle('');
      setUrl('');
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Liên kết YouTube không hợp lệ.',
      );
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setDragging(false);
    addLocalFiles(event.dataTransfer.files);
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div>
        <p className="text-sm font-medium text-muted-foreground">Âm nhạc</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">
          Danh sách phát
        </h2>
      </div>

      <div className="mt-5 border-b border-border pb-6">
        <h3 className="text-sm font-semibold">Nhạc cục bộ (MP3 / WAV / OGG)</h3>
        <div
          className={`mt-3 rounded-xl border border-dashed p-4 text-center transition ${
            dragging ? 'border-primary bg-primary/5' : 'border-border'
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          <Upload
            aria-hidden="true"
            className="mx-auto text-muted-foreground"
            size={20}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Kéo thả tệp âm thanh vào đây, hoặc chọn từ thiết bị
          </p>
          <input
            accept="audio/*"
            className="sr-only"
            multiple
            onChange={(event) => {
              if (event.currentTarget.files) {
                addLocalFiles(event.currentTarget.files);
                event.currentTarget.value = '';
              }
            }}
            ref={fileInput}
            type="file"
          />
          <button
            className="mt-3 inline-flex items-center gap-2 rounded-lg border border-input px-3 py-2 text-sm font-medium hover:bg-muted"
            onClick={() => fileInput.current?.click()}
            type="button"
          >
            <Plus aria-hidden="true" size={16} />
            Chọn tệp
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            aria-label="Bài trước"
            className="rounded-lg border border-input p-2.5 transition hover:bg-muted disabled:opacity-40"
            disabled={
              localTracks.findIndex((track) => track.id === activeTrackId) <= 0
            }
            onClick={prevLocalTrack}
            type="button"
          >
            <SkipBack aria-hidden="true" size={17} />
          </button>
          <button
            aria-label={isLocalPlaying ? 'Tạm dừng nhạc' : 'Phát nhạc'}
            className="rounded-lg bg-primary p-2.5 text-primary-foreground transition hover:opacity-90"
            disabled={localTracks.length === 0}
            onClick={toggleLocalPlay}
            type="button"
          >
            {isLocalPlaying ? (
              <Pause aria-hidden="true" size={17} />
            ) : (
              <Play aria-hidden="true" size={17} />
            )}
          </button>
          <button
            aria-label="Bài tiếp theo"
            className="rounded-lg border border-input p-2.5 transition hover:bg-muted disabled:opacity-40"
            disabled={
              localTracks.findIndex((track) => track.id === activeTrackId) <
              0 ||
              localTracks.findIndex((track) => track.id === activeTrackId) >=
                localTracks.length - 1
            }
            onClick={nextLocalTrack}
            type="button"
          >
            <SkipForward aria-hidden="true" size={17} />
          </button>
          <label className="ml-auto flex min-w-32 flex-1 items-center gap-2 sm:max-w-48">
            <Volume2 aria-hidden="true" className="shrink-0 text-muted-foreground" size={17} />
            <input
              aria-label="Âm lượng nhạc cục bộ"
              className="w-full accent-primary"
              max={100}
              min={0}
              onChange={(event) => setLocalVolume(Number(event.target.value) / 100)}
              type="range"
              value={Math.round(localVolume * 100)}
            />
          </label>
        </div>

        <ul className="mt-3 space-y-1">
          {localTracks.length === 0 ? (
            <li className="rounded-lg bg-muted/50 px-3 py-3 text-sm text-muted-foreground">
              Chưa có bài hát. Thêm tệp âm thanh để bắt đầu.
            </li>
          ) : (
            localTracks.map((track) => (
              <li
                className={`flex items-center gap-2 rounded-lg px-3 py-2 ${
                  track.id === activeTrackId
                    ? 'bg-primary/10 text-foreground'
                    : 'hover:bg-muted/60'
                }`}
                key={track.id}
              >
                <Music2
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground"
                  size={16}
                />
                <button
                  aria-current={track.id === activeTrackId ? 'true' : undefined}
                  className="min-w-0 flex-1 truncate text-left text-sm"
                  onClick={() => playLocalTrack(track.id)}
                  type="button"
                >
                  {track.name}
                </button>
                <button
                  aria-label={`Xóa ${track.name}`}
                  className="rounded p-1.5 text-muted-foreground hover:bg-background hover:text-destructive"
                  onClick={() => removeLocalTrack(track.id)}
                  type="button"
                >
                  <Trash2 aria-hidden="true" size={15} />
                </button>
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Danh sách phát YouTube / Lo-fi</h3>
          <button
            className="inline-flex items-center gap-1.5 rounded-lg border border-input px-3 py-2 text-xs font-medium hover:bg-muted"
            onClick={() => {
              CURATED_YOUTUBE_PLAYLISTS.forEach((item) =>
                addYouTubePlaylist(item.title, item.url),
              );
              if (CURATED_YOUTUBE_PLAYLISTS[0]) {
                selectYouTubePlaylist(CURATED_YOUTUBE_PLAYLISTS[0].id);
              }
            }}
            type="button"
          >
            <Plus aria-hidden="true" size={15} />
            Nạp playlist mẫu
          </button>
        </div>

        <form className="mt-3 space-y-2" onSubmit={handleAddPlaylist}>
          <label className="sr-only" htmlFor="youtube-title">
            Tên playlist
          </label>
          <input
            className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            id="youtube-title"
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Tên playlist"
            value={title}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="youtube-url">
              Liên kết YouTube
            </label>
            <input
              className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              id="youtube-url"
              onChange={(event) => setUrl(event.target.value)}
              placeholder="Dán liên kết YouTube"
              required
              type="url"
              value={url}
            />
            <button
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
              type="submit"
            >
              <Plus aria-hidden="true" size={16} />
              Thêm
            </button>
          </div>
        </form>

        {error && (
          <p
            className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            role="alert"
          >
            {error}
          </p>
        )}

        <ul className="mt-3 space-y-1">
          {youtubePlaylists.length === 0 ? (
            <li className="rounded-lg bg-muted/50 px-3 py-3 text-sm text-muted-foreground">
              Chưa có playlist YouTube đã lưu.
            </li>
          ) : (
            youtubePlaylists.map((item) => (
              <li
                className={`flex items-center gap-2 rounded-lg px-3 py-2 ${
                  item.id === activeYoutubeId
                    ? 'bg-primary/10'
                    : 'hover:bg-muted/60'
                }`}
                key={item.id}
              >
                <button
                  aria-label={`Phát ${item.title}`}
                  className="rounded p-1.5 text-primary hover:bg-background"
                  onClick={() => selectYouTubePlaylist(item.id)}
                  type="button"
                >
                  <Play aria-hidden="true" size={15} />
                </button>
                <span className="min-w-0 flex-1 truncate text-sm">
                  {item.title}
                </span>
                <button
                  aria-label={`Xóa ${item.title}`}
                  className="rounded p-1.5 text-muted-foreground hover:bg-background hover:text-destructive"
                  onClick={() => removeYouTubePlaylist(item.id)}
                  type="button"
                >
                  <Trash2 aria-hidden="true" size={15} />
                </button>
              </li>
            ))
          )}
        </ul>

        {youtubePlaylists.find((item) => item.id === activeYoutubeId) && (
          <div className="mt-4 aspect-video w-full overflow-hidden rounded-xl border border-border bg-muted">
            <iframe
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="h-full w-full"
              src={
                youtubePlaylists.find((item) => item.id === activeYoutubeId)!
                  .embedUrl
              }
              title={
                youtubePlaylists.find((item) => item.id === activeYoutubeId)!
                  .title
              }
            />
          </div>
        )}
      </div>
    </section>
  );
}

export default PlaylistPanel;

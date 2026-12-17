'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Music2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useMusic } from '@/components/music/music-provider';

export default function MiniPlayer() {
  const music = useMusic();
  const [expanded, setExpanded] = useState(false);
  const activeTrack = music.localTracks.find((track) => track.id === music.activeTrackId);
  const activeYoutube = music.youtubePlaylists.find((item) => item.id === music.activeYoutubeId);
  const hasAmbient = Object.values(music.ambientVolumes).some((volume) => volume > 0);
  const visible =
    music.secondsLeft > 0 &&
    (music.isRunning ||
      hasAmbient ||
      Boolean(music.activeTrackId) ||
      Boolean(music.activeYoutubeId) ||
      music.miniPlayerOpen);

  if (!visible) return null;

  const minutes = Math.floor(music.secondsLeft / 60).toString().padStart(2, '0');
  const seconds = (music.secondsLeft % 60).toString().padStart(2, '0');
  const musicActive = Boolean(activeTrack || activeYoutube || hasAmbient);
  const musicPlaying = Boolean(music.isLocalPlaying || activeYoutube || (hasAmbient && !music.masterMuted));

  return (
    <aside className="fixed bottom-4 right-4 z-40 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--card-fg)] shadow-xl">
      <div className="flex items-center gap-2 p-2">
        <div className="flex items-center gap-2 rounded-xl bg-[var(--muted)] px-3 py-2">
          <span className="font-mono text-sm font-semibold tabular-nums" aria-label="Pomodoro timer">
            {minutes}:{seconds}
          </span>
          <button
            type="button"
            onClick={music.startPausePomodoro}
            className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-[var(--card)]"
            aria-label={music.isRunning ? 'Tạm dừng Pomodoro' : 'Bắt đầu Pomodoro'}
          >
            {music.isRunning ? <Pause size={16} /> : <Play size={16} />}
          </button>
        </div>

        <div className="flex min-w-0 items-center gap-2 px-1">
          <Music2 size={17} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span className="max-w-32 truncate text-sm">
            {activeTrack?.name ?? activeYoutube?.title ?? (hasAmbient ? 'Âm thanh nền' : 'Chưa phát nhạc')}
          </span>
          <button
            type="button"
            onClick={() => {
              if (activeTrack) music.toggleLocalPlay();
              else if (hasAmbient) music.toggleMasterMute();
              else if (music.localTracks.length > 0) music.toggleLocalPlay();
            }}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--muted)]"
            aria-label={musicPlaying ? 'Tạm dừng hoặc tắt tiếng' : 'Phát nhạc'}
            disabled={!musicActive && music.localTracks.length === 0}
          >
            {musicPlaying ? <Pause size={16} /> : <Play size={16} />}
          </button>
          {hasAmbient && (
            <button
              type="button"
              onClick={music.toggleMasterMute}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--muted)]"
              aria-label={music.masterMuted ? 'Bật tiếng' : 'Tắt tiếng'}
            >
              {music.masterMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          )}
        </div>

        <Link
          href="/focus-music"
          className="hidden size-8 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--muted)] sm:inline-flex"
          aria-label="Mở Học và Nhạc"
        >
          <ExternalLink size={16} />
        </Link>
        <button
          type="button"
          onClick={() => {
            const next = !expanded;
            setExpanded(next);
            music.setMiniPlayerOpen(next);
          }}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--muted)]"
          aria-label={expanded ? 'Thu gọn trình phát' : 'Mở rộng trình phát'}
          aria-expanded={expanded}
        >
          {expanded ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
        </button>
      </div>

      <div className={expanded ? 'border-t border-[var(--border)] p-3' : 'h-0 w-0 overflow-hidden opacity-0 pointer-events-none'}>
        {activeYoutube && (
          <iframe
            title={`Phát ${activeYoutube.title}`}
            src={activeYoutube.embedUrl}
            className={expanded ? 'h-24 w-40 rounded-lg' : 'h-0 w-0 opacity-0 pointer-events-none'}
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}
        {expanded && (
          <p className="mt-2 text-xs text-[var(--muted-fg)]">
            {music.isRunning ? 'Pomodoro đang chạy' : 'Trình phát nhạc'}
          </p>
        )}
      </div>
    </aside>
  );
}

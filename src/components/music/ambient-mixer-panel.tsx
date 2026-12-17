'use client';

import { Volume2, VolumeX } from 'lucide-react';
import { useMusic } from '@/components/music/music-provider';
import { AMBIENT_CHANNEL_META } from '@/lib/ambient-audio';
import type { AmbientChannelId } from '@/lib/types';

const PRESETS: ReadonlyArray<{
  label: string;
  volumes: Record<AmbientChannelId, number>;
}> = [
  {
    label: 'Mưa + Brown Noise',
    volumes: { rain: 0.55, ocean: 0, brown: 0.28, pink: 0, cafe: 0 },
  },
  {
    label: 'Quán cà phê học bài',
    volumes: { rain: 0, ocean: 0, brown: 0, pink: 0, cafe: 0.55 },
  },
  {
    label: 'Sóng biển thư giãn',
    volumes: { rain: 0, ocean: 0.62, brown: 0, pink: 0, cafe: 0 },
  },
];

export function AmbientMixerPanel() {
  const {
    ambientVolumes,
    masterMuted,
    setChannelVolume,
    toggleMasterMute,
    stopAllAmbient,
  } = useMusic();

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Âm thanh nền</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">Ambient mixer</h2>
        </div>
        <div className="flex gap-2">
          <button
            aria-pressed={masterMuted}
            className="inline-flex items-center gap-2 rounded-lg border border-input px-3 py-2 text-sm font-medium transition hover:bg-muted"
            onClick={toggleMasterMute}
            type="button"
          >
            {masterMuted ? (
              <VolumeX aria-hidden="true" size={17} />
            ) : (
              <Volume2 aria-hidden="true" size={17} />
            )}
            {masterMuted ? 'Bật tiếng' : 'Tắt tiếng'}
          </button>
          <button
            className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            onClick={stopAllAmbient}
            type="button"
          >
            Tắt tất cả
          </button>
        </div>
      </div>

      <div className="mt-5">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Chọn nhanh
        </p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              className="rounded-full border border-border px-3 py-1.5 text-xs font-medium transition hover:bg-muted"
              key={preset.label}
              onClick={() => {
                AMBIENT_CHANNEL_META.forEach(({ id }) =>
                  setChannelVolume(id, preset.volumes[id]),
                );
              }}
              type="button"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {AMBIENT_CHANNEL_META.map((channel) => {
          const percentage = Math.round(ambientVolumes[channel.id] * 100);
          return (
            <div
              className="rounded-xl border border-border p-4"
              key={channel.id}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <label
                    className="text-sm font-semibold"
                    htmlFor={`ambient-${channel.id}`}
                  >
                    {channel.label}
                  </label>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {channel.description}
                  </p>
                </div>
                <output
                  aria-live="polite"
                  className="min-w-12 text-right text-sm font-semibold tabular-nums"
                  htmlFor={`ambient-${channel.id}`}
                >
                  {percentage}%
                </output>
              </div>
              <input
                aria-label={`${channel.label} volume`}
                className="mt-4 w-full accent-primary"
                id={`ambient-${channel.id}`}
                max={100}
                min={0}
                onChange={(event) =>
                  setChannelVolume(channel.id, Number(event.target.value) / 100)
                }
                type="range"
                value={percentage}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default AmbientMixerPanel;

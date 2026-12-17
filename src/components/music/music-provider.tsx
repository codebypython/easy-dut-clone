'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AmbientAudioEngine } from '@/lib/ambient-audio';
import {
  defaultMusicData,
  defaultPomodoroData,
  loadMusicData,
  loadPomodoroData,
  saveMusicData,
  savePomodoroData,
} from '@/lib/storage';
import { parseYouTubeUrl } from '@/lib/youtube';
import type {
  AmbientChannelId,
  MusicData,
  PomodoroData,
  PomodoroMode,
  YouTubePlaylistItem,
} from '@/lib/types';

export type LocalTrack = {
  id: string;
  name: string;
  url: string;
  duration?: number;
};

export interface MusicContextValue {
  pomodoro: PomodoroData;
  mode: PomodoroMode;
  secondsLeft: number;
  isRunning: boolean;
  startPausePomodoro: () => void;
  resetPomodoro: () => void;
  switchPomodoroMode: (mode: PomodoroMode) => void;
  setPomodoroDurations: (
    focus: number,
    shortBreak: number,
    longBreak: number,
  ) => void;
  setActiveCourseCode: (code: string) => void;
  ambientVolumes: MusicData['ambientVolumes'];
  masterMuted: boolean;
  setChannelVolume: (channel: AmbientChannelId, volume: number) => void;
  toggleMasterMute: () => void;
  stopAllAmbient: () => void;
  localTracks: LocalTrack[];
  activeTrackId: string | null;
  isLocalPlaying: boolean;
  localVolume: number;
  addLocalFiles: (files: FileList | File[]) => void;
  playLocalTrack: (id: string) => void;
  toggleLocalPlay: () => void;
  nextLocalTrack: () => void;
  prevLocalTrack: () => void;
  removeLocalTrack: (id: string) => void;
  setLocalVolume: (volume: number) => void;
  youtubePlaylists: YouTubePlaylistItem[];
  activeYoutubeId: string | null;
  addYouTubePlaylist: (title: string, url: string) => void;
  removeYouTubePlaylist: (id: string) => void;
  selectYouTubePlaylist: (id: string | null) => void;
  miniPlayerOpen: boolean;
  setMiniPlayerOpen: (open: boolean) => void;
}

interface MusicProviderProps {
  children: ReactNode;
}

const MusicContext = createContext<MusicContextValue | null>(null);

const INITIAL_MODE: PomodoroMode = 'focus';
const DEFAULT_LOCAL_VOLUME = 0.8;

function durationForMode(data: PomodoroData, mode: PomodoroMode): number {
  if (mode === 'shortBreak') return data.shortBreakMinutes;
  if (mode === 'longBreak') return data.longBreakMinutes;
  return data.focusMinutes;
}

function clampVolume(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function createTrackId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function MusicProvider({ children }: MusicProviderProps) {
  const [pomodoro, setPomodoro] = useState<PomodoroData>(defaultPomodoroData);
  const [mode, setMode] = useState<PomodoroMode>(INITIAL_MODE);
  const [secondsLeft, setSecondsLeft] = useState(
    defaultPomodoroData().focusMinutes * 60,
  );
  const [isRunning, setIsRunning] = useState(false);
  const [ambientVolumes, setAmbientVolumes] = useState<
    MusicData['ambientVolumes']
  >(defaultMusicData().ambientVolumes);
  const [masterMuted, setMasterMuted] = useState(false);
  const [localTracks, setLocalTracks] = useState<LocalTrack[]>([]);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [isLocalPlaying, setIsLocalPlaying] = useState(false);
  const [localVolume, setLocalVolumeState] = useState(DEFAULT_LOCAL_VOLUME);
  const [youtubePlaylists, setYouTubePlaylists] = useState<
    YouTubePlaylistItem[]
  >([]);
  const [activeYoutubeId, setActiveYoutubeId] = useState<string | null>(null);
  const [miniPlayerOpen, setMiniPlayerOpen] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const engineRef = useRef<AmbientAudioEngine | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tracksRef = useRef<LocalTrack[]>([]);
  const activeTrackIdRef = useRef<string | null>(null);

  useEffect(() => {
    tracksRef.current = localTracks;
  }, [localTracks]);

  useEffect(() => {
    activeTrackIdRef.current = activeTrackId;
  }, [activeTrackId]);

  useEffect(() => {
    const storedPomodoro = loadPomodoroData();
    const storedMusic = loadMusicData();

    setPomodoro(storedPomodoro);
    setSecondsLeft(storedPomodoro.focusMinutes * 60);
    setAmbientVolumes(storedMusic.ambientVolumes);
    setMasterMuted(storedMusic.masterMuted);
    setYouTubePlaylists(storedMusic.youtubePlaylists);
    setActiveYoutubeId(storedMusic.activeYoutubeId);
    setInitialized(true);

    const engine = new AmbientAudioEngine();
    engineRef.current = engine;
    engine.sync(storedMusic.ambientVolumes, storedMusic.masterMuted);

    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = DEFAULT_LOCAL_VOLUME;
    audio.addEventListener('ended', () => {
      const tracks = tracksRef.current;
      const currentIndex = tracks.findIndex(
        (track) => track.id === activeTrackIdRef.current,
      );

      if (currentIndex >= 0 && currentIndex < tracks.length - 1) {
        const next = tracks[currentIndex + 1];
        setActiveTrackId(next.id);
        setIsLocalPlaying(true);
      } else {
        setIsLocalPlaying(false);
      }
    });
    audio.addEventListener('loadedmetadata', () => {
      const id = activeTrackIdRef.current;
      if (id === null || !Number.isFinite(audio.duration)) return;

      setLocalTracks((tracks) =>
        tracks.map((track) =>
          track.id === id ? { ...track, duration: audio.duration } : track,
        ),
      );
    });
    audioRef.current = audio;

    return () => {
      engine.dispose();
      engineRef.current = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audioRef.current = null;

      for (const track of tracksRef.current) {
        URL.revokeObjectURL(track.url);
      }
    };
  }, []);

  useEffect(() => {
    if (!initialized) return;

    try {
      savePomodoroData(pomodoro);
      saveMusicData({
        ambientVolumes,
        masterMuted,
        youtubePlaylists,
        activeYoutubeId,
      });
    } catch {
      return;
    }
  }, [
    activeYoutubeId,
    ambientVolumes,
    initialized,
    masterMuted,
    pomodoro,
    youtubePlaylists,
  ]);

  useEffect(() => {
    if (!initialized || !isRunning) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((current) => {
        if (current > 0) return current - 1;

        setIsRunning(false);
        setPomodoro((data) => ({
          ...data,
          completedSessions:
            mode === 'focus'
              ? data.completedSessions + 1
              : data.completedSessions,
          totalFocusMinutes:
            mode === 'focus'
              ? data.totalFocusMinutes + data.focusMinutes
              : data.totalFocusMinutes,
        }));
        return durationForMode(pomodoro, mode) * 60;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [initialized, isRunning, mode, pomodoro]);

  useEffect(() => {
    const audio = audioRef.current;
    const track = localTracks.find((item) => item.id === activeTrackId);

    if (!audio || !track) return;

    if (audio.src !== track.url) {
      audio.src = track.url;
      audio.load();
    }

    audio.volume = localVolume;

    if (isLocalPlaying) {
      void audio.play().catch(() => setIsLocalPlaying(false));
    } else {
      audio.pause();
    }
  }, [activeTrackId, isLocalPlaying, localTracks, localVolume]);

  const startPausePomodoro = useCallback(() => {
    setIsRunning((running) => !running);
  }, []);

  const resetPomodoro = useCallback(() => {
    setIsRunning(false);
    setSecondsLeft(durationForMode(pomodoro, mode) * 60);
  }, [mode, pomodoro]);

  const switchPomodoroMode = useCallback(
    (nextMode: PomodoroMode) => {
      setIsRunning(false);
      setMode(nextMode);
      setSecondsLeft(durationForMode(pomodoro, nextMode) * 60);
    },
    [pomodoro],
  );

  const setPomodoroDurations = useCallback(
    (focus: number, shortBreak: number, longBreak: number) => {
      const next: PomodoroData = {
        ...pomodoro,
        focusMinutes: Math.max(1, Math.round(focus)),
        shortBreakMinutes: Math.max(1, Math.round(shortBreak)),
        longBreakMinutes: Math.max(1, Math.round(longBreak)),
      };
      setPomodoro(next);
      if (!isRunning) {
        setSecondsLeft(durationForMode(next, mode) * 60);
      }
    },
    [isRunning, mode, pomodoro],
  );

  const setActiveCourseCode = useCallback((code: string) => {
    setPomodoro((data) => ({ ...data, activeCourseCode: code }));
  }, []);

  const setChannelVolume = useCallback(
    (channel: AmbientChannelId, volume: number) => {
      const next = { ...ambientVolumes, [channel]: clampVolume(volume) };
      setAmbientVolumes(next);
      engineRef.current?.setChannelVolume(channel, next[channel]);
    },
    [ambientVolumes],
  );

  const toggleMasterMute = useCallback(() => {
    setMasterMuted((muted) => {
      const next = !muted;
      engineRef.current?.setMasterMuted(next);
      return next;
    });
  }, []);

  const stopAllAmbient = useCallback(() => {
    const next = {
      rain: 0,
      ocean: 0,
      brown: 0,
      pink: 0,
      cafe: 0,
    };
    setAmbientVolumes(next);
    engineRef.current?.setVolumes(next);
  }, []);

  const addLocalFiles = useCallback((files: FileList | File[]) => {
    const incoming = Array.from(files)
      .filter((file) => file.type.startsWith('audio/'))
      .map((file) => ({
        id: createTrackId(),
        name: file.name,
        url: URL.createObjectURL(file),
      }));

    if (incoming.length === 0) return;

    setLocalTracks((tracks) => [...tracks, ...incoming]);
    setActiveTrackId((current) => current ?? incoming[0]?.id ?? null);
  }, []);

  const playLocalTrack = useCallback((id: string) => {
    setActiveTrackId(id);
    setIsLocalPlaying(true);
  }, []);

  const toggleLocalPlay = useCallback(() => {
    if (activeTrackId === null && localTracks[0]) {
      setActiveTrackId(localTracks[0].id);
      setIsLocalPlaying(true);
      return;
    }
    setIsLocalPlaying((playing) => !playing);
  }, [activeTrackId, localTracks]);

  const nextLocalTrack = useCallback(() => {
    const index = localTracks.findIndex((track) => track.id === activeTrackId);
    const next = localTracks[index + 1];
    if (next) {
      setActiveTrackId(next.id);
      setIsLocalPlaying(true);
    }
  }, [activeTrackId, localTracks]);

  const prevLocalTrack = useCallback(() => {
    const index = localTracks.findIndex((track) => track.id === activeTrackId);
    const previous = localTracks[index - 1];
    if (previous) {
      setActiveTrackId(previous.id);
      setIsLocalPlaying(true);
    }
  }, [activeTrackId, localTracks]);

  const removeLocalTrack = useCallback(
    (id: string) => {
      const removed = localTracks.find((track) => track.id === id);
      if (!removed) return;

      URL.revokeObjectURL(removed.url);
      const remaining = localTracks.filter((track) => track.id !== id);
      setLocalTracks(remaining);

      if (activeTrackId === id) {
        const next = remaining[0];
        setActiveTrackId(next?.id ?? null);
        setIsLocalPlaying(false);
      }
    },
    [activeTrackId, localTracks],
  );

  const setLocalVolume = useCallback((volume: number) => {
    const next = clampVolume(volume);
    setLocalVolumeState(next);
    if (audioRef.current) audioRef.current.volume = next;
  }, []);

  const addYouTubePlaylist = useCallback((title: string, url: string) => {
    const parsed = parseYouTubeUrl(url);
    const item: YouTubePlaylistItem = {
      id: parsed.id,
      title: title.trim() || parsed.id,
      url: url.trim(),
      embedUrl: parsed.embedUrl,
      kind: parsed.kind,
    };

    setYouTubePlaylists((items) => [
      ...items.filter((existing) => existing.id !== item.id),
      item,
    ]);
    setActiveYoutubeId(item.id);
  }, []);

  const removeYouTubePlaylist = useCallback(
    (id: string) => {
      setYouTubePlaylists((items) =>
        items.filter((item) => item.id !== id),
      );
      setActiveYoutubeId((current) => (current === id ? null : current));
    },
    [],
  );

  const selectYouTubePlaylist = useCallback((id: string | null) => {
    setActiveYoutubeId(id);
  }, []);

  const value = useMemo<MusicContextValue>(
    () => ({
      pomodoro,
      mode,
      secondsLeft,
      isRunning,
      startPausePomodoro,
      resetPomodoro,
      switchPomodoroMode,
      setPomodoroDurations,
      setActiveCourseCode,
      ambientVolumes,
      masterMuted,
      setChannelVolume,
      toggleMasterMute,
      stopAllAmbient,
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
      miniPlayerOpen,
      setMiniPlayerOpen,
    }),
    [
      activeTrackId,
      activeYoutubeId,
      addLocalFiles,
      addYouTubePlaylist,
      ambientVolumes,
      isLocalPlaying,
      isRunning,
      localTracks,
      localVolume,
      masterMuted,
      miniPlayerOpen,
      mode,
      nextLocalTrack,
      pomodoro,
      prevLocalTrack,
      removeLocalTrack,
      removeYouTubePlaylist,
      resetPomodoro,
      selectYouTubePlaylist,
      secondsLeft,
      setActiveCourseCode,
      setChannelVolume,
      setLocalVolume,
      setPomodoroDurations,
      startPausePomodoro,
      stopAllAmbient,
      switchPomodoroMode,
      toggleLocalPlay,
      toggleMasterMute,
      youtubePlaylists,
    ],
  );

  return (
    <MusicContext.Provider value={value}>{children}</MusicContext.Provider>
  );
}

export function useMusic(): MusicContextValue {
  const context = useContext(MusicContext);

  if (context === null) {
    throw new Error('useMusic must be used within a MusicProvider.');
  }

  return context;
}

export default MusicProvider;

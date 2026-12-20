import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  Disc3,
  RotateCcw,
  RotateCw,
  Timer
} from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { FileItem } from '../types';
import { ensureFileContentLoaded, getFileType } from '../utils/fileSystem';
import { isTauriRuntime } from '../utils/craftViewers';
import { extractAudioMetadata, type AudioMetadata } from '../utils/audioMetadata';

interface AudioViewerProps {
  file: FileItem;
  allFiles?: FileItem[];
  isStandaloneLaunch?: boolean;
}

type RepeatMode = 'off' | 'all' | 'one';

const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'wma', 'weba']);
const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const SLEEP_OPTIONS = [0, 15, 30, 60];

function isAudioItem(item: FileItem): boolean {
  if (item.type === 'folder') return false;
  if (item.type === 'audio') return true;
  const ext = (item.extension || item.name.split('.').pop() || '').toLowerCase();
  return AUDIO_EXTENSIONS.has(ext) || getFileType(item.name).type === 'audio';
}

function getFolderKey(item: FileItem): string {
  const raw = (item.fullPath || item.path || '').replace(/\\/g, '/');
  const idx = raw.lastIndexOf('/');
  return idx >= 0 ? raw.slice(0, idx).toLowerCase() : '';
}

function collectSameFolderSiblings(tree: FileItem[], target: FileItem): FileItem[] {
  const targetNorm = (target.fullPath || target.path || target.id).replace(/\\/g, '/').toLowerCase();

  const walk = (items: FileItem[]): FileItem[] | null => {
    for (const item of items) {
      if (item.type === 'folder' && item.children) {
        const found = walk(item.children);
        if (found) return found;
      } else if (item.type !== 'folder') {
        const itemNorm = (item.fullPath || item.path || item.id).replace(/\\/g, '/').toLowerCase();
        if (item.id === target.id || itemNorm === targetNorm) {
          return items;
        }
      }
    }
    return null;
  };

  const direct = walk(tree);
  if (direct) return direct;

  const targetFolder = getFolderKey(target);
  const flat: FileItem[] = [];
  const collectFlat = (items: FileItem[]) => {
    for (const item of items) {
      if (item.type === 'folder' && item.children) collectFlat(item.children);
      else if (item.type !== 'folder' && getFolderKey(item) === targetFolder) flat.push(item);
    }
  };
  collectFlat(tree);
  return flat;
}

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const total = Math.floor(secs);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function getAudioMime(item: FileItem): string {
  const ext = (item.extension || item.name.split('.').pop() || 'mp3').toLowerCase();
  const map: Record<string, string> = {
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    flac: 'audio/flac',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
    opus: 'audio/opus',
    weba: 'audio/webm',
    wma: 'audio/x-ms-wma'
  };
  return map[ext] || `audio/${ext}`;
}

interface CdDiscProps {
  isPlaying: boolean;
  activeCoverUrl: string | null;
  displayTitle: string;
  playbackRate: number;
  onTogglePlay: () => void;
}

const CdDisc = React.memo<CdDiscProps>(
  ({ isPlaying, activeCoverUrl, displayTitle, playbackRate, onTogglePlay }) => {
    const spinDuration = Math.max(4, Math.round((10 / (playbackRate || 1)) * 10) / 10);
    return (
      <div
        onClick={onTogglePlay}
        title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
        style={{
          position: 'relative',
          width: 316,
          height: 316,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          userSelect: 'none'
        }}
      >
        {/* Outer Turntable Halo Ring */}
        <div
          style={{
            position: 'absolute',
            inset: -12,
            borderRadius: '50%',
            border: isPlaying
              ? '1px solid rgba(99, 102, 241, 0.35)'
              : '1px solid var(--border-color)',
            boxShadow: isPlaying
              ? '0 0 44px rgba(99, 102, 241, 0.16)'
              : 'none',
            animation: isPlaying ? 'audioHaloPulse 2.8s ease-in-out infinite' : 'none',
            pointerEvents: 'none',
            transition: 'border-color 0.35s ease, box-shadow 0.35s ease'
          }}
        />

        {/* Main Spinning Disc */}
        <div
          style={{
            position: 'relative',
            width: 316,
            height: 316,
            borderRadius: '50%',
            boxShadow: isPlaying
              ? '0 28px 64px rgba(0, 0, 0, 0.52), 0 0 0 1px rgba(255, 255, 255, 0.12)'
              : '0 16px 40px rgba(0, 0, 0, 0.34), 0 0 0 1px rgba(255, 255, 255, 0.08)',
            transform: isPlaying ? 'scale(1)' : 'scale(0.965)',
            transition: 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.35s ease'
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              position: 'relative',
              overflow: 'hidden',
              background: activeCoverUrl
                ? 'var(--bg-surface)'
                : 'conic-gradient(from 135deg, #18181b, #27272a, #1e1b4b, #312e81, #18181b)',
              animation: `audioCdSpin ${spinDuration}s linear infinite`,
              animationPlayState: isPlaying ? 'running' : 'paused',
              willChange: 'transform'
            }}
          >
            {activeCoverUrl ? (
              <img
                src={activeCoverUrl}
                alt={displayTitle}
                decoding="async"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            ) : (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'rgba(255, 255, 255, 0.16)'
                }}
              >
                <Disc3 size={156} strokeWidth={0.9} />
              </div>
            )}

            {/* Optical Specular Sheen */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                background:
                  'conic-gradient(from 25deg, rgba(255,255,255,0.16), transparent 18%, transparent 48%, rgba(255,255,255,0.1) 66%, transparent 86%)',
                pointerEvents: 'none'
              }}
            />

            {/* Fine Concentric Grooves */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                background:
                  'repeating-radial-gradient(circle at center, transparent 0px, transparent 5px, rgba(255,255,255,0.035) 6px, transparent 7px)',
                pointerEvents: 'none'
              }}
            />
          </div>

          {/* Center Metallic Spindle Ring */}
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: 68,
              height: 68,
              borderRadius: '50%',
              background: 'rgba(18, 18, 22, 0.65)',
              backdropFilter: 'blur(10px)',
              border: '1.5px solid rgba(255, 255, 255, 0.28)',
              boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none'
            }}
          >
            <div
              style={{
                width: 22,
                height: 22,
                borderRadius: '50%',
                background: 'var(--bg-main)',
                border: '2px solid rgba(255, 255, 255, 0.35)',
                boxShadow: '0 0 0 3px rgba(0, 0, 0, 0.25)'
              }}
            />
          </div>
        </div>
      </div>
    );
  }
);

export const AudioViewer: React.FC<AudioViewerProps> = ({ file, allFiles = [], isStandaloneLaunch = false }) => {
  const [currentTrack, setCurrentTrack] = useState<FileItem>(file);
  const [audioSrc, setAudioSrc] = useState<string>('');
  const [metadata, setMetadata] = useState<AudioMetadata>({});
  const [folderCoverUrl, setFolderCoverUrl] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(0.9);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [shouldAutoplay, setShouldAutoplay] = useState<boolean>(false);

  // Extra Audio Controls: A-B Loop & Sleep Timer
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [sleepMinutes, setSleepMinutes] = useState<number>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackObjectUrlRef = useRef<string | null>(null);
  const metadataCacheRef = useRef<Map<string, AudioMetadata>>(new Map());

  useEffect(() => {
    setCurrentTrack(file);
    setCurrentTime(0);
    setDuration(0);
    setLoopA(null);
    setLoopB(null);
  }, [file.id, file.fullPath]);

  const { subfolderTracks, coverImageCandidate } = useMemo(() => {
    const siblings = isStandaloneLaunch ? allFiles : collectSameFolderSiblings(allFiles, currentTrack);
    const tracks = siblings.filter(isAudioItem);
    const hasCurrent = tracks.some(
      (t) => t.id === currentTrack.id || (t.fullPath && t.fullPath === currentTrack.fullPath)
    );
    const normalizedTracks = hasCurrent ? tracks : [currentTrack, ...tracks];

    const coverImg = siblings.find(
      (s) =>
        s.type === 'image' &&
        /^(cover|folder|album|front|art)\b/i.test(s.name.replace(/\.[^.]+$/, ''))
    );

    return { subfolderTracks: normalizedTracks, coverImageCandidate: coverImg || null };
  }, [allFiles, currentTrack, isStandaloneLaunch]);

  useEffect(() => {
    let cancelled = false;

    const loadTrack = async () => {
      let target = currentTrack;
      if (!target.url && !target.arrayBuffer) {
        const loaded = await ensureFileContentLoaded(target);
        if (loaded && !cancelled) {
          target = { ...target, ...loaded };
        }
      }
      if (cancelled) return;

      if (trackObjectUrlRef.current) {
        URL.revokeObjectURL(trackObjectUrlRef.current);
        trackObjectUrlRef.current = null;
      }

      let src = target.url || '';
      if (!src && target.arrayBuffer) {
        const url = URL.createObjectURL(new Blob([target.arrayBuffer], { type: getAudioMime(target) }));
        trackObjectUrlRef.current = url;
        src = url;
      }
      setAudioSrc(src);

      const cacheKey = target.fullPath || target.path || target.id;
      const cachedMeta = metadataCacheRef.current.get(cacheKey);
      if (cachedMeta) {
        setMetadata(cachedMeta);
        return;
      }

      const meta = extractAudioMetadata(target.arrayBuffer);
      if (metadataCacheRef.current.size >= 40) {
        const oldestKey = metadataCacheRef.current.keys().next().value;
        if (oldestKey) {
          const evicted = metadataCacheRef.current.get(oldestKey);
          if (evicted?.coverUrl) URL.revokeObjectURL(evicted.coverUrl);
          metadataCacheRef.current.delete(oldestKey);
        }
      }
      metadataCacheRef.current.set(cacheKey, meta);
      setMetadata(meta);
    };

    loadTrack();
    return () => {
      cancelled = true;
    };
  }, [currentTrack]);

  useEffect(() => {
    let cancelled = false;
    let tempUrl: string | null = null;

    if (!coverImageCandidate) {
      setFolderCoverUrl(null);
      return;
    }

    const loadCover = async () => {
      let imgItem = coverImageCandidate;
      if (!imgItem.url && !imgItem.arrayBuffer) {
        const loaded = await ensureFileContentLoaded(imgItem);
        if (loaded && !cancelled) imgItem = { ...imgItem, ...loaded };
      }
      if (cancelled) return;
      if (imgItem.url) {
        setFolderCoverUrl(imgItem.url);
      } else if (imgItem.arrayBuffer) {
        tempUrl = URL.createObjectURL(new Blob([imgItem.arrayBuffer]));
        setFolderCoverUrl(tempUrl);
      }
    };

    loadCover();
    return () => {
      cancelled = true;
      if (tempUrl) URL.revokeObjectURL(tempUrl);
    };
  }, [coverImageCandidate]);

  useEffect(() => {
    return () => {
      if (trackObjectUrlRef.current) URL.revokeObjectURL(trackObjectUrlRef.current);
      metadataCacheRef.current.forEach((m) => {
        if (m.coverUrl) URL.revokeObjectURL(m.coverUrl);
      });
      metadataCacheRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.playbackRate = playbackRate;
  }, [playbackRate, audioSrc]);

  // Sleep Timer Countdown
  useEffect(() => {
    if (sleepMinutes <= 0) {
      setSleepRemainingSec(0);
      return;
    }
    setSleepRemainingSec(sleepMinutes * 60);
    const id = setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          audioRef.current?.pause();
          setSleepMinutes(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [sleepMinutes]);

  const currentTrackIndex = useMemo(
    () =>
      subfolderTracks.findIndex(
        (t) => t.id === currentTrack.id || (t.fullPath && t.fullPath === currentTrack.fullPath)
      ),
    [subfolderTracks, currentTrack]
  );

  const playTrackItem = useCallback((track: FileItem) => {
    setShouldAutoplay(true);
    setCurrentTime(0);
    setDuration(0);
    setLoopA(null);
    setLoopB(null);
    setCurrentTrack(track);
  }, []);

  const handleNext = useCallback(
    (fromAutoEnd = false) => {
      if (subfolderTracks.length === 0) return;

      if (fromAutoEnd && repeatMode === 'one') {
        if (audioRef.current) {
          audioRef.current.currentTime = 0;
          audioRef.current.play().catch(() => {});
        }
        return;
      }

      if (isShuffle && subfolderTracks.length > 1) {
        let randIdx = Math.floor(Math.random() * subfolderTracks.length);
        if (randIdx === currentTrackIndex) {
          randIdx = (randIdx + 1) % subfolderTracks.length;
        }
        playTrackItem(subfolderTracks[randIdx]);
        return;
      }

      const nextIdx = currentTrackIndex + 1;
      if (nextIdx < subfolderTracks.length) {
        playTrackItem(subfolderTracks[nextIdx]);
      } else if (repeatMode === 'all' || !fromAutoEnd) {
        playTrackItem(subfolderTracks[0]);
      } else {
        setIsPlaying(false);
      }
    },
    [subfolderTracks, currentTrackIndex, isShuffle, repeatMode, playTrackItem]
  );

  const handlePrev = useCallback(() => {
    const el = audioRef.current;
    if (el && el.currentTime > 3) {
      el.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (subfolderTracks.length === 0) return;
    const prevIdx = currentTrackIndex > 0 ? currentTrackIndex - 1 : subfolderTracks.length - 1;
    playTrackItem(subfolderTracks[prevIdx]);
  }, [subfolderTracks, currentTrackIndex, playTrackItem]);

  const togglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el || !audioSrc) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [audioSrc]);

  const skipBy = useCallback(
    (deltaSec: number) => {
      const el = audioRef.current;
      if (!el) return;
      const target = Math.min(Math.max(0, el.currentTime + deltaSec), duration || el.duration || 0);
      el.currentTime = target;
      setCurrentTime(target);
    },
    [duration]
  );

  const handleAbLoopClick = () => {
    if (loopA === null) {
      setLoopA(currentTime);
    } else if (loopB === null) {
      if (currentTime > loopA + 0.3) {
        setLoopB(currentTime);
      } else {
        setLoopA(null);
      }
    } else {
      setLoopA(null);
      setLoopB(null);
    }
  };

  const cycleSleepTimer = () => {
    const idx = SLEEP_OPTIONS.indexOf(sleepMinutes);
    setSleepMinutes(SLEEP_OPTIONS[(idx + 1) % SLEEP_OPTIONS.length]);
  };

  const cycleRepeatMode = () => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    setPlaybackRate(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
  };

  const displayTitle =
    metadata.title || currentTrack.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
  const folderName = (currentTrack.fullPath || currentTrack.path || '').replace(/\\/g, '/').split('/').slice(-2, -1)[0];
  const displayArtist = metadata.artist || folderName || 'Audio Track';
  const displayAlbum = metadata.album;
  const activeCoverUrl = metadata.coverUrl || folderCoverUrl;
  const extLabel = (currentTrack.extension || currentTrack.name.split('.').pop() || 'AUDIO').toUpperCase();
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const loopAPct = duration > 0 && loopA !== null ? Math.min(100, (loopA / duration) * 100) : null;
  const loopBPct = duration > 0 && loopB !== null ? Math.min(100, (loopB / duration) * 100) : null;

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      const artworkUrl = activeCoverUrl || `${window.location.origin}/nodirlogo.png`;
      ms.metadata = new MediaMetadata({
        title: displayTitle,
        artist: displayArtist,
        album: displayAlbum || 'DocLinker',
        artwork: [{ src: artworkUrl, sizes: '512x512', type: 'image/png' }]
      });
    } catch {}
    try {
      ms.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {}
  }, [displayTitle, displayArtist, displayAlbum, activeCoverUrl, isPlaying]);

  const hasPlayedSmtcRef = useRef(false);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    if (isPlaying) {
      hasPlayedSmtcRef.current = true;
    }
    if (!hasPlayedSmtcRef.current) return;
    invoke('update_smtc_metadata', {
      title: displayTitle,
      artist: displayArtist,
      album: displayAlbum || 'DocLinker',
      isPlaying,
      mediaType: 'music',
    }).catch(() => {});
  }, [displayTitle, displayArtist, displayAlbum, isPlaying]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    return () => {
      invoke('clear_smtc_metadata').catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    listen<string>('smtc-action', (event) => {
      const act = event.payload;
      if (act === 'play') audioRef.current?.play().catch(() => {});
      else if (act === 'pause') audioRef.current?.pause();
      else if (act === 'next') handleNext(false);
      else if (act === 'prev') handlePrev();
    }).then((fn) => {
      unlisten = fn;
    }).catch(() => {});
    return () => {
      unlisten?.();
    };
  }, [handlePrev, handleNext]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {}
    };
    safeSet('play', () => audioRef.current?.play().catch(() => {}));
    safeSet('pause', () => audioRef.current?.pause());
    safeSet('previoustrack', () => handlePrev());
    safeSet('nexttrack', () => handleNext(false));
    safeSet('seekto', (details) => {
      if (audioRef.current && typeof details.seekTime === 'number') {
        audioRef.current.currentTime = details.seekTime;
        setCurrentTime(details.seekTime);
      }
    });
    return () => {
      safeSet('play', null);
      safeSet('pause', null);
      safeSet('previoustrack', null);
      safeSet('nexttrack', null);
      safeSet('seekto', null);
    };
  }, [handlePrev, handleNext]);

  return (
    <div
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
        if (e.code === 'Space') {
          e.preventDefault();
          togglePlay();
        } else if (e.code === 'ArrowLeft') {
          e.preventDefault();
          skipBy(-5);
        } else if (e.code === 'ArrowRight') {
          e.preventDefault();
          skipBy(5);
        } else if (e.key === 'm' || e.key === 'M') {
          setIsMuted((m) => !m);
        }
      }}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        background: 'var(--bg-main)',
        color: 'var(--text-main)',
        overflow: 'hidden',
        position: 'relative',
        outline: 'none'
      }}
    >
      <style>{`
        @keyframes audioCdSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes audioHaloPulse {
          0%, 100% { transform: scale(1); opacity: 0.7; }
          50% { transform: scale(1.025); opacity: 1; }
        }
        .audio-range {
          -webkit-appearance: none;
          appearance: none;
          height: 4px;
          border-radius: 999px;
          outline: none;
          cursor: pointer;
        }
        .audio-range::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: var(--text-main);
          box-shadow: 0 1px 6px rgba(0, 0, 0, 0.45);
          cursor: pointer;
          transition: transform 0.12s ease;
        }
        .audio-range:hover::-webkit-slider-thumb {
          transform: scale(1.22);
        }
        .audio-pill-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          background: var(--bg-surface);
          border: 1px solid var(--border-color);
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 0.69rem;
          font-family: var(--font-mono);
          color: var(--text-muted);
          cursor: pointer;
          transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
        }
        .audio-pill-btn:hover {
          border-color: var(--border-highlight);
          color: var(--text-main);
        }
        .audio-pill-btn.active {
          border-color: var(--primary);
          color: var(--primary);
          background: rgba(99, 102, 241, 0.1);
        }
      `}</style>

      <audio
        ref={audioRef}
        src={audioSrc}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          if (loopA !== null && loopB !== null && t >= loopB) {
            e.currentTarget.currentTime = loopA;
            setCurrentTime(loopA);
            return;
          }
          setCurrentTime(t);
        }}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration || 0);
          if (shouldAutoplay) {
            setShouldAutoplay(false);
            e.currentTarget.play().catch(() => {});
          }
        }}
        onEnded={() => handleNext(true)}
      />

      {/* Main Studio Stage */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 32px',
          minWidth: 0,
          position: 'relative',
          overflowY: 'auto'
        }}
      >
        {/* Ambient Blurred Backdrop from Album Art */}
        {activeCoverUrl && (
          <div
            style={{
              position: 'absolute',
              width: 440,
              height: 440,
              borderRadius: '50%',
              backgroundImage: `url(${activeCoverUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              filter: 'blur(90px)',
              opacity: isPlaying ? 0.24 : 0.12,
              transition: 'opacity 0.5s ease',
              pointerEvents: 'none'
            }}
          />
        )}

        {/* Top Bar */}
        <div
          style={{
            position: 'absolute',
            top: 14,
            left: 18,
            right: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            pointerEvents: 'none',
            zIndex: 5
          }}
        >
          <span
            style={{
              fontSize: '0.68rem',
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-dim)',
              letterSpacing: '0.06em',
              padding: '4px 10px',
              borderRadius: 999,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              pointerEvents: 'auto'
            }}
          >
            {extLabel} · Track {currentTrackIndex >= 0 ? currentTrackIndex + 1 : 1}/{subfolderTracks.length}
          </span>
        </div>

        {/* Centered Player Stack */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            width: '100%',
            maxWidth: 480,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 22
          }}
        >
          {/* Larger Animated CD Disc + Tonearm */}
          <CdDisc
            isPlaying={isPlaying}
            activeCoverUrl={activeCoverUrl}
            displayTitle={displayTitle}
            playbackRate={playbackRate}
            onTogglePlay={togglePlay}
          />

          {/* Track Title & Metadata */}
          <div style={{ textAlign: 'center', width: '100%', padding: '0 8px' }}>
            <div
              style={{
                fontSize: '1.22rem',
                fontWeight: 700,
                letterSpacing: '-0.02em',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {displayTitle}
            </div>
            <div
              style={{
                fontSize: '0.82rem',
                color: 'var(--text-muted)',
                marginTop: 4,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {displayArtist}
              {displayAlbum ? ` · ${displayAlbum}` : ''}
            </div>
          </div>

          {/* Seek Bar + A-B Loop Indicators */}
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ position: 'relative', width: '100%', display: 'flex', alignItems: 'center' }}>
              {loopAPct !== null && (
                <div
                  title={`Loop A: ${formatTime(loopA!)}`}
                  style={{
                    position: 'absolute',
                    left: `${loopAPct}%`,
                    width: loopBPct !== null ? `${Math.max(0, loopBPct - loopAPct)}%` : 2,
                    height: 4,
                    background: 'rgba(16, 185, 129, 0.55)',
                    borderRadius: 999,
                    pointerEvents: 'none',
                    zIndex: 1
                  }}
                />
              )}
              <input
                type="range"
                className="audio-range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={currentTime}
                onChange={(e) => {
                  const next = parseFloat(e.target.value);
                  setCurrentTime(next);
                  if (audioRef.current) audioRef.current.currentTime = next;
                }}
                style={{
                  width: '100%',
                  background: `linear-gradient(to right, var(--primary) ${progressPct}%, var(--border-color) ${progressPct}%)`
                }}
              />
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.7rem',
                fontFamily: 'var(--font-mono)',
                color: 'var(--text-dim)'
              }}
            >
              <span>{formatTime(currentTime)}</span>
              <span>
                -{formatTime(Math.max(0, duration - currentTime))} / {formatTime(duration)}
              </span>
            </div>
          </div>

          {/* Primary Transport Controls (-10s, Prev, Play/Pause, Next, +10s) */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setIsShuffle((p) => !p)}
              title={isShuffle ? 'Shuffle: On' : 'Shuffle: Off'}
              style={{ color: isShuffle ? 'var(--primary)' : 'var(--text-dim)', width: 32, height: 32 }}
            >
              <Shuffle size={15} />
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={() => skipBy(-10)}
              title="Back 10s"
              style={{ width: 32, height: 32, color: 'var(--text-muted)' }}
            >
              <RotateCcw size={16} />
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={handlePrev}
              title="Previous Track"
              style={{ width: 36, height: 36, color: 'var(--text-main)' }}
            >
              <SkipBack size={20} />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                border: 'none',
                background: 'var(--text-main)',
                color: 'var(--bg-main)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.32)',
                transition: 'transform 0.15s ease'
              }}
            >
              {isPlaying ? <Pause size={22} /> : <Play size={22} style={{ marginLeft: 2 }} />}
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={() => handleNext(false)}
              title="Next Track"
              style={{ width: 36, height: 36, color: 'var(--text-main)' }}
            >
              <SkipForward size={20} />
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={() => skipBy(10)}
              title="Forward 10s"
              style={{ width: 32, height: 32, color: 'var(--text-muted)' }}
            >
              <RotateCw size={16} />
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={cycleRepeatMode}
              title={`Repeat: ${repeatMode}`}
              style={{ color: repeatMode !== 'off' ? 'var(--primary)' : 'var(--text-dim)', width: 32, height: 32 }}
            >
              {repeatMode === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
            </button>
          </div>

          {/* Studio Control Bar: Volume, Speed, A-B Loop, Sleep Timer */}
          <div
            style={{
              width: '100%',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              padding: '10px 14px',
              borderRadius: 12,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setIsMuted((m) => !m)}
                title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                style={{ width: 24, height: 24, color: 'var(--text-muted)' }}
              >
                {isMuted || volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
              <input
                type="range"
                className="audio-range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  setVolume(v);
                  if (v > 0 && isMuted) setIsMuted(false);
                }}
                style={{
                  width: 88,
                  background: `linear-gradient(to right, var(--text-muted) ${(isMuted ? 0 : volume) * 100}%, var(--border-color) ${(isMuted ? 0 : volume) * 100}%)`
                }}
              />
              <span style={{ fontSize: '0.67rem', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', minWidth: 28 }}>
                {Math.round((isMuted ? 0 : volume) * 100)}%
              </span>
            </div>

            <button
              type="button"
              onClick={cycleSpeed}
              title="Cycle Playback Speed"
              className={`audio-pill-btn ${playbackRate !== 1 ? 'active' : ''}`}
            >
              {playbackRate}x
            </button>

            <button
              type="button"
              onClick={handleAbLoopClick}
              title={
                loopA === null
                  ? 'Set Loop Start (A)'
                  : loopB === null
                    ? 'Set Loop End (B)'
                    : 'Clear A-B Loop'
              }
              className={`audio-pill-btn ${loopA !== null ? 'active' : ''}`}
            >
              {loopA === null ? 'A–B' : loopB === null ? `A ${formatTime(loopA)}` : 'A⇄B'}
            </button>

            <button
              type="button"
              onClick={cycleSleepTimer}
              title="Sleep Timer"
              className={`audio-pill-btn ${sleepMinutes > 0 ? 'active' : ''}`}
            >
              <Timer size={11} />
              {sleepRemainingSec > 0 ? formatTime(sleepRemainingSec) : 'Sleep'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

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
  ListMusic,
  PanelRightClose,
  PanelRightOpen
} from 'lucide-react';
import type { FileItem } from '../types';
import { ensureFileContentLoaded, getFileType } from '../utils/fileSystem';
import { extractAudioMetadata, type AudioMetadata } from '../utils/audioMetadata';

interface AudioViewerProps {
  file: FileItem;
  allFiles?: FileItem[];
  isStandaloneLaunch?: boolean;
}

type RepeatMode = 'off' | 'all' | 'one';

const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'wma', 'weba']);
const SPEED_OPTIONS = [1, 1.25, 1.5, 2, 0.75];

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
  onTogglePlay: () => void;
}

const CdDisc = React.memo<CdDiscProps>(({ isPlaying, activeCoverUrl, displayTitle, onTogglePlay }) => (
  <div
    onClick={onTogglePlay}
    title={isPlaying ? 'Pause' : 'Play'}
    style={{
      position: 'relative',
      width: 244,
      height: 244,
      borderRadius: '50%',
      cursor: 'pointer',
      boxShadow: isPlaying
        ? '0 24px 56px rgba(0, 0, 0, 0.45)'
        : '0 14px 36px rgba(0, 0, 0, 0.32)',
      transition: 'box-shadow 0.4s ease, transform 0.25s ease',
      transform: isPlaying ? 'scale(1)' : 'scale(0.97)'
    }}
  >
    <div
      style={{
        width: '100%',
        height: '100%',
        borderRadius: '50%',
        position: 'relative',
        overflow: 'hidden',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        background: activeCoverUrl
          ? 'var(--bg-surface)'
          : 'conic-gradient(from 120deg, #1e1b4b, #312e81, #0f172a, #4f46e5, #1e1b4b)',
        animation: 'audioCdSpin 12s linear infinite',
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
            color: 'rgba(255, 255, 255, 0.2)'
          }}
        >
          <Disc3 size={112} strokeWidth={1} />
        </div>
      )}

      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background:
            'conic-gradient(from 0deg, rgba(255,255,255,0.12), transparent 22%, transparent 50%, rgba(255,255,255,0.08) 72%, transparent)',
          pointerEvents: 'none'
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background:
            'repeating-radial-gradient(circle at center, transparent 0px, transparent 7px, rgba(255,255,255,0.03) 8px, transparent 9px)',
          pointerEvents: 'none'
        }}
      />
    </div>

    <div
      style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: 52,
        height: 52,
        borderRadius: '50%',
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(8px)',
        border: '1.5px solid rgba(255, 255, 255, 0.25)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none'
      }}
    >
      <div
        style={{
          width: 16,
          height: 16,
          borderRadius: '50%',
          background: 'var(--bg-main)',
          border: '1.5px solid rgba(255, 255, 255, 0.3)'
        }}
      />
    </div>
  </div>
));

interface TrackListDrawerProps {
  tracks: FileItem[];
  currentTrackId: string;
  currentTrackFullPath?: string;
  onSelectTrack: (track: FileItem) => void;
}

const TrackListDrawer = React.memo<TrackListDrawerProps>(
  ({ tracks, currentTrackId, currentTrackFullPath, onSelectTrack }) => (
    <aside
      style={{
        width: 260,
        flexShrink: 0,
        background: 'var(--bg-surface)',
        borderLeft: '1px solid var(--border-color)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          <ListMusic size={13} style={{ color: 'var(--primary)' }} />
          Up Next ({tracks.length})
        </span>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '0 8px 10px', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {tracks.map((track, idx) => {
          const isActive =
            track.id === currentTrackId ||
            Boolean(track.fullPath && currentTrackFullPath && track.fullPath === currentTrackFullPath);
          const cleanName = track.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
          const trackExt = (track.extension || track.name.split('.').pop() || '').toUpperCase();
          return (
            <div
              key={track.id}
              onClick={() => onSelectTrack(track)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                padding: '7px 9px',
                borderRadius: 8,
                background: isActive ? 'rgba(99, 102, 241, 0.12)' : 'transparent',
                cursor: 'pointer',
                transition: 'background-color 0.15s ease'
              }}
            >
              <span
                style={{
                  width: 16,
                  textAlign: 'center',
                  fontSize: '0.68rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  color: isActive ? 'var(--primary)' : 'var(--text-dim)',
                  flexShrink: 0
                }}
              >
                {isActive ? '▶' : idx + 1}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '0.77rem',
                    fontWeight: isActive ? 700 : 500,
                    color: isActive ? 'var(--text-main)' : 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {cleanName}
                </div>
              </div>
              <span style={{ fontSize: '0.62rem', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', flexShrink: 0 }}>
                {trackExt}
              </span>
            </div>
          );
        })}
      </div>
    </aside>
  )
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
  const [showPlaylist, setShowPlaylist] = useState<boolean>(true);
  const [shouldAutoplay, setShouldAutoplay] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackObjectUrlRef = useRef<string | null>(null);
  const metadataCacheRef = useRef<Map<string, AudioMetadata>>(new Map());

  useEffect(() => {
    setCurrentTrack(file);
    setCurrentTime(0);
    setDuration(0);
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
    const el = audioRef.current;
    if (!el) return;
    el.volume = isMuted ? 0 : volume;
    el.playbackRate = playbackRate;
  }, [volume, isMuted, playbackRate, audioSrc]);

  const currentTrackIndex = useMemo(() => {
    return subfolderTracks.findIndex(
      (t) => t.id === currentTrack.id || (t.fullPath && t.fullPath === currentTrack.fullPath)
    );
  }, [subfolderTracks, currentTrack]);

  const playTrackItem = useCallback((track: FileItem) => {
    setShouldAutoplay(true);
    setCurrentTime(0);
    setCurrentTrack(track);
  }, []);

  const handleNext = useCallback(
    (fromAutoEnd = false) => {
      if (subfolderTracks.length === 0) return;

      if (fromAutoEnd && repeatMode === 'one') {
        const el = audioRef.current;
        if (el) {
          el.currentTime = 0;
          el.play().catch(() => {});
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

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        background: 'var(--bg-main)',
        color: 'var(--text-main)',
        overflow: 'hidden',
        position: 'relative'
      }}
    >
      <style>{`
        @keyframes audioCdSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .audio-range {
          -webkit-appearance: none;
          appearance: none;
          height: 3px;
          border-radius: 999px;
          outline: none;
          cursor: pointer;
        }
        .audio-range::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 11px;
          height: 11px;
          border-radius: 50%;
          background: var(--text-main);
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
          cursor: pointer;
          transition: transform 0.12s ease;
        }
        .audio-range:hover::-webkit-slider-thumb {
          transform: scale(1.2);
        }
      `}</style>

      <audio
        ref={audioRef}
        src={audioSrc}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration || 0);
          if (shouldAutoplay) {
            setShouldAutoplay(false);
            e.currentTarget.play().catch(() => {});
          }
        }}
        onEnded={() => handleNext(true)}
      />

      {/* Main Minimalist Stage */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '28px 32px',
          minWidth: 0,
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        {/* Ambient Blurred Backdrop from Album Art */}
        {activeCoverUrl && (
          <div
            style={{
              position: 'absolute',
              width: 340,
              height: 340,
              borderRadius: '50%',
              backgroundImage: `url(${activeCoverUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              filter: 'blur(70px)',
              opacity: isPlaying ? 0.24 : 0.14,
              transition: 'opacity 0.5s ease',
              pointerEvents: 'none'
            }}
          />
        )}

        {/* Minimal Top Floating Actions */}
        <div
          style={{
            position: 'absolute',
            top: 14,
            left: 18,
            right: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            pointerEvents: 'none'
          }}
        >
          <span
            style={{
              fontSize: '0.67rem',
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-dim)',
              letterSpacing: '0.06em',
              padding: '3px 8px',
              borderRadius: 999,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              pointerEvents: 'auto'
            }}
          >
            {extLabel} · {currentTrackIndex >= 0 ? currentTrackIndex + 1 : 1}/{subfolderTracks.length}
          </span>

          <button
            type="button"
            className="jnb-btn icon-only"
            onClick={() => setShowPlaylist((p) => !p)}
            title={showPlaylist ? 'Hide Folder Tracks' : 'Show Folder Tracks'}
            style={{ pointerEvents: 'auto' }}
          >
            {showPlaylist ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
          </button>
        </div>

        {/* Centered Player Stack */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            width: '100%',
            maxWidth: 400,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 24
          }}
        >
          {/* Spinning CD Disc (memoized, GPU-composited) */}
          <CdDisc
            isPlaying={isPlaying}
            activeCoverUrl={activeCoverUrl}
            displayTitle={displayTitle}
            onTogglePlay={togglePlay}
          />

          {/* Track Title & Subtitle */}
          <div style={{ textAlign: 'center', width: '100%' }}>
            <div
              style={{
                fontSize: '1.12rem',
                fontWeight: 700,
                letterSpacing: '-0.015em',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {displayTitle}
            </div>
            <div
              style={{
                fontSize: '0.79rem',
                color: 'var(--text-muted)',
                marginTop: 4,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {displayArtist}{displayAlbum ? ` · ${displayAlbum}` : ''}
            </div>
          </div>

          {/* Seek Bar */}
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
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
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Clean Transport Controls */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setIsShuffle((p) => !p)}
              title={isShuffle ? 'Shuffle: On' : 'Shuffle: Off'}
              style={{ color: isShuffle ? 'var(--primary)' : 'var(--text-dim)', width: 30, height: 30 }}
            >
              <Shuffle size={15} />
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={handlePrev}
              title="Previous Track"
              style={{ width: 34, height: 34, color: 'var(--text-main)' }}
            >
              <SkipBack size={19} />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              title={isPlaying ? 'Pause' : 'Play'}
              style={{
                width: 50,
                height: 50,
                borderRadius: '50%',
                border: 'none',
                background: 'var(--text-main)',
                color: 'var(--bg-main)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
                transition: 'transform 0.15s ease'
              }}
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} style={{ marginLeft: 2 }} />}
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={() => handleNext(false)}
              title="Next Track"
              style={{ width: 34, height: 34, color: 'var(--text-main)' }}
            >
              <SkipForward size={19} />
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={cycleRepeatMode}
              title={`Repeat: ${repeatMode}`}
              style={{ color: repeatMode !== 'off' ? 'var(--primary)' : 'var(--text-dim)', width: 30, height: 30 }}
            >
              {repeatMode === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
            </button>
          </div>

          {/* Quiet Volume & Speed Footer */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, marginTop: -4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setIsMuted((m) => !m)}
                title={isMuted ? 'Unmute' : 'Mute'}
                style={{ width: 22, height: 22, color: 'var(--text-dim)' }}
              >
                {isMuted || volume === 0 ? <VolumeX size={13} /> : <Volume2 size={13} />}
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
                  width: 82,
                  background: `linear-gradient(to right, var(--text-muted) ${(isMuted ? 0 : volume) * 100}%, var(--border-color) ${(isMuted ? 0 : volume) * 100}%)`
                }}
              />
            </div>

            <button
              type="button"
              onClick={cycleSpeed}
              title="Playback Speed"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 999,
                padding: '2px 9px',
                fontSize: '0.68rem',
                fontFamily: 'var(--font-mono)',
                color: playbackRate !== 1 ? 'var(--primary)' : 'var(--text-muted)',
                cursor: 'pointer'
              }}
            >
              {playbackRate}x
            </button>
          </div>
        </div>
      </div>

      {/* Minimalist Subfolder Tracks Drawer (memoized) */}
      {showPlaylist && (
        <TrackListDrawer
          tracks={subfolderTracks}
          currentTrackId={currentTrack.id}
          currentTrackFullPath={currentTrack.fullPath}
          onSelectTrack={playTrackItem}
        />
      )}
    </div>
  );
};

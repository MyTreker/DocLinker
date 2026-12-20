import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { 
  Video, 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Volume1,
  Maximize, 
  Minimize,
  RotateCcw, 
  RotateCw, 
  Gauge, 
  HardDrive,
  Camera,
  Repeat,
  PictureInPicture,
  StepForward,
  Check,
  Sliders,
  SkipBack,
  SkipForward
} from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { FileItem } from '../types';
import { getFileState, saveFileState, type FileState } from '../utils/stateMemory';
import { isTauriRuntime, probeVideoCraft, type VideoInfoDto } from '../utils/craftViewers';
import { collectFolderMediaFiles, ensureFileContentLoaded } from '../utils/fileSystem';

interface VideoViewerProps {
  file: FileItem;
  allFiles?: FileItem[];
  isStandaloneLaunch?: boolean;
  onExportNotesToMarkdown?: (markdownContent: string) => void;
}

export const VideoViewer: React.FC<VideoViewerProps> = ({ file, allFiles = [], isStandaloneLaunch = false }) => {
  const [currentVideo, setCurrentVideo] = useState<FileItem>(file);
  const [loadedVideoUrl, setLoadedVideoUrl] = useState<string>('');
  useEffect(() => {
    setCurrentVideo(file);
  }, [file.id, file.fullPath]);

  const playlistVideos = useMemo(
    () => collectFolderMediaFiles(allFiles, currentVideo, 'video', isStandaloneLaunch),
    [allFiles, currentVideo, isStandaloneLaunch]
  );

  const currentVideoIdx = useMemo(() => {
    const idx = playlistVideos.findIndex(
      (item) =>
        (currentVideo.fullPath && item.fullPath === currentVideo.fullPath) ||
        item.id === currentVideo.id
    );
    return idx >= 0 ? idx : 0;
  }, [playlistVideos, currentVideo]);

  const goPrevVideo = useCallback(() => {
    if (playlistVideos.length <= 1) return;
    const nextIdx = (currentVideoIdx - 1 + playlistVideos.length) % playlistVideos.length;
    setCurrentVideo(playlistVideos[nextIdx]);
    setCurrentTime(0);
  }, [playlistVideos, currentVideoIdx]);

  const goNextVideo = useCallback(() => {
    if (playlistVideos.length <= 1) return;
    const nextIdx = (currentVideoIdx + 1) % playlistVideos.length;
    setCurrentVideo(playlistVideos[nextIdx]);
    setCurrentTime(0);
  }, [playlistVideos, currentVideoIdx]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(1);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(false);
  const [fitMode, setFitMode] = useState<'contain' | 'cover' | 'fill'>('contain');
  const [isPiP, setIsPiP] = useState<boolean>(false);
  const [craftVideoInfo, setCraftVideoInfo] = useState<VideoInfoDto | null>(null);
  const [isScrubbingHover, setIsScrubbingHover] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    setCraftVideoInfo(null);
    if (isTauriRuntime() && currentVideo.fullPath) {
      probeVideoCraft(currentVideo.fullPath)
        .then((info) => {
          if (!cancelled) setCraftVideoInfo(info);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [currentVideo.id, currentVideo.fullPath]);
  
  // UI Control Overlay auto-hide state
  const [showControls, setShowControls] = useState<boolean>(true);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Snapshot Toast State
  const [snapshotSuccess, setSnapshotSuccess] = useState<boolean>(false);

  // Hover Seek Time Tooltip State
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPos, setHoverPos] = useState<number>(0);

  const isDuplicateTab = Boolean(file.isDuplicate || (file.tabId && file.tabId.includes('_dup_')));
  const fileKey = currentVideo.fullPath || currentVideo.id;
  const currentTimeRef = useRef<number>(0);

  // Load Video Source URL (including lazily for neighbor subfolder videos)
  useEffect(() => {
    let cancelled = false;
    let createdBlobUrl: string | null = null;

    const resolveUrl = async () => {
      let target = currentVideo;
      if (!target.url && !target.arrayBuffer) {
        const loaded = await ensureFileContentLoaded({ ...target });
        if (loaded && !cancelled) {
          target = { ...target, ...loaded };
        }
      }
      if (cancelled) return;

      if (target.url) {
        setLoadedVideoUrl(target.url);
      } else if (target.arrayBuffer) {
        const mime = `video/${target.extension || 'mp4'}`;
        const blob = new Blob([target.arrayBuffer], { type: mime });
        createdBlobUrl = URL.createObjectURL(blob);
        setLoadedVideoUrl(createdBlobUrl);
      } else {
        setLoadedVideoUrl('');
      }
    };

    resolveUrl();

    return () => {
      cancelled = true;
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [currentVideo]);

  const videoUrl = loadedVideoUrl;

  const formattedSize = useMemo(() => {
    if (!currentVideo.size) return 'Unknown size';
    if (currentVideo.size < 1024 * 1024) return `${(currentVideo.size / 1024).toFixed(1)} KB`;
    return `${(currentVideo.size / (1024 * 1024)).toFixed(2)} MB`;
  }, [currentVideo.size]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const cleanTitle = currentVideo.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    try {
      ms.metadata = new MediaMetadata({
        title: cleanTitle,
        artist: 'DocLinker',
        album: 'DocLinker Video',
        artwork: [{ src: `${window.location.origin}/nodirlogo.png`, sizes: '512x512', type: 'image/png' }],
      });
    } catch {}
    try {
      ms.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {}
  }, [currentVideo.name, isPlaying]);

  const hasPlayedSmtcRef = useRef(false);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    if (isPlaying) {
      hasPlayedSmtcRef.current = true;
    }
    if (!hasPlayedSmtcRef.current) return;
    const cleanTitle = currentVideo.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    invoke('update_smtc_metadata', {
      title: cleanTitle,
      artist: 'DocLinker',
      album: 'DocLinker Video',
      isPlaying,
      mediaType: 'video',
    }).catch(() => {});
  }, [currentVideo.name, isPlaying]);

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
      if (act === 'play') {
        videoRef.current?.play().catch(() => {});
        setIsPlaying(true);
      } else if (act === 'pause') {
        videoRef.current?.pause();
        setIsPlaying(false);
      } else if (act === 'next' && playlistVideos.length > 1) {
        goNextVideo();
      } else if (act === 'prev' && playlistVideos.length > 1) {
        goPrevVideo();
      }
    }).then((fn) => {
      unlisten = fn;
    }).catch(() => {});
    return () => {
      unlisten?.();
    };
  }, [playlistVideos.length, goPrevVideo, goNextVideo]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {}
    };
    safeSet('play', () => videoRef.current?.play().catch(() => {}));
    safeSet('pause', () => videoRef.current?.pause());
    safeSet('previoustrack', playlistVideos.length > 1 ? () => goPrevVideo() : null);
    safeSet('nexttrack', playlistVideos.length > 1 ? () => goNextVideo() : null);
    safeSet('seekto', (details) => {
      if (videoRef.current && typeof details.seekTime === 'number') {
        videoRef.current.currentTime = details.seekTime;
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
  }, [playlistVideos.length, goPrevVideo, goNextVideo]);

  // Save video timestamp on unmount / tab switch
  useEffect(() => {
    return () => {
      if (!isDuplicateTab && currentTimeRef.current > 0) {
        saveFileState(fileKey, { currentTime: currentTimeRef.current });
      }
    };
  }, [fileKey, isDuplicateTab]);

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const time = videoRef.current.currentTime;
    setCurrentTime(time);
    setDuration(videoRef.current.duration || 0);
    if (!isDuplicateTab) {
      currentTimeRef.current = time;
    }
  };

  const handleLoadedMetadata = () => {
    if (!videoRef.current) return;
    setDuration(videoRef.current.duration);
    const saved: FileState = isDuplicateTab ? {} : getFileState(fileKey);
    if (saved.currentTime && saved.currentTime < videoRef.current.duration) {
      videoRef.current.currentTime = saved.currentTime;
      setCurrentTime(saved.currentTime);
    }
  };

  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }
  }, [isPlaying]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  const skipSeconds = useCallback((seconds: number) => {
    if (videoRef.current) {
      const newTime = Math.max(0, Math.min(videoRef.current.duration || 0, videoRef.current.currentTime + seconds));
      videoRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    }
  }, []);

  const stepFrameForward = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.pause();
      setIsPlaying(false);
      // Advance 1 frame (~0.04s for 24fps)
      videoRef.current.currentTime = Math.min(videoRef.current.duration, videoRef.current.currentTime + (1 / 25));
    }
  }, []);

  const changePlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (videoRef.current) {
      videoRef.current.volume = val;
      if (val === 0) {
        setIsMuted(true);
        videoRef.current.muted = true;
      } else if (isMuted) {
        setIsMuted(false);
        videoRef.current.muted = false;
      }
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    const nextMuted = !isMuted;
    videoRef.current.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const togglePiP = async () => {
    if (!videoRef.current) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        setIsPiP(false);
      } else {
        await videoRef.current.requestPictureInPicture();
        setIsPiP(true);
      }
    } catch (e) {}
  };

  // Video Frame Screenshot Snapshot
  const captureSnapshot = () => {
    if (!videoRef.current) return;
    try {
      const v = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = v.videoWidth || 1280;
      canvas.height = v.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) {
            try {
              navigator.clipboard.write([
                new ClipboardItem({ 'image/png': blob })
              ]);
            } catch (e) {}
            
            // Also trigger direct file download
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `snapshot_${file.name}_${Math.floor(currentTime)}s.png`;
            a.click();

            setSnapshotSuccess(true);
            setTimeout(() => setSnapshotSuccess(false), 2200);
          }
        }, 'image/png');
      }
    } catch (e) {}
  };

  // Auto-hide controls logic
  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 2500);
    }
  };

  // Keyboard Shortcuts Handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      switch (e.code) {
        case 'Space':
        case 'KeyK':
          e.preventDefault();
          togglePlay();
          break;
        case 'KeyF':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'KeyP':
          e.preventDefault();
          togglePiP();
          break;
        case 'KeyM':
          e.preventDefault();
          toggleMute();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          skipSeconds(-5);
          break;
        case 'ArrowRight':
          e.preventDefault();
          skipSeconds(5);
          break;
        case 'KeyJ':
          e.preventDefault();
          skipSeconds(-10);
          break;
        case 'KeyL':
          e.preventDefault();
          skipSeconds(10);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setVolume((prev) => {
            const nv = Math.min(1, prev + 0.1);
            if (videoRef.current) videoRef.current.volume = nv;
            return nv;
          });
          break;
        case 'ArrowDown':
          e.preventDefault();
          setVolume((prev) => {
            const nv = Math.max(0, prev - 0.1);
            if (videoRef.current) videoRef.current.volume = nv;
            return nv;
          });
          break;
        default:
          if (e.code.startsWith('Digit') && duration > 0) {
            const num = parseInt(e.code.replace('Digit', ''), 10);
            if (!isNaN(num)) {
              const targetTime = (num / 10) * duration;
              if (videoRef.current) {
                videoRef.current.currentTime = targetTime;
                setCurrentTime(targetTime);
              }
            }
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, skipSeconds, duration]);

  const formatTime = (sec: number) => {
    if (isNaN(sec)) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const h = Math.floor(m / 60);
    const remM = m % 60;
    if (h > 0) {
      return `${h}:${remM < 10 ? '0' + remM : remM}:${s < 10 ? '0' + s : s}`;
    }
    return `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
  };

  const handleProgressBarHover = (e: React.MouseEvent<HTMLInputElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = (e.clientX - rect.left) / rect.width;
    const calcHoverTime = Math.max(0, Math.min(duration, pos * duration));
    setHoverTime(calcHoverTime);
    setHoverPos(e.clientX - rect.left);
  };

  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const volumePercent = (isMuted ? 0 : volume) * 100;
  const controlsVisible = showControls || !isPlaying;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        if (isPlaying) setShowControls(false);
      }}
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: '#09090b',
        color: '#fafafa',
        position: 'relative',
        userSelect: 'none',
        overflow: 'hidden',
        cursor: isFullscreen && !controlsVisible ? 'none' : 'default',
      }}
    >
      {/* Floating Top Bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: isFullscreen ? '14px 22px' : '10px 16px',
          background: 'linear-gradient(to bottom, rgba(9, 9, 11, 0.88) 0%, rgba(9, 9, 11, 0.48) 65%, transparent 100%)',
          zIndex: 25,
          transition: 'opacity 0.22s ease, transform 0.22s ease',
          opacity: controlsVisible ? 1 : 0,
          transform: controlsVisible ? 'translateY(0)' : 'translateY(-6px)',
          pointerEvents: controlsVisible ? 'auto' : 'none',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Video size={14} style={{ color: '#e4e4e7' }} />
          </div>
          <span
            style={{
              fontWeight: 600,
              color: '#fafafa',
              fontSize: '0.88rem',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
            title={currentVideo.name}
          >
            {currentVideo.name}
          </span>
          <span
            style={{
              fontSize: '0.68rem',
              background: 'rgba(255, 255, 255, 0.08)',
              color: '#d4d4d8',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              padding: '2px 7px',
              borderRadius: 99,
              fontWeight: 600,
              textTransform: 'uppercase',
              flexShrink: 0,
            }}
          >
            .{currentVideo.extension || 'mp4'}
          </span>
          {!isFullscreen && craftVideoInfo && craftVideoInfo.tracks.length > 0 && (
            <span
              style={{
                fontSize: '0.68rem',
                background: 'rgba(255, 255, 255, 0.06)',
                color: '#a1a1aa',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                padding: '2px 8px',
                borderRadius: 99,
                fontWeight: 500,
                flexShrink: 0,
              }}
            >
              {craftVideoInfo.tracks
                .map((t) =>
                  t.width && t.height
                    ? `${t.codec} ${t.width}×${t.height}`
                    : t.sampleRate
                    ? `${t.codec} ${Math.round(t.sampleRate / 1000)}kHz`
                    : t.codec,
                )
                .join(' · ')}
            </span>
          )}
          {!isFullscreen && (
            <span style={{ fontSize: '0.73rem', color: '#a1a1aa', display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
              <HardDrive size={12} /> {formattedSize}
            </span>
          )}
        </div>

        {/* Header Right Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {/* Fit Mode Selector */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              background: 'rgba(24, 24, 27, 0.75)',
              backdropFilter: 'blur(12px)',
              padding: 3,
              borderRadius: 8,
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            <Sliders size={12} style={{ color: '#a1a1aa', margin: '0 4px' }} />
            {(['contain', 'cover', 'fill'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFitMode(mode)}
                style={{
                  background: fitMode === mode ? 'rgba(255, 255, 255, 0.16)' : 'transparent',
                  border: 'none',
                  color: fitMode === mode ? '#ffffff' : '#a1a1aa',
                  padding: '3px 8px',
                  borderRadius: 5,
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                  transition: 'all 0.15s ease',
                }}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Speed & Snapshot hidden in fullscreen */}
          {!isFullscreen && (
            <>
              {/* Speed Selector Pills */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 2,
                  background: 'rgba(24, 24, 27, 0.75)',
                  backdropFilter: 'blur(12px)',
                  padding: 3,
                  borderRadius: 8,
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                }}
              >
                <Gauge size={12} style={{ color: '#a1a1aa', margin: '0 4px' }} />
                {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => changePlaybackRate(rate)}
                    style={{
                      background: playbackRate === rate ? 'rgba(255, 255, 255, 0.16)' : 'transparent',
                      border: 'none',
                      color: playbackRate === rate ? '#ffffff' : '#a1a1aa',
                      padding: '3px 6px',
                      borderRadius: 5,
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {rate}x
                  </button>
                ))}
              </div>

              {/* Screenshot Camera Button */}
              <button
                type="button"
                onClick={captureSnapshot}
                title="Take High-Res Video Frame Screenshot (Saved & Copied)"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  background: snapshotSuccess ? 'rgba(34, 197, 94, 0.18)' : 'rgba(24, 24, 27, 0.75)',
                  backdropFilter: 'blur(12px)',
                  border: `1px solid ${snapshotSuccess ? 'rgba(34, 197, 94, 0.45)' : 'rgba(255, 255, 255, 0.1)'}`,
                  color: snapshotSuccess ? '#4ade80' : '#e4e4e7',
                  padding: '5px 10px',
                  borderRadius: 8,
                  fontSize: '0.73rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                {snapshotSuccess ? <Check size={13} /> : <Camera size={13} />}
                <span>{snapshotSuccess ? 'Saved' : 'Snapshot'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Video Canvas viewport */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#000000',
          position: 'relative',
          overflow: 'hidden',
          cursor: isFullscreen && !controlsVisible ? 'none' : 'pointer',
        }}
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
      >
        {videoUrl ? (
          <video
            ref={videoRef}
            src={videoUrl}
            loop={isLooping}
            style={{
              width: '100%',
              height: '100%',
              objectFit: fitMode,
              background: '#000000',
            }}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onEnded={() => setIsPlaying(false)}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#71717a', gap: 12 }}>
            <Video size={52} style={{ opacity: 0.35 }} />
            <p style={{ fontSize: '0.88rem' }}>Video format not supported or URL unavailable.</p>
          </div>
        )}

        {/* Center Play Splash Overlay */}
        {!isPlaying && videoUrl && (
          <div
            style={{
              position: 'absolute',
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'rgba(24, 24, 27, 0.72)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              pointerEvents: 'none',
              backdropFilter: 'blur(12px)',
            }}
          >
            <Play size={26} style={{ marginLeft: 3 }} />
          </div>
        )}
      </div>

      {/* Modern Bottom Control Overlay */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          background: 'linear-gradient(to top, rgba(9, 9, 11, 0.92) 0%, rgba(9, 9, 11, 0.55) 65%, transparent 100%)',
          padding: isFullscreen ? '24px 24px 16px 24px' : '20px 18px 12px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          zIndex: 30,
          transition: 'opacity 0.22s ease, transform 0.22s ease',
          opacity: controlsVisible ? 1 : 0,
          transform: controlsVisible ? 'translateY(0)' : 'translateY(6px)',
          pointerEvents: controlsVisible ? 'auto' : 'none',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Custom Progress Seek Bar */}
        <div
          style={{ position: 'relative', width: '100%', height: 16, display: 'flex', alignItems: 'center', cursor: 'pointer' }}
          onMouseEnter={() => setIsScrubbingHover(true)}
          onMouseLeave={() => {
            setIsScrubbingHover(false);
            setHoverTime(null);
          }}
        >
          {hoverTime !== null && (
            <div
              style={{
                position: 'absolute',
                top: -28,
                left: Math.max(24, hoverPos),
                transform: 'translateX(-50%)',
                background: 'rgba(24, 24, 27, 0.92)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                color: '#fafafa',
                fontSize: '0.72rem',
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                padding: '2px 7px',
                borderRadius: 6,
                pointerEvents: 'none',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
              }}
            >
              {formatTime(hoverTime)}
            </div>
          )}

          {/* Visual Track */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              height: isScrubbingHover ? 6 : 4,
              borderRadius: 99,
              background: 'rgba(255, 255, 255, 0.18)',
              transition: 'height 0.12s ease',
              overflow: 'hidden',
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                width: `${progressPercent}%`,
                height: '100%',
                background: '#fafafa',
                borderRadius: 99,
              }}
            />
          </div>

          {/* Scrubber Thumb */}
          <div
            style={{
              position: 'absolute',
              left: `${progressPercent}%`,
              width: isScrubbingHover ? 13 : 0,
              height: isScrubbingHover ? 13 : 0,
              borderRadius: '50%',
              background: '#ffffff',
              boxShadow: '0 0 8px rgba(0, 0, 0, 0.5)',
              transform: 'translateX(-50%)',
              transition: 'width 0.12s ease, height 0.12s ease',
              pointerEvents: 'none',
            }}
          />

          <input
            type="range"
            min="0"
            max={duration || 100}
            step="0.1"
            value={currentTime}
            onChange={handleSeek}
            onMouseMove={handleProgressBarHover}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              opacity: 0,
              cursor: 'pointer',
              margin: 0,
            }}
          />
        </div>

        {/* Controls Toolbar Button Row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          {/* Left Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              onClick={togglePlay}
              title={isPlaying ? 'Pause (Space / K)' : 'Play (Space / K)'}
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: '#fafafa',
                border: 'none',
                color: '#09090b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'transform 0.12s ease, opacity 0.12s ease',
              }}
            >
              {isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: 2 }} />}
            </button>

            {playlistVideos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrevVideo}
                  title="Previous Video"
                  style={{ background: 'transparent', border: 'none', color: '#d4d4d8', cursor: 'pointer', padding: 6, borderRadius: 6, display: 'flex', alignItems: 'center' }}
                >
                  <SkipBack size={16} />
                </button>
                <span style={{ fontSize: '0.73rem', fontWeight: 600, color: '#a1a1aa', fontVariantNumeric: 'tabular-nums' }}>
                  {currentVideoIdx + 1}/{playlistVideos.length}
                </span>
                <button
                  type="button"
                  onClick={goNextVideo}
                  title="Next Video"
                  style={{ background: 'transparent', border: 'none', color: '#d4d4d8', cursor: 'pointer', padding: 6, borderRadius: 6, display: 'flex', alignItems: 'center' }}
                >
                  <SkipForward size={16} />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => skipSeconds(-10)}
              title="Rewind 10 Seconds (J / Left Arrow)"
              style={{ background: 'transparent', border: 'none', color: '#d4d4d8', cursor: 'pointer', padding: 6, borderRadius: 6, display: 'flex', alignItems: 'center' }}
            >
              <RotateCcw size={16} />
            </button>

            <button
              type="button"
              onClick={() => skipSeconds(10)}
              title="Forward 10 Seconds (L / Right Arrow)"
              style={{ background: 'transparent', border: 'none', color: '#d4d4d8', cursor: 'pointer', padding: 6, borderRadius: 6, display: 'flex', alignItems: 'center' }}
            >
              <RotateCw size={16} />
            </button>

            <button
              type="button"
              onClick={stepFrameForward}
              title="Step 1 Frame Forward (Paused)"
              style={{ background: 'transparent', border: 'none', color: '#d4d4d8', cursor: 'pointer', padding: 6, borderRadius: 6, display: 'flex', alignItems: 'center' }}
            >
              <StepForward size={16} />
            </button>

            {/* Time Stamp Counter */}
            <span
              style={{
                fontSize: '0.78rem',
                fontWeight: 600,
                color: '#e4e4e7',
                marginLeft: 6,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatTime(currentTime)} <span style={{ color: '#71717a' }}>/</span> {formatTime(duration)}
            </span>
          </div>

          {/* Right Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Volume Control Bar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                onClick={toggleMute}
                title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                style={{ background: 'transparent', border: 'none', color: '#d4d4d8', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center' }}
              >
                {isMuted || volume === 0 ? <VolumeX size={17} style={{ color: '#f87171' }} /> : volume < 0.5 ? <Volume1 size={17} /> : <Volume2 size={17} />}
              </button>

              <div style={{ position: 'relative', width: 68, height: 14, display: 'flex', alignItems: 'center' }}>
                <div style={{ width: '100%', height: 4, borderRadius: 99, background: 'rgba(255, 255, 255, 0.2)', overflow: 'hidden' }}>
                  <div style={{ width: `${volumePercent}%`, height: '100%', background: '#fafafa', borderRadius: 99 }} />
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer', margin: 0 }}
                  title={`Volume: ${Math.round(volumePercent)}%`}
                />
              </div>
            </div>

            {/* Repeat Loop Toggle */}
            <button
              type="button"
              onClick={() => setIsLooping(!isLooping)}
              title={isLooping ? 'Disable Loop Repeat' : 'Enable Loop Repeat'}
              style={{
                background: isLooping ? 'rgba(255, 255, 255, 0.16)' : 'transparent',
                border: '1px solid ' + (isLooping ? 'rgba(255, 255, 255, 0.22)' : 'transparent'),
                color: isLooping ? '#ffffff' : '#a1a1aa',
                cursor: 'pointer',
                padding: 6,
                borderRadius: 6,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Repeat size={15} />
            </button>

            {/* Picture-in-Picture Mode */}
            <button
              type="button"
              onClick={togglePiP}
              title="Picture-in-Picture Popout Mode (P)"
              style={{
                background: isPiP ? 'rgba(255, 255, 255, 0.16)' : 'transparent',
                border: '1px solid ' + (isPiP ? 'rgba(255, 255, 255, 0.22)' : 'transparent'),
                color: isPiP ? '#ffffff' : '#a1a1aa',
                cursor: 'pointer',
                padding: 6,
                borderRadius: 6,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <PictureInPicture size={15} />
            </button>

            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={toggleFullscreen}
              title="Fullscreen Mode (F)"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#d4d4d8',
                cursor: 'pointer',
                padding: 6,
                borderRadius: 6,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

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
  Sliders
} from 'lucide-react';
import type { FileItem } from '../types';
import { getFileState, saveFileState, type FileState } from '../utils/stateMemory';
import { isTauriRuntime, probeVideoCraft, type VideoInfoDto } from '../utils/craftViewers';

interface VideoViewerProps {
  file: FileItem;
  onExportNotesToMarkdown?: (markdownContent: string) => void;
}

export const VideoViewer: React.FC<VideoViewerProps> = ({ file }) => {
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

  useEffect(() => {
    let cancelled = false;
    setCraftVideoInfo(null);
    if (isTauriRuntime() && file.fullPath) {
      probeVideoCraft(file.fullPath)
        .then((info) => {
          if (!cancelled) setCraftVideoInfo(info);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [file.id, file.fullPath]);
  
  // UI Control Overlay auto-hide state
  const [showControls, setShowControls] = useState<boolean>(true);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Snapshot Toast State
  const [snapshotSuccess, setSnapshotSuccess] = useState<boolean>(false);

  // Hover Seek Time Tooltip State
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPos, setHoverPos] = useState<number>(0);

  const isDuplicateTab = Boolean(file.isDuplicate || (file.tabId && file.tabId.includes('_dup_')));
  const fileKey = file.fullPath || file.id;
  const currentTimeRef = useRef<number>(0);

  // Video Source URL Construction
  const videoUrl = useMemo(() => {
    if (file.url) return file.url;
    if (file.arrayBuffer) {
      const mime = `video/${file.extension || 'mp4'}`;
      const blob = new Blob([file.arrayBuffer], { type: mime });
      return URL.createObjectURL(blob);
    }
    return '';
  }, [file]);

  const formattedSize = useMemo(() => {
    if (!file.size) return 'Unknown size';
    if (file.size < 1024 * 1024) return `${(file.size / 1024).toFixed(1)} KB`;
    return `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
  }, [file.size]);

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

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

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

  return (
    <div 
      ref={containerRef}
      onMouseMove={handleMouseMove}
      style={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column', 
        height: '100%', 
        background: '#020617', 
        color: '#f8fafc',
        position: 'relative',
        userSelect: 'none',
        overflow: 'hidden'
      }}
    >
      {/* Top Header Bar */}
      <div 
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          padding: '10px 18px', 
          background: 'rgba(15, 23, 42, 0.92)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          backdropFilter: 'blur(12px)',
          zIndex: 20,
          transition: 'opacity 0.25s ease',
          opacity: showControls || !isPlaying ? 1 : 0,
          pointerEvents: showControls || !isPlaying ? 'auto' : 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Video size={18} style={{ color: '#818cf8' }} />
          <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: '0.95rem' }}>{file.name}</span>
          <span style={{ fontSize: '0.7rem', background: 'rgba(99, 102, 241, 0.2)', color: '#a5b4fc', border: '1px solid rgba(129, 140, 248, 0.4)', padding: '2px 8px', borderRadius: 12, fontWeight: 700, textTransform: 'uppercase' }}>
            .{file.extension || 'MP4'}
          </span>
          {craftVideoInfo && craftVideoInfo.tracks.length > 0 && (
            <span style={{ fontSize: '0.7rem', background: 'rgba(16, 185, 129, 0.16)', color: '#6ee7b7', border: '1px solid rgba(16, 185, 129, 0.35)', padding: '2px 8px', borderRadius: 12, fontWeight: 600 }}>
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
          <span style={{ fontSize: '0.78rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 4, marginLeft: 8 }}>
            <HardDrive size={13} /> {formattedSize}
          </span>
        </div>

        {/* Header Right Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Fit Mode Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'rgba(255, 255, 255, 0.05)', padding: '2px 6px', borderRadius: 8, border: '1px solid rgba(255, 255, 255, 0.08)' }}>
            <Sliders size={13} style={{ color: '#a78bfa', marginRight: 2 }} />
            {(['contain', 'cover', 'fill'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFitMode(mode)}
                style={{
                  background: fitMode === mode ? 'rgba(99, 102, 241, 0.3)' : 'transparent',
                  border: 'none',
                  color: fitMode === mode ? '#ffffff' : '#94a3b8',
                  padding: '2px 8px',
                  borderRadius: 4,
                  fontSize: '0.73rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textTransform: 'capitalize'
                }}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Speed Watch Selector Pills */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 2, background: 'rgba(255, 255, 255, 0.05)', padding: '2px 6px', borderRadius: 8, border: '1px solid rgba(255, 255, 255, 0.08)' }}>
            <Gauge size={13} style={{ color: '#fbbf24', marginRight: 4 }} />
            {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((rate) => (
              <button
                key={rate}
                onClick={() => changePlaybackRate(rate)}
                style={{
                  background: playbackRate === rate ? 'rgba(99, 102, 241, 0.35)' : 'transparent',
                  border: 'none',
                  color: playbackRate === rate ? '#ffffff' : '#94a3b8',
                  padding: '2px 6px',
                  borderRadius: 4,
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {rate}x
              </button>
            ))}
          </div>

          {/* Screenshot Camera Button */}
          <button
            onClick={captureSnapshot}
            title="Take High-Res Video Frame Screenshot (Saved & Copied)"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              background: snapshotSuccess ? 'rgba(52, 211, 153, 0.25)' : 'rgba(99, 102, 241, 0.15)',
              border: `1px solid ${snapshotSuccess ? '#34d399' : 'rgba(129, 140, 248, 0.4)'}`,
              color: snapshotSuccess ? '#34d399' : '#a5b4fc',
              padding: '4px 10px',
              borderRadius: 8,
              fontSize: '0.76rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            {snapshotSuccess ? <Check size={14} /> : <Camera size={14} />}
            <span>{snapshotSuccess ? 'Snapshot Saved!' : 'Snapshot'}</span>
          </button>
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
          cursor: 'pointer'
        }}
        onClick={togglePlay}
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
              background: '#000000' 
            }}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onEnded={() => setIsPlaying(false)}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#64748b', gap: 12 }}>
            <Video size={56} style={{ opacity: 0.4 }} />
            <p style={{ fontSize: '0.9rem' }}>Video format not supported or URL unavailable.</p>
          </div>
        )}

        {/* Center Play/Pause Splash Overlay */}
        {!isPlaying && (
          <div 
            style={{ 
              position: 'absolute',
              width: 72,
              height: 72,
              borderRadius: '50%',
              background: 'rgba(15, 23, 42, 0.75)',
              border: '1.5px solid rgba(129, 140, 248, 0.6)',
              boxShadow: '0 0 30px rgba(99, 102, 241, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              pointerEvents: 'none',
              backdropFilter: 'blur(8px)'
            }}
          >
            <Play size={32} style={{ marginLeft: 4 }} />
          </div>
        )}
      </div>

      {/* Cinema Bottom Control Suite Overlay */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          background: 'linear-gradient(to top, rgba(2, 6, 23, 0.95) 0%, rgba(2, 6, 23, 0.6) 70%, transparent 100%)',
          padding: '16px 20px 12px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          zIndex: 30,
          transition: 'opacity 0.25s ease',
          opacity: showControls || !isPlaying ? 1 : 0,
          pointerEvents: showControls || !isPlaying ? 'auto' : 'none'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Progress Seek Slider with Tooltip */}
        <div style={{ position: 'relative', width: '100%', display: 'flex', alignItems: 'center' }}>
          {hoverTime !== null && (
            <div
              style={{
                position: 'absolute',
                top: -28,
                left: Math.max(20, Math.min(hoverPos, window.innerWidth - 60)),
                transform: 'translateX(-50%)',
                background: '#0f172a',
                border: '1px solid rgba(129, 140, 248, 0.5)',
                color: '#a5b4fc',
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '2px 6px',
                borderRadius: 6,
                pointerEvents: 'none',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)'
              }}
            >
              {formatTime(hoverTime)}
            </div>
          )}

          <input
            type="range"
            min="0"
            max={duration || 100}
            step="0.1"
            value={currentTime}
            onChange={handleSeek}
            onMouseMove={handleProgressBarHover}
            onMouseLeave={() => setHoverTime(null)}
            style={{
              width: '100%',
              accentColor: '#6366f1',
              cursor: 'pointer',
              height: 5,
              borderRadius: 3
            }}
          />
        </div>

        {/* Controls Toolbar Button Row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          {/* Left Controls: Play/Pause, Skip 10s, Frame Step, Time Display */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={togglePlay}
              title={isPlaying ? 'Pause (Space / K)' : 'Play (Space / K)'}
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: '#6366f1',
                border: 'none',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 0 12px rgba(99, 102, 241, 0.5)',
                transition: 'transform 0.15s ease'
              }}
            >
              {isPlaying ? <Pause size={18} /> : <Play size={18} style={{ marginLeft: 2 }} />}
            </button>

            <button
              onClick={() => skipSeconds(-10)}
              title="Rewind 10 Seconds (J / Left Arrow)"
              style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 6, borderRadius: 6 }}
            >
              <RotateCcw size={18} />
            </button>

            <button
              onClick={() => skipSeconds(10)}
              title="Forward 10 Seconds (L / Right Arrow)"
              style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 6, borderRadius: 6 }}
            >
              <RotateCw size={18} />
            </button>

            <button
              onClick={stepFrameForward}
              title="Step 1 Frame Forward (Paused)"
              style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 6, borderRadius: 6 }}
            >
              <StepForward size={17} />
            </button>

            {/* Time Stamp Counter */}
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#f8fafc', marginLeft: 6, fontFamily: 'monospace' }}>
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          {/* Right Controls: Volume Slider, Loop Toggle, PiP, Fullscreen */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {/* Volume Control Bar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                onClick={toggleMute}
                title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 4 }}
              >
                {isMuted || volume === 0 ? <VolumeX size={18} style={{ color: '#f43f5e' }} /> : volume < 0.5 ? <Volume1 size={18} /> : <Volume2 size={18} />}
              </button>

              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                style={{ width: 70, accentColor: '#6366f1', cursor: 'pointer', height: 4 }}
                title={`Volume: ${Math.round((isMuted ? 0 : volume) * 100)}%`}
              />
            </div>

            {/* Repeat Loop Toggle */}
            <button
              onClick={() => setIsLooping(!isLooping)}
              title={isLooping ? 'Disable Loop Repeat' : 'Enable Loop Repeat'}
              style={{
                background: isLooping ? 'rgba(99, 102, 241, 0.25)' : 'transparent',
                border: isLooping ? '1px solid #818cf8' : 'none',
                color: isLooping ? '#a5b4fc' : '#94a3b8',
                cursor: 'pointer',
                padding: 6,
                borderRadius: 6
              }}
            >
              <Repeat size={17} />
            </button>

            {/* Picture-in-Picture Mode */}
            <button
              onClick={togglePiP}
              title="Picture-in-Picture Popout Mode (P)"
              style={{
                background: isPiP ? 'rgba(99, 102, 241, 0.25)' : 'transparent',
                border: isPiP ? '1px solid #818cf8' : 'none',
                color: isPiP ? '#a5b4fc' : '#94a3b8',
                cursor: 'pointer',
                padding: 6,
                borderRadius: 6
              }}
            >
              <PictureInPicture size={17} />
            </button>

            {/* Fullscreen Toggle */}
            <button
              onClick={toggleFullscreen}
              title="Fullscreen Mode (F)"
              style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 6, borderRadius: 6 }}
            >
              {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

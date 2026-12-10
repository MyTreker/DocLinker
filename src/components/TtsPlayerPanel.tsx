import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Play, 
  Pause, 
  Square, 
  X, 
  Cpu,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Clock,
  Sliders
} from 'lucide-react';
import { 
  getLocalSystemVoices,
  isNaturalVoice,
  speakCleanText,
  stopLocalSystemTts,
  pauseLocalSystemTts,
  resumeLocalSystemTts,
  extractParagraphs,
  type ParagraphInfo
} from '../utils/geminiTtsService';
import type { FileItem } from '../types';

const STORAGE_KEY = 'notestack_tts_settings_v1';

interface TtsSettings {
  selectedVoice?: string;
  speed?: number;
  pitch?: number;
  volume?: number;
  sleepOption?: 'off' | '5min' | '15min' | '30min' | 'end';
}

function loadSavedSettings(): TtsSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {};
}

function saveSettings(update: Partial<TtsSettings>) {
  try {
    const existing = loadSavedSettings();
    const updated = { ...existing, ...update };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {}
}

interface TtsPlayerPanelProps {
  file: FileItem;
  onClose: () => void;
  onBoundaryChange?: (charIndex: number, charLength: number, word: string, paragraphInfo?: ParagraphInfo) => void;
  onParagraphChange?: (paragraph: ParagraphInfo) => void;
  onStateChange?: (isPlaying: boolean, isPaused: boolean) => void;
}

export const TtsPlayerPanel: React.FC<TtsPlayerPanelProps> = ({
  file,
  onClose,
  onBoundaryChange,
  onParagraphChange,
  onStateChange
}) => {
  const initialSettings = loadSavedSettings();

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  
  // Persisted Speech parameters
  const [speed, setSpeed] = useState<number>(initialSettings.speed ?? 1.0);
  const [pitch, setPitch] = useState<number>(initialSettings.pitch ?? 1.0);
  const [volume, setVolume] = useState<number>(initialSettings.volume ?? 1.0);
  
  // Persisted Sleep Timer option
  const [sleepOption, setSleepOption] = useState<'off' | '5min' | '15min' | '30min' | 'end'>(
    initialSettings.sleepOption ?? 'off'
  );
  const [sleepSecondsRemaining, setSleepSecondsRemaining] = useState<number | null>(null);

  // Persisted Installed Voices
  const [localVoices, setLocalVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>(initialSettings.selectedVoice ?? '');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showTuningPanel, setShowTuningPanel] = useState<boolean>(false);

  // Paragraph & Section tracking
  const [paragraphs, setParagraphs] = useState<ParagraphInfo[]>([]);
  const [currentParagraphIdx, setCurrentParagraphIdx] = useState<number>(0);
  const [, setCurrentWord] = useState<string>('');

  const sleepTimerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const playParagraphRef = useRef<((idx: number, speedVal?: number, pitchVal?: number, volVal?: number) => void) | null>(null);

  // Extract paragraphs from note content
  useEffect(() => {
    const extracted = extractParagraphs(file.content || '');
    setParagraphs(extracted);
    setCurrentParagraphIdx(0);
  }, [file.content]);

  // Load Installed Voices (Restoring Saved Voice preference)
  useEffect(() => {
    const loadVoices = () => {
      const voices = getLocalSystemVoices();
      setLocalVoices(voices);
      if (voices.length > 0) {
        const savedVoice = loadSavedSettings().selectedVoice;
        const matched = savedVoice ? voices.find(v => v.name === savedVoice) : null;
        if (matched) {
          setSelectedVoice(matched.name);
        } else if (!selectedVoice) {
          setSelectedVoice(voices[0].name);
        }
      }
    };

    loadVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // Sync state with parent component
  useEffect(() => {
    if (onStateChange) {
      onStateChange(isPlaying, isPaused);
    }
  }, [isPlaying, isPaused, onStateChange]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopLocalSystemTts();
      if (sleepTimerIntervalRef.current) clearInterval(sleepTimerIntervalRef.current);
    };
  }, []);

  // Sleep Timer countdown engine
  useEffect(() => {
    if (sleepTimerIntervalRef.current) clearInterval(sleepTimerIntervalRef.current);
    
    if (sleepOption === 'off' || sleepOption === 'end') {
      setSleepSecondsRemaining(null);
      return;
    }

    let initialSeconds = 300;
    if (sleepOption === '15min') initialSeconds = 900;
    if (sleepOption === '30min') initialSeconds = 1800;

    setSleepSecondsRemaining(initialSeconds);

    sleepTimerIntervalRef.current = setInterval(() => {
      setSleepSecondsRemaining((prev) => {
        if (prev === null || prev <= 1) {
          if (sleepTimerIntervalRef.current) clearInterval(sleepTimerIntervalRef.current);
          stopLocalSystemTts();
          setIsPlaying(false);
          setIsPaused(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (sleepTimerIntervalRef.current) clearInterval(sleepTimerIntervalRef.current);
    };
  }, [sleepOption]);

  // Play Specific Paragraph (100% Reliable Paragraph-by-Paragraph Execution)
  const playParagraph = useCallback((
    targetIdx: number,
    spd = speed,
    ptc = pitch,
    vol = volume,
    vName?: string
  ) => {
    if (paragraphs.length === 0) return;

    const clampedIdx = Math.max(0, Math.min(paragraphs.length - 1, targetIdx));
    const targetPara = paragraphs[clampedIdx];
    if (!targetPara || !targetPara.cleanText) return;

    const activeVoice = vName !== undefined ? vName : selectedVoice;

    try {
      setErrorMessage(null);
      setCurrentParagraphIdx(clampedIdx);
      setIsPlaying(true);
      setIsPaused(false);

      if (onParagraphChange) {
        onParagraphChange(targetPara);
      }

      speakCleanText(targetPara.cleanText, {
        voiceName: activeVoice,
        speed: spd,
        pitch: ptc,
        volume: vol,
        onBoundary: (charIdx, charLength, word) => {
          setCurrentWord(word);
          if (onBoundaryChange) {
            onBoundaryChange(charIdx, charLength, word, targetPara);
          }
        },
        onEnd: () => {
          setCurrentWord('');
          // Auto advance to next paragraph
          if (clampedIdx + 1 < paragraphs.length) {
            if (playParagraphRef.current) {
              playParagraphRef.current(clampedIdx + 1, spd, ptc, vol);
            }
          } else {
            // End of note reached
            setIsPlaying(false);
            setIsPaused(false);
            setCurrentParagraphIdx(0);
          }
        },
        onError: (err) => {
          setIsPlaying(false);
          setIsPaused(false);
          if (err?.error !== 'interrupted') {
            setErrorMessage('Local Speech encountered an error.');
          }
        }
      });
    } catch (err: any) {
      setIsPlaying(false);
      setIsPaused(false);
      setErrorMessage(err.message || 'Local Speech Synthesis failed.');
    }
  }, [paragraphs, selectedVoice, speed, pitch, volume, onBoundaryChange, onParagraphChange]);

  // Handle Voice Switch with Position Retention & Persistence
  const handleVoiceChange = (newVoice: string) => {
    setSelectedVoice(newVoice);
    saveSettings({ selectedVoice: newVoice });
    if (isPlaying && !isPaused) {
      playParagraph(currentParagraphIdx, speed, pitch, volume, newVoice);
    }
  };

  // Keep ref synchronized
  useEffect(() => {
    playParagraphRef.current = playParagraph;
  }, [playParagraph]);

  // Play / Pause / Resume Toggle
  const togglePlayPause = useCallback(() => {
    if (!isPlaying) {
      playParagraph(currentParagraphIdx);
    } else if (isPaused) {
      resumeLocalSystemTts();
      setIsPaused(false);
    } else {
      pauseLocalSystemTts();
      setIsPaused(true);
    }
  }, [isPlaying, isPaused, playParagraph, currentParagraphIdx]);

  // Stop Speech
  const handleStop = useCallback(() => {
    stopLocalSystemTts();
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentWord('');
    setCurrentParagraphIdx(0);
  }, []);

  // Jump to Previous Paragraph
  const handlePrevParagraph = () => {
    if (paragraphs.length === 0) return;
    const target = Math.max(0, currentParagraphIdx - 1);
    playParagraph(target);
  };

  // Jump to Next Paragraph (Forward Skip)
  const handleNextParagraph = () => {
    if (paragraphs.length === 0) return;
    const target = Math.min(paragraphs.length - 1, currentParagraphIdx + 1);
    playParagraph(target);
  };

  // Restart Current Paragraph (Rewind)
  const handleRestartParagraph = () => {
    playParagraph(currentParagraphIdx);
  };

  // Keyboard Shortcuts (Space / Alt+P, Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleStop();
        onClose();
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        togglePlayPause();
        return;
      }

      if (e.key === ' ' || e.code === 'Space') {
        const activeEl = document.activeElement;
        const isEditing = activeEl && (
          activeEl.tagName === 'INPUT' || 
          activeEl.tagName === 'TEXTAREA' || 
          (activeEl as HTMLElement).isContentEditable
        );
        if (!isEditing) {
          e.preventDefault();
          togglePlayPause();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [togglePlayPause, handleStop, onClose]);

  // Handle Parameter Changes Live with Settings Persistence
  const handleSpeedChange = (newSpeed: number) => {
    setSpeed(newSpeed);
    saveSettings({ speed: newSpeed });
    if (isPlaying && !isPaused) {
      playParagraph(currentParagraphIdx, newSpeed, pitch, volume);
    }
  };

  const handlePitchChange = (newPitch: number) => {
    setPitch(newPitch);
    saveSettings({ pitch: newPitch });
    if (isPlaying && !isPaused) {
      playParagraph(currentParagraphIdx, speed, newPitch, volume);
    }
  };

  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol);
    saveSettings({ volume: newVol });
    if (isPlaying && !isPaused) {
      playParagraph(currentParagraphIdx, speed, pitch, newVol);
    }
  };

  const handleSleepOptionChange = (newOption: 'off' | '5min' | '15min' | '30min' | 'end') => {
    setSleepOption(newOption);
    saveSettings({ sleepOption: newOption });
  };

  // Format seconds countdown display
  const formatTime = (seconds: number | null) => {
    if (seconds === null) return '';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="notestack-tts-player-card pro-clean">
      {/* ── Top Header Bar ────────────────────────────────────────── */}
      <div className="tts-card-header">
        <div className="tts-title-left">
          <div className="tts-glow-icon">
            <Cpu size={13} />
          </div>
          <span className="tts-header-title">Read Aloud</span>
          <span className="tts-voice-badge local">
            100% Offline
          </span>
        </div>

        <div className="tts-header-actions">
          {/* Voice Selector Dropdown */}
          {localVoices.length > 0 && (
            <div className="tts-voice-dropdown-wrap">
              <select
                className="tts-select-input"
                value={selectedVoice}
                onChange={(e) => handleVoiceChange(e.target.value)}
                title="Select Installed System Voice (Natural Voices Prioritized)"
              >
                {localVoices.map((v, i) => (
                  <option key={i} value={v.name}>
                    {isNaturalVoice(v) ? '✨ ' : ''}{v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Advanced Sliders Expander Toggle */}
          <button 
            className={`tts-btn-icon ${showTuningPanel ? 'active' : ''}`}
            onClick={() => setShowTuningPanel(!showTuningPanel)}
            title="Pitch, Volume & Sleep Timer Settings"
          >
            <Sliders size={13} />
          </button>

          {/* Close Panel Button */}
          <button 
            className="tts-btn-icon" 
            onClick={() => { stopLocalSystemTts(); onClose(); }} 
            title="Close Read Aloud Panel (Esc)"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Error Banner if any */}
      {errorMessage && (
        <div className="tts-error-banner">
          ⚠️ {errorMessage}
        </div>
      )}

      {/* ── Main Unified Control Dock ────────────────────────────── */}
      <div className="tts-unified-dock">
        {/* Left: Primary Transport Buttons */}
        <div className="tts-nav-group">
          {/* Previous Paragraph */}
          <button
            className="tts-btn-icon"
            onClick={handlePrevParagraph}
            disabled={currentParagraphIdx <= 0}
            title="Previous Paragraph"
          >
            <SkipBack size={13} />
          </button>

          {/* Restart / Rewind Current Paragraph */}
          <button
            className="tts-btn-icon"
            onClick={handleRestartParagraph}
            title="Restart Current Paragraph"
          >
            <RotateCcw size={13} />
          </button>

          {/* Primary Play / Pause Button */}
          <button 
            className="tts-play-btn local" 
            onClick={togglePlayPause} 
            title={!isPlaying ? 'Start Reading (Space or Alt+P)' : isPaused ? 'Resume Reading (Space or Alt+P)' : 'Pause Reading (Space or Alt+P)'}
          >
            {!isPlaying || isPaused ? <Play size={16} style={{ marginLeft: 2 }} /> : <Pause size={16} />}
          </button>

          {/* Forward Skip / Next Paragraph */}
          <button
            className="tts-btn-icon"
            onClick={handleNextParagraph}
            disabled={currentParagraphIdx >= paragraphs.length - 1}
            title="Forward Skip (Next Paragraph)"
          >
            <RotateCw size={13} />
          </button>

          {/* Next Paragraph */}
          <button
            className="tts-btn-icon"
            onClick={handleNextParagraph}
            disabled={currentParagraphIdx >= paragraphs.length - 1}
            title="Next Paragraph"
          >
            <SkipForward size={13} />
          </button>

          {/* Stop Button */}
          {isPlaying && (
            <button 
              className="tts-btn-icon danger" 
              onClick={handleStop} 
              title="Stop Reading"
            >
              <Square size={12} />
            </button>
          )}
        </div>

        {/* Center: Live Status & Word Karaoke Preview */}
        <div className="tts-status-info">
          <span className={`tts-live-dot ${isPlaying && !isPaused ? 'active' : ''}`} />
          <span className="tts-status-text">
            {isPlaying && !isPaused 
              ? `Section ${currentParagraphIdx + 1} of ${Math.max(1, paragraphs.length)}` 
              : isPaused 
              ? 'Paused' 
              : 'Ready'}
          </span>
          {/* Audio Equalizer Visualizer */}
          <div className={`notestack-equalizer ${isPlaying && !isPaused ? 'animating' : ''}`}>
            <div className="eq-bar bar-1" />
            <div className="eq-bar bar-2" />
            <div className="eq-bar bar-3" />
            <div className="eq-bar bar-4" />
          </div>
        </div>

        {/* Right: Speed Presets */}
        <div className="tts-speed-selector">
          {[0.75, 1.0, 1.25, 1.5, 2.0].map((s) => (
            <button
              key={s}
              className={`tts-speed-btn ${speed === s ? 'active' : ''}`}
              onClick={() => handleSpeedChange(s)}
            >
              {s}x
            </button>
          ))}
        </div>

        {/* Sleep Timer Countdown Badge */}
        {sleepSecondsRemaining !== null && (
          <div className="tts-sleep-badge" title="Auto-Stop Sleep Timer Running">
            <Clock size={11} />
            <span>{formatTime(sleepSecondsRemaining)}</span>
          </div>
        )}
      </div>

      {/* ── Collapsible Advanced Precision Sliders Drawer ────────────── */}
      {showTuningPanel && (
        <div className="tts-sliders-row pro-drawer">
          {/* Pitch Control Slider */}
          <div className="tts-slider-item">
            <div className="tts-slider-label">
              <Sliders size={11} />
              <span>Pitch: {pitch.toFixed(1)}x</span>
              <button className="tts-reset-btn" onClick={() => handlePitchChange(1.0)} title="Reset pitch to 1.0">
                Reset
              </button>
            </div>
            <input
              type="range"
              min="0.5"
              max="1.5"
              step="0.05"
              value={pitch}
              onChange={(e) => handlePitchChange(parseFloat(e.target.value))}
              className="tts-range-input"
            />
          </div>

          {/* Volume Control Slider */}
          <div className="tts-slider-item">
            <div className="tts-slider-label">
              {volume === 0 ? <VolumeX size={11} /> : <Volume2 size={11} />}
              <span>Volume: {Math.round(volume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="tts-range-input"
            />
          </div>

          {/* Sleep Timer Selector */}
          <div className="tts-slider-item sleep-timer-item">
            <div className="tts-slider-label">
              <Clock size={11} />
              <span>Sleep Timer</span>
            </div>
            <select
              className="tts-select-input timer-select"
              value={sleepOption}
              onChange={(e) => handleSleepOptionChange(e.target.value as any)}
            >
              <option value="off">Off</option>
              <option value="5min">5 min</option>
              <option value="15min">15 min</option>
              <option value="30min">30 min</option>
              <option value="end">End of Note</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};

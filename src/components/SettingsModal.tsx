import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Settings as SettingsIcon,
  Palette,
  BookOpen,
  Code2,
  Keyboard,
  Check,
  RotateCcw,
  Trash2
} from 'lucide-react';
import type { ReadingSettings } from '../types';
import { CODE_THEMES, type CodeThemeId } from '../utils/openIdeaEditor';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  readingSettings: ReadingSettings;
  onUpdateReadingSettings: (newSettings: Partial<ReadingSettings>) => void;
}

const DEFAULT_READING_PREFS: Partial<ReadingSettings> = {
  theme: 'full-black',
  fontSize: 16,
  lineHeight: 1.6,
  fontFamily: 'Inter',
  bionicReading: false,
  showToc: false,
  speedReadingActive: false,
  speedReadingWpm: 300,
  hideDotFolders: true,
  uiScale: 100
};

const THEME_PRESETS = [
  { id: 'full-black' as const, label: 'OLED Black', subtitle: 'Pure contrast', bg: '#000000', surface: '#0d1117', accent: '#3b82f6', text: '#f8fafc' },
  { id: 'dark' as const, label: 'Dark Studio', subtitle: 'Neutral charcoal', bg: '#141415', surface: '#242427', accent: '#6366f1', text: '#ececef' },
  { id: 'sepia' as const, label: 'Warm Sepia', subtitle: 'Soft paper tint', bg: '#fbf0d9', surface: '#f3e5c8', accent: '#d97706', text: '#292524' },
  { id: 'light' as const, label: 'Light Paper', subtitle: 'Crisp daylight', bg: '#ffffff', surface: '#f1f5f9', accent: '#0284c7', text: '#0f172a' }
];

const SHORTCUT_GROUPS = [
  {
    group: 'Navigation & Files',
    items: [
      { keys: ['Ctrl', 'P'], action: 'Quick Vault Search' },
      { keys: ['Ctrl', 'B'], action: 'Toggle Sidebar Collapse' },
      { keys: ['Ctrl', 'N'], action: 'Create New File' },
      { keys: ['Ctrl', 'S'], action: 'Save Active File' },
      { keys: ['Ctrl', ','], action: 'Open / Close Settings' }
    ]
  },
  {
    group: 'Tabs & Workspace',
    items: [
      { keys: ['Ctrl', '1..9'], action: 'Jump to Tab 1..8 (9 = Last)' },
      { keys: ['Ctrl', 'Tab'], action: 'Next / Previous Open Tab' },
      { keys: ['Ctrl', 'Shift', 'H'], action: 'Jump to Dashboard Tab' },
      { keys: ['Ctrl', 'W'], action: 'Close Active Tab' },
      { keys: ['Ctrl', 'Shift', 'T'], action: 'Reopen Closed Tab' },
      { keys: ['Ctrl', 'Shift', 'D'], action: 'Duplicate Active Tab' },
      { keys: ['Ctrl', '\\'], action: 'Toggle Split View' },
      { keys: ['Ctrl', 'Alt', '←/→'], action: 'Switch Active Split Pane' },
      { keys: ['Ctrl', 'Shift', 'M'], action: 'Maximize Active Pane' },
      { keys: ['F11'], action: 'Toggle Focus Mode' }
    ]
  },
  {
    group: 'Code & Notebooks',
    items: [
      { keys: ['Shift', 'Enter'], action: 'Run Notebook Cell & Advance' },
      { keys: ['Ctrl', 'Enter'], action: 'Run Notebook Cell' },
      { keys: ['Shift', 'F10'], action: 'Run Code File in Terminal' },
      { keys: ['Ctrl', 'G'], action: 'Go to Line (Code Editor)' }
    ]
  }
];

const ToggleSwitch: React.FC<{ checked: boolean; onChange: (next: boolean) => void }> = ({ checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    style={{
      width: 38,
      height: 21,
      borderRadius: 999,
      border: 'none',
      padding: 2,
      background: checked ? 'var(--primary)' : 'rgba(148, 163, 184, 0.25)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: checked ? 'flex-end' : 'flex-start',
      cursor: 'pointer',
      transition: 'background-color 0.15s ease',
      flexShrink: 0
    }}
  >
    <span
      style={{
        width: 17,
        height: 17,
        borderRadius: '50%',
        background: '#ffffff',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)'
      }}
    />
  </button>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  readingSettings,
  onUpdateReadingSettings
}) => {
  const [activeTab, setActiveTab] = useState<'appearance' | 'reader' | 'code' | 'shortcuts'>('appearance');
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Code Editor persistent preferences
  const [codeTheme, setCodeTheme] = useState<CodeThemeId>(() => {
    try {
      const saved = localStorage.getItem('notestack_code_theme_v2') as CodeThemeId | null;
      return saved && CODE_THEMES.some((t) => t.id === saved) ? saved : 'github-light';
    } catch {
      return 'github-light';
    }
  });
  const [codeFontSize, setCodeFontSize] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem('notestack_code_font_size'));
      return v >= 10 && v <= 26 ? v : 14;
    } catch {
      return 14;
    }
  });
  const [codeTabSize, setCodeTabSize] = useState<2 | 4>(() => {
    try {
      return localStorage.getItem('notestack_code_tab_size') === '4' ? 4 : 2;
    } catch {
      return 2;
    }
  });
  const [codeWordWrap, setCodeWordWrap] = useState<boolean>(() => {
    try {
      return localStorage.getItem('notestack_code_word_wrap') === 'true';
    } catch {
      return false;
    }
  });
  const modalRef = useRef<HTMLDivElement>(null);

  useModalFocusTrap({
    isOpen,
    containerRef: modalRef,
    onClose,
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const showNotice = (msg: string) => {
    setNoticeMsg(msg);
    setTimeout(() => setNoticeMsg(null), 2200);
  };

  const updateCodePref = (patch: {
    theme?: CodeThemeId;
    fontSize?: number;
    tabSize?: 2 | 4;
    wordWrap?: boolean;
  }) => {
    try {
      if (patch.theme !== undefined) {
        setCodeTheme(patch.theme);
        localStorage.setItem('notestack_code_theme_v2', patch.theme);
      }
      if (patch.fontSize !== undefined) {
        setCodeFontSize(patch.fontSize);
        localStorage.setItem('notestack_code_font_size', String(patch.fontSize));
      }
      if (patch.tabSize !== undefined) {
        setCodeTabSize(patch.tabSize);
        localStorage.setItem('notestack_code_tab_size', String(patch.tabSize));
      }
      if (patch.wordWrap !== undefined) {
        setCodeWordWrap(patch.wordWrap);
        localStorage.setItem('notestack_code_word_wrap', String(patch.wordWrap));
      }
      window.dispatchEvent(new CustomEvent('notestack:code-settings-changed'));
    } catch {}
  };

  const handleResetDefaults = () => {
    onUpdateReadingSettings(DEFAULT_READING_PREFS);
    try {
      localStorage.setItem('notestack_hide_dot_folders_v1', 'true');
    } catch {}
    updateCodePref({ theme: 'openidea-dark', fontSize: 14, tabSize: 2, wordWrap: false });
    showNotice('All app & editor settings reset to defaults.');
  };

  const handleClearReadingCache = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('notestack_file_state') || k.startsWith('notestack_pdf_bookmarks_'))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      showNotice(`Cleared ${keysToRemove.length} cached file state entries.`);
    } catch {
      showNotice('Could not clear local cache.');
    }
  };

  const navTabs = [
    { id: 'appearance' as const, label: 'Appearance', icon: Palette },
    { id: 'reader' as const, label: 'Reader & Markdown', icon: BookOpen },
    { id: 'code' as const, label: 'Code Editor', icon: Code2 },
    { id: 'shortcuts' as const, label: 'Shortcuts & Data', icon: Keyboard }
  ];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={modalRef}
        className="modal-container"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 820,
          width: '92%',
          height: '78vh',
          maxHeight: 640,
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden',
          borderRadius: 16,
          border: '1px solid var(--border-color)',
          background: 'var(--bg-main)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.55)'
        }}
      >
        {/* Minimal Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-color)',
            background: 'var(--bg-surface)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <SettingsIcon size={17} style={{ color: 'var(--primary)' }} />
            <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Settings
            </h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={handleResetDefaults}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 10px',
                borderRadius: 8,
                border: '1px solid var(--border-color)',
                background: 'transparent',
                color: 'var(--text-muted)',
                fontSize: '0.73rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
              title="Reset all settings to defaults"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={onClose}
              style={{ width: 28, height: 28, borderRadius: 8 }}
              title="Close (Esc)"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Notice Banner */}
        {noticeMsg && (
          <div
            style={{
              background: 'rgba(34, 197, 94, 0.12)',
              borderBottom: '1px solid rgba(34, 197, 94, 0.25)',
              color: '#4ade80',
              padding: '7px 20px',
              fontSize: '0.77rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 7
            }}
          >
            <Check size={14} />
            <span>{noticeMsg}</span>
          </div>
        )}

        {/* Body */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Sidebar Navigation */}
          <nav
            style={{
              width: 196,
              background: 'var(--bg-surface)',
              borderRight: '1px solid var(--border-color)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              padding: 12,
              flexShrink: 0
            }}
          >
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 9,
                    padding: '8px 11px',
                    borderRadius: 9,
                    fontSize: '0.8rem',
                    fontWeight: isActive ? 600 : 500,
                    border: 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                    background: isActive ? 'rgba(99, 102, 241, 0.14)' : 'transparent',
                    color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                    transition: 'background-color 0.12s ease, color 0.12s ease'
                  }}
                >
                  <Icon size={15} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Settings Content */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* TAB 1: APPEARANCE */}
            {activeTab === 'appearance' && (
              <>
                <div>
                  <h4 style={{ margin: '0 0 10px', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-dim)' }}>
                    App Theme
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                    {THEME_PRESETS.map((t) => {
                      const active = readingSettings.theme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onUpdateReadingSettings({ theme: t.id })}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12,
                            padding: '11px 13px',
                            borderRadius: 12,
                            border: `1px solid ${active ? 'var(--primary)' : 'var(--border-color)'}`,
                            background: active ? 'rgba(99, 102, 241, 0.09)' : 'var(--bg-surface)',
                            cursor: 'pointer',
                            textAlign: 'left'
                          }}
                        >
                          <div
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 9,
                              background: t.bg,
                              border: `2px solid ${t.accent}`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: t.text,
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              flexShrink: 0
                            }}
                          >
                            Aa
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>{t.label}</div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>{t.subtitle}</div>
                          </div>
                          {active && <Check size={15} style={{ color: 'var(--primary)' }} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <h4 style={{ margin: 0, fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-dim)' }}>
                    Workspace & Sidebar
                  </h4>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                    <div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Hide Dot Folders (.git, .obsidian)</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Keep system/config folders hidden in the directory tree</div>
                    </div>
                    <ToggleSwitch
                      checked={readingSettings.hideDotFolders ?? true}
                      onChange={(next) => {
                        onUpdateReadingSettings({ hideDotFolders: next });
                        try {
                          localStorage.setItem('notestack_hide_dot_folders_v1', String(next));
                        } catch {}
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                    <div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Show Table of Contents</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Display outline panel automatically in Markdown notes</div>
                    </div>
                    <ToggleSwitch
                      checked={Boolean(readingSettings.showToc)}
                      onChange={(next) => onUpdateReadingSettings({ showToc: next })}
                    />
                  </div>

                  {/* Global UI Scale (Icons & Text) */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>App UI Scale (Icons & Text)</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Scale all icons, menus, and text across the entire app (Default: 100%)</div>
                      </div>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-main)' }}>
                        {readingSettings.uiScale ?? 100}%
                      </span>
                    </div>

                    <input
                      type="range"
                      min={75}
                      max={150}
                      step={5}
                      value={readingSettings.uiScale ?? 100}
                      onChange={(e) => onUpdateReadingSettings({ uiScale: Number(e.target.value) })}
                      style={{ width: '100%', accentColor: 'var(--primary)', cursor: 'pointer' }}
                    />

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {[90, 100, 110, 125, 150].map((pct) => {
                        const isCurrent = (readingSettings.uiScale ?? 100) === pct;
                        return (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => onUpdateReadingSettings({ uiScale: pct })}
                            style={{
                              padding: '4px 10px',
                              borderRadius: 6,
                              border: isCurrent
                                ? '1px solid color-mix(in srgb, var(--text-main) 24%, transparent)'
                                : '1px solid var(--border-color)',
                              background: isCurrent
                                ? 'color-mix(in srgb, var(--text-main) 14%, var(--bg-surface-elevated))'
                                : 'transparent',
                              color: isCurrent ? 'var(--text-main)' : 'var(--text-muted)',
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              fontFamily: 'var(--font-mono)',
                              cursor: 'pointer'
                            }}
                          >
                            {pct}%
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: READER & MARKDOWN */}
            {activeTab === 'reader' && (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Reading Font Size</span>
                      <span style={{ fontSize: '0.76rem', fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>{readingSettings.fontSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={24}
                      value={readingSettings.fontSize}
                      onChange={(e) => onUpdateReadingSettings({ fontSize: Number(e.target.value) })}
                      style={{ width: '100%', accentColor: 'var(--primary)', cursor: 'pointer' }}
                    />
                  </div>

                  <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Line Height</span>
                      <span style={{ fontSize: '0.76rem', fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>{readingSettings.lineHeight.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={1.2}
                      max={2.2}
                      step={0.1}
                      value={readingSettings.lineHeight}
                      onChange={(e) => onUpdateReadingSettings({ lineHeight: Number(e.target.value) })}
                      style={{ width: '100%', accentColor: 'var(--primary)', cursor: 'pointer' }}
                    />
                  </div>

                  <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Reading Font Family</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Used in Markdown & document reading views</div>
                    </div>
                    <select
                      value={readingSettings.fontFamily}
                      onChange={(e) => onUpdateReadingSettings({ fontFamily: e.target.value })}
                      style={{
                        padding: '6px 10px',
                        borderRadius: 8,
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-surface-elevated)',
                        color: 'var(--text-main)',
                        fontSize: '0.8rem',
                        cursor: 'pointer'
                      }}
                    >
                      <option value="Inter">Inter (Sans)</option>
                      <option value="Georgia">Georgia (Serif)</option>
                      <option value="Merriweather">Merriweather</option>
                      <option value="'JetBrains Mono', monospace">JetBrains Mono</option>
                      <option value="system-ui">System Default</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                    <div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Bionic Reading</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Emphasize word prefixes for faster scanning</div>
                    </div>
                    <ToggleSwitch
                      checked={Boolean(readingSettings.bionicReading)}
                      onChange={(next) => onUpdateReadingSettings({ bionicReading: next })}
                    />
                  </div>

                  <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Speed Reader Pace</span>
                      <span style={{ fontSize: '0.76rem', fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>{readingSettings.speedReadingWpm || 300} WPM</span>
                    </div>
                    <input
                      type="range"
                      min={150}
                      max={800}
                      step={25}
                      value={readingSettings.speedReadingWpm || 300}
                      onChange={(e) => onUpdateReadingSettings({ speedReadingWpm: Number(e.target.value) })}
                      style={{ width: '100%', accentColor: 'var(--primary)', cursor: 'pointer' }}
                    />
                  </div>
                </div>
              </>
            )}

            {/* TAB 3: CODE EDITOR */}
            {activeTab === 'code' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <h4 style={{ margin: '0 0 10px', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-dim)' }}>
                    IDE Color Theme
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                    {CODE_THEMES.map((ct) => {
                      const active = codeTheme === ct.id;
                      return (
                        <button
                          key={ct.id}
                          type="button"
                          onClick={() => updateCodePref({ theme: ct.id })}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            padding: '9px 12px',
                            borderRadius: 10,
                            border: `1px solid ${active ? 'var(--primary)' : 'var(--border-color)'}`,
                            background: active ? 'rgba(99, 102, 241, 0.1)' : 'var(--bg-surface)',
                            cursor: 'pointer',
                            textAlign: 'left'
                          }}
                        >
                          <span
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: 6,
                              background: ct.ui.bg,
                              border: `2px solid ${ct.ui.accent}`,
                              flexShrink: 0
                            }}
                          />
                          <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-main)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {ct.name}
                          </span>
                          {active && <Check size={14} style={{ color: 'var(--primary)' }} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Editor Font Size</span>
                    <span style={{ fontSize: '0.76rem', fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>{codeFontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={11}
                    max={22}
                    value={codeFontSize}
                    onChange={(e) => updateCodePref({ fontSize: Number(e.target.value) })}
                    style={{ width: '100%', accentColor: 'var(--primary)', cursor: 'pointer' }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Indentation Width</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Spaces per Tab key press</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {([2, 4] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => updateCodePref({ tabSize: sz })}
                        style={{
                          padding: '5px 12px',
                          borderRadius: 8,
                          border: `1px solid ${codeTabSize === sz ? 'var(--primary)' : 'var(--border-color)'}`,
                          background: codeTabSize === sz ? 'var(--primary)' : 'transparent',
                          color: codeTabSize === sz ? '#ffffff' : 'var(--text-main)',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        {sz} Spaces
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Word Wrap</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Wrap long lines inside the code editor</div>
                  </div>
                  <ToggleSwitch checked={codeWordWrap} onChange={(next) => updateCodePref({ wordWrap: next })} />
                </div>
              </div>
            )}

            {/* TAB 4: SHORTCUTS & DATA */}
            {activeTab === 'shortcuts' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {SHORTCUT_GROUPS.map((grp) => (
                  <div key={grp.group}>
                    <h4 style={{ margin: '0 0 8px', fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-dim)' }}>
                      {grp.group}
                    </h4>
                    <div style={{ borderRadius: 12, border: '1px solid var(--border-color)', background: 'var(--bg-surface)', overflow: 'hidden' }}>
                      {grp.items.map((item, idx) => (
                        <div
                          key={item.action}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 13px',
                            borderTop: idx > 0 ? '1px solid var(--border-color)' : 'none',
                            fontSize: '0.79rem'
                          }}
                        >
                          <span style={{ color: 'var(--text-main)' }}>{item.action}</span>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {item.keys.map((k) => (
                              <kbd
                                key={k}
                                style={{
                                  padding: '2px 6px',
                                  borderRadius: 5,
                                  fontSize: '0.68rem',
                                  fontFamily: 'var(--font-mono)',
                                  background: 'var(--bg-surface-elevated)',
                                  border: '1px solid var(--border-color)',
                                  color: 'var(--text-muted)'
                                }}
                              >
                                {k}
                              </kbd>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Clear Cached File Positions</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Reset saved scroll, zoom, and PDF bookmark states</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearReadingCache}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 11px',
                      borderRadius: 8,
                      border: '1px solid rgba(244, 63, 94, 0.35)',
                      background: 'rgba(244, 63, 94, 0.1)',
                      color: 'var(--accent-rose)',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <Trash2 size={13} />
                    <span>Clear Cache</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

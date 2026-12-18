import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  FilePlus,
  X,
  FileText,
  Code,
  Video,
  FileCode,
  FileSpreadsheet,
  Sparkles
} from 'lucide-react';
import type { MainDirectory } from '../types';
import { createEmptyNotebook, serializeNotebook } from '../utils/jupyterUtils';
import { extractYouTubeVideoId, extractYouTubePlaylistId } from '../utils/youtubeUtils';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

interface CreateNoteModalProps {
  mainDir: MainDirectory;
  initialModuleName?: string;
  onClose: () => void;
  onCreate: (title: string, moduleName?: string, initialContent?: string) => void;
}

interface DetectedTypeInfo {
  ext: string;
  label: string;
  category: 'md' | 'ipynb' | 'yt' | 'csv' | 'code' | 'text';
  color: string;
  bg: string;
}

const EXTENSION_MAP: Record<string, Omit<DetectedTypeInfo, 'ext'>> = {
  md: { label: 'Markdown', category: 'md', color: '#818cf8', bg: 'rgba(129, 140, 248, 0.16)' },
  markdown: { label: 'Markdown', category: 'md', color: '#818cf8', bg: 'rgba(129, 140, 248, 0.16)' },
  mdx: { label: 'MDX', category: 'md', color: '#818cf8', bg: 'rgba(129, 140, 248, 0.16)' },
  ipynb: { label: 'Notebook', category: 'ipynb', color: '#f97316', bg: 'rgba(249, 115, 22, 0.16)' },
  yt: { label: 'YouTube Note', category: 'yt', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.16)' },
  csv: { label: 'CSV Table', category: 'csv', color: '#34d399', bg: 'rgba(52, 211, 153, 0.16)' },
  py: { label: 'Python', category: 'code', color: '#4ade80', bg: 'rgba(74, 222, 128, 0.16)' },
  ts: { label: 'TypeScript', category: 'code', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)' },
  tsx: { label: 'TSX', category: 'code', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)' },
  js: { label: 'JavaScript', category: 'code', color: '#facc15', bg: 'rgba(250, 204, 21, 0.16)' },
  jsx: { label: 'JSX', category: 'code', color: '#facc15', bg: 'rgba(250, 204, 21, 0.16)' },
  cpp: { label: 'C++', category: 'code', color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.16)' },
  cc: { label: 'C++', category: 'code', color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.16)' },
  c: { label: 'C', category: 'code', color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.16)' },
  h: { label: 'Header', category: 'code', color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.16)' },
  java: { label: 'Java', category: 'code', color: '#fb923c', bg: 'rgba(251, 146, 60, 0.16)' },
  rs: { label: 'Rust', category: 'code', color: '#fb923c', bg: 'rgba(251, 146, 60, 0.16)' },
  go: { label: 'Go', category: 'code', color: '#22d3ee', bg: 'rgba(34, 211, 238, 0.16)' },
  html: { label: 'HTML', category: 'code', color: '#f87171', bg: 'rgba(248, 113, 113, 0.16)' },
  css: { label: 'CSS', category: 'code', color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.16)' },
  json: { label: 'JSON', category: 'code', color: '#a3e635', bg: 'rgba(163, 230, 53, 0.16)' },
  sql: { label: 'SQL', category: 'code', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.16)' },
  sh: { label: 'Shell', category: 'code', color: '#4ade80', bg: 'rgba(74, 222, 128, 0.16)' },
  yaml: { label: 'YAML', category: 'code', color: '#f472b6', bg: 'rgba(244, 114, 182, 0.16)' },
  yml: { label: 'YAML', category: 'code', color: '#f472b6', bg: 'rgba(244, 114, 182, 0.16)' },
  toml: { label: 'TOML', category: 'code', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.16)' },
  xml: { label: 'XML', category: 'code', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.16)' },
  txt: { label: 'Plain Text', category: 'text', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.16)' }
};

const QUICK_EXT_CHIPS: Array<{ ext: string; label: string }> = [
  { ext: 'md', label: 'Markdown' },
  { ext: 'ipynb', label: 'Notebook' },
  { ext: 'py', label: 'Python' },
  { ext: 'ts', label: 'TypeScript' },
  { ext: 'csv', label: 'CSV' },
  { ext: 'yt', label: 'YouTube' },
  { ext: 'txt', label: 'Text' }
];

function detectFileType(rawInput: string, fallbackExt: string): DetectedTypeInfo {
  const trimmed = rawInput.trim();
  const baseName = trimmed.split('/').pop() || trimmed;
  const dotIdx = baseName.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < baseName.length - 1) {
    const ext = baseName.slice(dotIdx + 1).toLowerCase();
    const mapped = EXTENSION_MAP[ext];
    if (mapped) {
      return { ext, ...mapped };
    }
    return {
      ext,
      label: ext.toUpperCase(),
      category: 'code',
      color: '#94a3b8',
      bg: 'rgba(148, 163, 184, 0.16)'
    };
  }
  const fb = EXTENSION_MAP[fallbackExt] || EXTENSION_MAP.md;
  return { ext: fallbackExt, ...fb };
}

export const CreateNoteModal: React.FC<CreateNoteModalProps> = ({
  mainDir,
  initialModuleName,
  onClose,
  onCreate
}) => {
  const [fileName, setFileName] = useState<string>('');
  const [defaultExt, setDefaultExt] = useState<string>('md');
  const [ytLink, setYtLink] = useState<string>('');
  const targetFolder = (initialModuleName || '').replace(/^\//, '');
  const modalRef = useRef<HTMLDivElement>(null);

  useModalFocusTrap({
    isOpen: true,
    containerRef: modalRef,
    onClose,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const detected = useMemo(() => detectFileType(fileName, defaultExt), [fileName, defaultExt]);

  const hasExplicitExt = useMemo(() => {
    const base = (fileName.trim().split('/').pop() || '');
    const dotIdx = base.lastIndexOf('.');
    return dotIdx > 0 && dotIdx < base.length - 1;
  }, [fileName]);

  const handleChipClick = (ext: string) => {
    setDefaultExt(ext);
    const trimmed = fileName.trim();
    if (!trimmed) return;
    const slashIdx = trimmed.lastIndexOf('/');
    const dirPart = slashIdx >= 0 ? trimmed.slice(0, slashIdx + 1) : '';
    const basePart = slashIdx >= 0 ? trimmed.slice(slashIdx + 1) : trimmed;
    const dotIdx = basePart.lastIndexOf('.');
    const stem = dotIdx > 0 ? basePart.slice(0, dotIdx) : basePart;
    setFileName(`${dirPart}${stem}.${ext}`);
  };

  const resolvedFileAndFolder = useMemo(() => {
    const trimmed = fileName.trim();
    const parts = trimmed.split('/').filter(Boolean);
    let inlineSubdir = '';
    let base = trimmed;
    if (parts.length > 1) {
      base = parts[parts.length - 1];
      inlineSubdir = parts.slice(0, -1).join('/');
    }
    const effectiveBase = base || `untitled`;
    const finalFile = hasExplicitExt || base.includes('.')
      ? effectiveBase
      : `${effectiveBase}.${defaultExt}`;

    const combinedFolder = [targetFolder, inlineSubdir].filter(Boolean).join('/');
    return { finalFile, combinedFolder };
  }, [fileName, hasExplicitExt, defaultExt, targetFolder]);

  const previewPath = resolvedFileAndFolder.combinedFolder
    ? `/${mainDir.name}/${resolvedFileAndFolder.combinedFolder}/${resolvedFileAndFolder.finalFile}`
    : `/${mainDir.name}/${resolvedFileAndFolder.finalFile}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileName.trim()) return;

    const { finalFile, combinedFolder } = resolvedFileAndFolder;
    let initialContent: string | undefined = undefined;

    if (detected.category === 'ipynb') {
      initialContent = serializeNotebook(createEmptyNotebook(finalFile.replace(/\.ipynb$/i, '')));
    } else if (detected.category === 'yt' && ytLink.trim()) {
      const vid = extractYouTubeVideoId(ytLink.trim());
      const pid = extractYouTubePlaylistId(ytLink.trim());
      const isPl = Boolean(pid && (ytLink.includes('list=') || ytLink.includes('playlist')));
      const ytTitle = finalFile.replace(/\.yt$/i, '');
      initialContent = JSON.stringify(
        {
          type: isPl ? 'playlist' : 'video',
          videoId: vid || '',
          playlistId: pid || '',
          url: ytLink.trim(),
          title: ytTitle,
          videos: vid
            ? [
                {
                  id: `main-${vid}`,
                  videoId: vid,
                  url: `https://www.youtube.com/watch?v=${vid}`,
                  title: ytTitle
                }
              ]
            : [],
          notes: '',
          bookmarks: []
        },
        null,
        2
      );
    } else if (detected.category === 'csv') {
      initialContent = 'Column 1,Column 2,Column 3\n';
    }

    onCreate(finalFile, combinedFolder || undefined, initialContent);
  };

  const renderTypeIcon = () => {
    if (detected.category === 'ipynb') return <FileCode size={14} style={{ color: detected.color }} />;
    if (detected.category === 'yt') return <Video size={14} style={{ color: detected.color }} />;
    if (detected.category === 'csv') return <FileSpreadsheet size={14} style={{ color: detected.color }} />;
    if (detected.category === 'code') return <Code size={14} style={{ color: detected.color }} />;
    return <FileText size={14} style={{ color: detected.color }} />;
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div ref={modalRef} className="modern-create-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modern-create-header">
          <div className="modern-create-title">
            <FilePlus size={15} style={{ color: 'var(--primary)' }} />
            <span>New File</span>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} style={{ width: 26, height: 26 }}>
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modern-create-body">
            {/* Smart Auto-Detect Filename Input */}
            <div className="modern-create-input-wrap">
              {renderTypeIcon()}
              <input
                type="text"
                className="modern-create-input"
                placeholder={`Type filename with extension (e.g. notes.md, app.py, data.csv)...`}
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                autoFocus
                required
              />
              <span
                className="modern-type-badge"
                style={{ color: detected.color, background: detected.bg }}
                title={hasExplicitExt ? 'Auto-detected from extension' : 'Default file type'}
              >
                <Sparkles size={10} />
                {detected.label} · .{detected.ext}
              </span>
            </div>

            {/* Quick Type Chips */}
            <div className="modern-chip-row">
              {QUICK_EXT_CHIPS.map((chip) => {
                const isActive = detected.ext === chip.ext;
                return (
                  <button
                    key={chip.ext}
                    type="button"
                    className={`modern-chip${isActive ? ' active' : ''}`}
                    onClick={() => handleChipClick(chip.ext)}
                  >
                    <span>{chip.label}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', opacity: 0.7 }}>.{chip.ext}</span>
                  </button>
                );
              })}
            </div>

            {/* Contextual YouTube URL Input */}
            {detected.category === 'yt' && (
              <div className="modern-create-input-wrap" style={{ padding: '6px 10px' }}>
                <Video size={14} style={{ color: '#ef4444', flexShrink: 0 }} />
                <input
                  type="text"
                  className="modern-create-input"
                  style={{ fontSize: '0.8rem' }}
                  placeholder="Optional: Paste YouTube video or playlist URL..."
                  value={ytLink}
                  onChange={(e) => setYtLink(e.target.value)}
                />
              </div>
            )}

            {/* Live Auto-Selected Path Preview */}
            <div className="modern-path-bar" title={previewPath}>
              <span>Location:</span>
              <span style={{ color: 'var(--text-muted)' }}>{previewPath}</span>
            </div>
          </div>

          <div className="modern-create-footer">
            <span className="modern-kbd-hint">Enter to create · Esc to cancel</span>
            <div className="modern-footer-actions">
              <button type="button" className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.78rem' }} onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" style={{ padding: '6px 14px', fontSize: '0.78rem' }}>
                Create
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

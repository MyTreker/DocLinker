import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  X,
  FileText,
  BookOpen,
  File,
  FileSpreadsheet,
  FileCode,
  Image as ImageIcon,
  Video as VideoIcon,
  Plus,
  ChevronRight,
  Clock
} from 'lucide-react';
import type { FileItem } from '../types';
import { CodeFileBadge } from './CodeFileBadge';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

interface QuickSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  files: FileItem[];
  openTabs?: FileItem[];
  recentFiles?: FileItem[];
  activeFile?: FileItem | null;
  onSelectFile: (file: FileItem) => void;
  onCreateNewNote: () => void;
}

type CategoryFilter = 'all' | 'md' | 'code' | 'pdf' | 'docs' | 'image' | 'ipynb';

const FILTER_CHIPS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'md', label: 'Notes' },
  { id: 'code', label: 'Code' },
  { id: 'pdf', label: 'PDF' },
  { id: 'docs', label: 'Docs & PPT' },
  { id: 'ipynb', label: 'Notebooks' },
  { id: 'image', label: 'Images' }
];

function matchesCategory(file: FileItem, cat: CategoryFilter): boolean {
  if (cat === 'all') return true;
  const ext = (file.extension || file.name.split('.').pop() || '').toLowerCase();
  if (cat === 'md') return file.type === 'md' || ext === 'md' || ext === 'markdown';
  if (cat === 'pdf') return file.type === 'pdf' || ext === 'pdf';
  if (cat === 'ipynb') return file.type === 'ipynb' || ext === 'ipynb';
  if (cat === 'image') return file.type === 'image' || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext);
  if (cat === 'docs') return file.type === 'docx' || file.type === 'pptx' || file.type === 'xlsx' || file.type === 'csv' || ['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'csv'].includes(ext);
  if (cat === 'code') return file.type === 'code' || ['py', 'js', 'ts', 'tsx', 'jsx', 'cpp', 'c', 'h', 'java', 'rs', 'go', 'html', 'css', 'json', 'sql', 'sh'].includes(ext);
  return true;
}

function fuzzyScore(text: string, query: string): number {
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  const subIdx = t.indexOf(q);
  if (subIdx >= 0) return 60 - Math.min(20, subIdx);

  // Fuzzy subsequence check
  let qi = 0;
  let consecutive = 0;
  let bestConsecutive = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      qi++;
      consecutive++;
      if (consecutive > bestConsecutive) bestConsecutive = consecutive;
    } else {
      consecutive = 0;
    }
  }
  return qi === q.length ? 20 + bestConsecutive * 3 : -1;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  isOpen,
  onClose,
  files,
  openTabs = [],
  recentFiles = [],
  activeFile,
  onSelectFile,
  onCreateNewNote
}) => {
  const [query, setQuery] = useState<string>('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useModalFocusTrap({
    isOpen,
    containerRef: modalRef,
    initialFocusRef: inputRef,
  });

  const allFlattenedFiles = useMemo(() => {
    const flatten = (items: FileItem[]): FileItem[] => {
      let result: FileItem[] = [];
      for (const item of items) {
        if (item.type !== 'folder') result.push(item);
        if (item.children && item.children.length > 0) {
          result = result.concat(flatten(item.children));
        }
      }
      return result;
    };
    return flatten(files);
  }, [files]);

  const fileIndexMap = useMemo(() => {
    const map = new Map<string, FileItem>();
    for (const f of allFlattenedFiles) {
      map.set(f.fullPath || f.path || f.id, f);
    }
    return map;
  }, [allFlattenedFiles]);

  // Valid recent files that exist in current vault
  const validRecents = useMemo(() => {
    const list: FileItem[] = [];
    for (const rf of recentFiles) {
      const k = rf.fullPath || rf.path || rf.id;
      const live = fileIndexMap.get(k);
      if (live && matchesCategory(live, category)) {
        list.push(live);
      }
    }
    return list;
  }, [recentFiles, fileIndexMap, category]);

  const isSearching = query.trim().length > 0 || category !== 'all';

  // Ranked search results when typing or filtering by category
  const displayedFiles = useMemo(() => {
    if (!isSearching) {
      return validRecents;
    }

    const q = query.trim();
    const openTabSet = new Set(openTabs.map((t) => t.fullPath || t.path || t.id));
    const activePath = activeFile ? (activeFile.fullPath || activeFile.path || activeFile.id) : null;

    const scored: Array<{ file: FileItem; score: number }> = [];
    for (const f of allFlattenedFiles) {
      if (!matchesCategory(f, category)) continue;
      if (!q) {
        scored.push({ file: f, score: 10 });
        continue;
      }
      const nameScore = fuzzyScore(f.name, q);
      const pathScore = f.path ? fuzzyScore(f.path, q) * 0.6 : -1;
      const best = Math.max(nameScore, pathScore);
      if (best > 0) {
        const key = f.fullPath || f.path || f.id;
        const boost = (key === activePath ? 15 : 0) + (openTabSet.has(key) ? 8 : 0);
        scored.push({ file: f, score: best + boost });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 40).map((s) => s.file);
  }, [isSearching, validRecents, query, category, allFlattenedFiles, openTabs, activeFile]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setCategory('all');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, category]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const totalItems = 1 + displayedFiles.length;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % totalItems);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + totalItems) % totalItems);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (selectedIndex === 0) {
          onClose();
          onCreateNewNote();
        } else if (displayedFiles[selectedIndex - 1]) {
          onSelectFile(displayedFiles[selectedIndex - 1]);
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, displayedFiles, onClose, onSelectFile, onCreateNewNote]);

  if (!isOpen) return null;

  const getFileIcon = (type?: string, name?: string) => {
    const ext = (name ? name.split('.').pop() || '' : '').toLowerCase();
    if (type === 'ipynb' || ext === 'ipynb') return <FileCode size={15} style={{ color: '#f97316' }} />;
    if (type === 'md' || ext === 'md') return <FileText size={15} style={{ color: '#818cf8' }} />;
    if (type === 'pdf' || ext === 'pdf') return <BookOpen size={15} style={{ color: '#fb7185' }} />;
    if (type === 'docx' || type === 'pptx' || ['doc', 'docx', 'ppt', 'pptx'].includes(ext)) return <File size={15} style={{ color: '#38bdf8' }} />;
    if (type === 'code') return <CodeFileBadge fileName={name || ''} extension={ext} size={15} />;
    if (type === 'csv' || type === 'xlsx' || ['csv', 'tsv', 'xlsx', 'xlsm', 'xlsb', 'xls', 'ods'].includes(ext)) return <FileSpreadsheet size={15} style={{ color: '#34d399' }} />;
    if (type === 'image') return <ImageIcon size={15} style={{ color: '#f59e0b' }} />;
    if (type === 'video') return <VideoIcon size={15} style={{ color: '#c084fc' }} />;
    return <FileText size={15} style={{ color: 'var(--primary)' }} />;
  };

  const openTabSet = new Set(openTabs.map((t) => t.fullPath || t.path || t.id));
  const activeKey = activeFile ? (activeFile.fullPath || activeFile.path || activeFile.id) : null;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.58)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '11vh',
        zIndex: 99999
      }}
    >
      <div
        ref={modalRef}
        className="modern-create-modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 560, width: '92%' }}
      >
        {/* Search Input */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid var(--border-color)', gap: 10 }}>
          <Search size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files by name, path, or extension..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-main)',
              fontSize: '0.92rem'
            }}
          />
          {query && (
            <button type="button" className="btn-icon" onClick={() => setQuery('')} style={{ width: 22, height: 22 }}>
              <X size={13} />
            </button>
          )}
          <kbd style={{ fontSize: '0.66rem', color: 'var(--text-dim)', background: 'var(--bg-surface)', padding: '2px 6px', borderRadius: 5, border: '1px solid var(--border-color)', fontFamily: 'var(--font-mono)' }}>
            ESC
          </kbd>
        </div>

        {/* Category Filter Chips */}
        <div className="modern-chip-row" style={{ padding: '8px 14px', borderBottom: '1px solid var(--border-color)' }}>
          {FILTER_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className={`modern-chip${category === chip.id ? ' active' : ''}`}
              onClick={() => setCategory(chip.id)}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Results */}
        <div style={{ maxHeight: 380, overflowY: 'auto', padding: '6px 8px' }}>
          {/* Quick Create Action */}
          <div
            onClick={() => {
              onClose();
              onCreateNewNote();
            }}
            onMouseEnter={() => setSelectedIndex(0)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 10px',
              borderRadius: 9,
              cursor: 'pointer',
              background: selectedIndex === 0 ? 'rgba(99, 102, 241, 0.14)' : 'transparent',
              marginBottom: 4
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Plus size={15} style={{ color: 'var(--primary)' }} />
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>Create New File</span>
            </div>
            <span style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>Ctrl+N</span>
          </div>

          <div className="minimal-menu-divider" />

          {/* Section Heading */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 10px 4px', fontSize: '0.67rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-dim)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              {!isSearching && <Clock size={11} />}
              {isSearching ? 'Search Results' : 'Recently Opened'}
            </span>
            {isSearching && <span>{displayedFiles.length} found</span>}
          </div>

          {/* Empty State: Explicitly show None when no recent files */}
          {displayedFiles.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 14px', color: 'var(--text-dim)', fontSize: '0.8rem' }}>
              {isSearching ? 'No matching files found.' : 'None'}
            </div>
          ) : (
            displayedFiles.map((file, idx) => {
              const itemIndex = idx + 1;
              const isSelected = selectedIndex === itemIndex;
              const k = file.fullPath || file.path || file.id;
              const isCurrent = k === activeKey;
              const isOpen = openTabSet.has(k);

              return (
                <div
                  key={k}
                  onClick={() => {
                    onSelectFile(file);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(itemIndex)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '7px 10px',
                    borderRadius: 9,
                    cursor: 'pointer',
                    background: isSelected ? 'var(--bg-surface-hover)' : 'transparent',
                    gap: 10
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                    {getFileIcon(file.type, file.name)}
                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {file.name}
                        </span>
                        {isCurrent && (
                          <span style={{ fontSize: '0.6rem', fontWeight: 700, padding: '1px 5px', borderRadius: 4, background: 'rgba(99, 102, 241, 0.2)', color: 'var(--primary)' }}>
                            Active
                          </span>
                        )}
                        {!isCurrent && isOpen && (
                          <span style={{ fontSize: '0.6rem', fontWeight: 700, padding: '1px 5px', borderRadius: 4, background: 'rgba(74, 222, 128, 0.16)', color: '#4ade80' }}>
                            Open
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: '0.69rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {file.path || 'Root'}
                      </span>
                    </div>
                  </div>
                  <ChevronRight size={13} style={{ color: 'var(--text-dim)', flexShrink: 0, opacity: isSelected ? 1 : 0.35 }} />
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hint */}
        <div className="modern-create-footer" style={{ padding: '8px 16px' }}>
          <span className="modern-kbd-hint">↑↓ Navigate · Enter to Open · Esc to Close</span>
          <span className="modern-kbd-hint">{allFlattenedFiles.length} files</span>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import type { PointerEvent } from 'react';
import { 
  FileText, 
  BookOpen, 
  File, 
  Code, 
  FileSpreadsheet, 
  Image as ImageIcon, 
  Video as VideoIcon, 
  Music as MusicIcon,
  X, 
  Plus,
  LayoutDashboard,
  Columns,
  Square,
  Pin,
  Copy,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Search,
  CopyCheck,
  FileCode
} from 'lucide-react';
import type { FileItem, SplitLayoutMode } from '../types';

interface TabBarProps {
  openTabs: FileItem[];
  activeFile: FileItem | null;
  onSelectTab: (file: FileItem) => void;
  onCloseTab: (fileId: string, e?: React.MouseEvent) => void;
  onCloseOthers?: (fileId: string) => void;
  onCloseToRight?: (fileId: string) => void;
  onCloseAllTabs?: () => void;
  onDuplicateTab?: (file: FileItem) => void;
  onTogglePinTab?: (fileId: string) => void;
  onGoToDashboard: () => void;
  isDashboardActive: boolean;
  onNewNoteClick: () => void;
  onReorderTabs?: (reorderedTabs: FileItem[]) => void;
  splitCount?: SplitLayoutMode;
  onChangeSplitCount?: (count: SplitLayoutMode) => void;
}

interface ContextMenuState {
  x: number;
  y: number;
  clickX: number;
  clickY: number;
  file: FileItem;
}

const ESTIMATED_TAB_WIDTH = 180;

export const TabBar: React.FC<TabBarProps> = ({
  openTabs,
  activeFile,
  onSelectTab,
  onCloseTab,
  onCloseOthers,
  onCloseToRight,
  onCloseAllTabs,
  onDuplicateTab,
  onTogglePinTab,
  onGoToDashboard,
  isDashboardActive,
  onNewNoteClick,
  onReorderTabs,
  splitCount = 1,
  onChangeSplitCount
}) => {
  // 60 FPS Chrome Pointer-Event Dragging Physics State
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [dragDeltaX, setDragDeltaX] = useState<number>(0);
  const [targetIdx, setTargetIdx] = useState<number | null>(null);

  // Context Menu & Quick Tab Switcher State
  const menuRef = useRef<HTMLDivElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [copiedPath, setCopiedPath] = useState<boolean>(false);
  const [showTabSwitcher, setShowTabSwitcher] = useState<boolean>(false);
  const [tabFilter, setTabFilter] = useState<string>('');

  const startMouseXRef = useRef<number>(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLDivElement>(null);

  // Close context menu / tab switcher on outside click or Esc key
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (contextMenu && !target.closest('.tab-context-menu')) {
        setContextMenu(null);
      }
      if (showTabSwitcher && switcherRef.current && !switcherRef.current.contains(target)) {
        setShowTabSwitcher(false);
        setTabFilter('');
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
        setShowTabSwitcher(false);
        setTabFilter('');
      }
    };
    window.addEventListener('click', handleOutside);
    window.addEventListener('contextmenu', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('click', handleOutside);
      window.removeEventListener('contextmenu', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [contextMenu, showTabSwitcher]);

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el || !contextMenu) return;
    const rect = el.getBoundingClientRect();
    const pad = 8;
    let nextX = contextMenu.clickX;
    let nextY = contextMenu.clickY;
    if (nextX + rect.width > window.innerWidth - pad) {
      nextX = Math.max(pad, contextMenu.clickX - rect.width);
    }
    if (nextY + rect.height > window.innerHeight - pad) {
      nextY = Math.max(pad, contextMenu.clickY - rect.height);
    }
    el.style.left = `${nextX}px`;
    el.style.top = `${nextY}px`;
    el.style.transformOrigin = `${contextMenu.clickX - nextX}px ${contextMenu.clickY - nextY}px`;
  }, [contextMenu]);

  const getFileIcon = (type?: string, name?: string) => {
    const ext = (name ? (name.split('.').pop() || '') : '').toLowerCase();
    if (type === 'yt' || ext === 'yt' || (name && name.toLowerCase().endsWith('.yt'))) {
      return <VideoIcon size={14} style={{ color: '#ef4444' }} />;
    }
    if (type === 'ipynb' || ext === 'ipynb' || (name && name.toLowerCase().endsWith('.ipynb'))) return <FileCode size={14} style={{ color: '#f97316' }} />;
    if (type === 'md' || ext === 'md' || ext === 'markdown') return <FileText size={14} style={{ color: '#818cf8' }} />;
    if (type === 'pdf' || ext === 'pdf') return <BookOpen size={14} style={{ color: '#fb7185' }} />;
    if (type === 'pptx' || ['pptx', 'ppt'].includes(ext)) return <File size={14} style={{ color: '#f97316' }} />;
    if (type === 'docx' || ['docx', 'doc'].includes(ext)) return <File size={14} style={{ color: '#38bdf8' }} />;
    if (type === 'code') return <Code size={14} style={{ color: '#4ade80' }} />;
    if (type === 'csv' || ext === 'csv') return <FileSpreadsheet size={14} style={{ color: '#34d399' }} />;
    if (type === 'image' || ['png', 'jpg', 'jpeg', 'svg', 'webp', 'gif'].includes(ext)) return <ImageIcon size={14} style={{ color: '#f59e0b' }} />;
    if (type === 'video' || ['mp4', 'webm', 'mov'].includes(ext)) return <VideoIcon size={14} style={{ color: '#c084fc' }} />;
    if (type === 'audio' || ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'wma', 'weba'].includes(ext)) return <MusicIcon size={14} style={{ color: '#ec4899' }} />;
    return <FileText size={14} style={{ color: 'var(--primary)' }} />;
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>, idx: number, file: FileItem) => {
    if (e.button !== 0) return; // Only capture primary left mouse button
    if ((e.target as HTMLElement).closest('.tab-close-btn')) return;

    onSelectTab(file);

    const target = e.currentTarget as HTMLElement;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {}

    startMouseXRef.current = e.clientX;
    setDraggingIdx(idx);
    setTargetIdx(idx);
    setDragDeltaX(0);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (draggingIdx === null) return;

    const deltaX = e.clientX - startMouseXRef.current;
    setDragDeltaX(deltaX);

    const rawTargetIdx = draggingIdx + Math.round(deltaX / ESTIMATED_TAB_WIDTH);
    const clampedTargetIdx = Math.max(0, Math.min(openTabs.length - 1, rawTargetIdx));

    if (clampedTargetIdx !== targetIdx) {
      setTargetIdx(clampedTargetIdx);
    }
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (draggingIdx === null) return;

    const target = e.currentTarget as HTMLElement;
    try {
      target.releasePointerCapture(e.pointerId);
    } catch (err) {}

    if (targetIdx !== null && draggingIdx !== targetIdx && onReorderTabs) {
      const updated = [...openTabs];
      const [movedTab] = updated.splice(draggingIdx, 1);
      updated.splice(targetIdx, 0, movedTab);
      onReorderTabs(updated);
    }

    setDraggingIdx(null);
    setTargetIdx(null);
    setDragDeltaX(0);
  };

  const handleContextMenu = (e: React.MouseEvent, file: FileItem) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      clickX: e.clientX,
      clickY: e.clientY,
      file
    });
  };

  const activeTabKey = activeFile ? (activeFile.tabId || activeFile.id) : null;

  useEffect(() => {
    if (activeTabRef.current) {
      activeTabRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }, [activeTabKey]);

  // Partition tabs into Pinned vs Standard tabs
  const pinnedTabs = openTabs.filter(t => t.isPinned);
  const standardTabs = openTabs.filter(t => !t.isPinned);

  const stepTab = (dir: -1 | 1) => {
    if (openTabs.length === 0) return;
    const currentIdx = openTabs.findIndex(t => (t.tabId || t.id) === activeTabKey);
    if (isDashboardActive || currentIdx < 0) {
      onSelectTab(openTabs[dir === -1 ? openTabs.length - 1 : 0]);
    } else {
      const nextIdx = (currentIdx + dir + openTabs.length) % openTabs.length;
      onSelectTab(openTabs[nextIdx]);
    }
  };

  return (
    <div className="browser-tab-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative' }}>
      
      {/* Main Tab Container (supports horizontal mouse-wheel scrolling) */}
      <div
        className="tab-scroll-container"
        ref={scrollContainerRef}
        onWheel={(e) => {
          if (scrollContainerRef.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            scrollContainerRef.current.scrollLeft += e.deltaY;
          }
        }}
        style={{ flex: 1, display: 'flex', alignItems: 'center', overflowX: 'auto' }}
      >
        
        {/* Fixed Dashboard Tab */}
        <button
          className={`app-tab dashboard-tab ${isDashboardActive ? 'active' : ''}`}
          onClick={onGoToDashboard}
          title="Vault Overview & Knowledge Galaxy"
        >
          <LayoutDashboard size={14} style={{ color: isDashboardActive ? 'var(--primary)' : 'var(--text-muted)' }} />
          <span className="tab-title">Dashboard</span>
        </button>

        {/* Pinned Compact Tabs */}
        {pinnedTabs.map((file) => {
          const tabKey = file.tabId || file.id;
          const isActive = !isDashboardActive && (activeFile?.tabId === file.tabId || activeTabKey === (file.tabId || file.id));
          return (
            <button
              key={tabKey}
              onClick={() => onSelectTab(file)}
              onContextMenu={(e) => handleContextMenu(e, file)}
              className={`app-tab pinned-tab ${isActive ? 'active' : ''} ${(contextMenu?.file.tabId || contextMenu?.file.id) === (file.tabId || file.id) ? 'context-target' : ''}`}
              title={`Pinned: ${file.name} (${file.fullPath || file.path})`}
              style={{
                padding: '0 10px',
                minWidth: 36,
                maxWidth: 42,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative'
              }}
            >
              <Pin size={11} style={{ position: 'absolute', top: 2, right: 2, color: 'var(--primary)', opacity: 0.8 }} />
              <span className="tab-icon">{getFileIcon(file.type, file.name)}</span>
            </button>
          );
        })}

        {pinnedTabs.length > 0 && (
          <div style={{ width: 1, height: 18, background: 'var(--border-color)', margin: '0 6px' }} />
        )}

        {/* Standard Open Tabs with Chrome Drag Physics */}
        {standardTabs.map((file, idx) => {
          const tabKey = file.tabId || `${file.id}_${idx}`;
          const isActive = !isDashboardActive && (
            activeFile?.tabId 
              ? file.tabId === activeFile.tabId 
              : activeTabKey === (file.tabId || file.id)
          );
          const isDragging = idx === draggingIdx;

          let shiftX = 0;
          if (!isDragging && draggingIdx !== null && targetIdx !== null) {
            if (draggingIdx < targetIdx && idx > draggingIdx && idx <= targetIdx) {
              shiftX = -ESTIMATED_TAB_WIDTH;
            } else if (draggingIdx > targetIdx && idx < draggingIdx && idx >= targetIdx) {
              shiftX = ESTIMATED_TAB_WIDTH;
            }
          }

          const translateX = isDragging ? dragDeltaX : shiftX;

          // Disambiguate tabs with identical filenames
          const duplicateNameCount = openTabs.filter(t => t.name === file.name).length;
          const parentFolder = (file.path && file.path.includes('/'))
            ? file.path.split('/').filter(Boolean).slice(-2, -1)[0] || ''
            : (file.moduleName || '');

          const displayTitle = (duplicateNameCount > 1 && parentFolder)
            ? `${file.name} (${parentFolder})`
            : file.name;
          const fullPathTooltip = file.fullPath || file.path || file.name;

          return (
            <div
              key={tabKey}
              ref={isActive ? activeTabRef : null}
              onPointerDown={(e) => handlePointerDown(e, idx, file)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  e.stopPropagation();
                  onCloseTab(file.tabId || file.id);
                }
              }}
              onContextMenu={(e) => handleContextMenu(e, file)}
              className={`app-tab ${isActive ? 'active' : ''} ${(contextMenu?.file.tabId || contextMenu?.file.id) === (file.tabId || file.id) ? 'context-target' : ''}`}
              title={`Right-click for options • ${fullPathTooltip}`}
              style={{ 
                cursor: 'pointer',
                transform: translateX ? `translateX(${translateX}px)` : undefined,
                transition: isDragging
                  ? 'none'
                  : draggingIdx !== null
                  ? 'transform 0.12s ease'
                  : undefined,
                zIndex: isDragging ? 100 : 1,
                boxShadow: isDragging ? '0 4px 16px rgba(0,0,0,0.4)' : undefined,
                background: isDragging ? 'var(--bg-surface-elevated)' : undefined,
                userSelect: 'none',
                touchAction: 'none'
              }}
            >
              {file.isDirty && (
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--primary)', marginRight: 4 }} title="Unsaved changes" />
              )}
              <span className="tab-icon">{getFileIcon(file.type, file.name)}</span>
              <span className="tab-title" title={fullPathTooltip}>{displayTitle}</span>
              <button
                className="tab-close-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(file.tabId || file.id, e);
                }}
                onPointerDown={(e) => e.stopPropagation()}
                title="Close Tab (Ctrl+W)"
              >
                <X size={12} />
              </button>
            </div>
          );
        })}

        {/* New Tab / Search Quick Action Button */}
        <button
          className="new-tab-btn"
          onClick={onNewNoteClick}
          title="Quick Vault Search / New Note (Ctrl+P / +)"
        >
          <Plus size={15} />
        </button>
      </div>

      {/* Tab Control Actions (Right Side) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, paddingRight: 8, flexShrink: 0 }}>

        {/* Prev / Next Tab Navigation */}
        {openTabs.length > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <button
              type="button"
              className="btn-icon"
              onClick={() => stepTab(-1)}
              style={{ width: 22, height: 22 }}
              title="Previous Tab (Ctrl+Shift+Tab / Ctrl+PageUp)"
            >
              <ChevronLeft size={13} />
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={() => stepTab(1)}
              style={{ width: 22, height: 22 }}
              title="Next Tab (Ctrl+Tab / Ctrl+PageDown)"
            >
              <ChevronRight size={13} />
            </button>
          </div>
        )}

        {/* Quick Open-Tabs Switcher Dropdown */}
        {openTabs.length > 0 && (
          <div ref={switcherRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className="close-all-tabs-btn"
              onClick={() => setShowTabSwitcher(prev => !prev)}
              title="Switch Open Tab"
              style={{ gap: 4, padding: '2px 7px' }}
            >
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>{openTabs.length}</span>
              <ChevronDown size={11} />
            </button>

            {showTabSwitcher && (
              <div
                className="minimal-context-menu"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  width: 248,
                  maxHeight: 320,
                  zIndex: 99999
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 7px', borderBottom: '1px solid var(--border-color)', marginBottom: 4 }}>
                  <Search size={12} style={{ color: 'var(--text-dim)' }} />
                  <input
                    type="text"
                    placeholder="Filter open tabs..."
                    value={tabFilter}
                    onChange={(e) => setTabFilter(e.target.value)}
                    autoFocus
                    style={{
                      flex: 1,
                      border: 'none',
                      outline: 'none',
                      background: 'transparent',
                      color: 'var(--text-main)',
                      fontSize: '0.74rem'
                    }}
                  />
                </div>
                <div style={{ overflowY: 'auto', maxHeight: 260, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <button
                    type="button"
                    className={`minimal-menu-item${isDashboardActive ? ' accent' : ''}`}
                    onClick={() => {
                      onGoToDashboard();
                      setShowTabSwitcher(false);
                      setTabFilter('');
                    }}
                  >
                    <LayoutDashboard size={12} />
                    <span className="menu-label">Dashboard</span>
                    {isDashboardActive && <Check size={12} />}
                  </button>
                  <div className="minimal-menu-divider" />
                  {openTabs
                    .filter(t => !tabFilter.trim() || t.name.toLowerCase().includes(tabFilter.toLowerCase()))
                    .map((t) => {
                      const k = t.tabId || t.id;
                      const current = !isDashboardActive && activeTabKey === k;
                      return (
                        <div
                          key={k}
                          className={`minimal-menu-item${current ? ' accent' : ''}`}
                          onClick={() => {
                            onSelectTab(t);
                            setShowTabSwitcher(false);
                            setTabFilter('');
                          }}
                        >
                          {getFileIcon(t.type, t.name)}
                          <span className="menu-label">{t.name}</span>
                          {current && <Check size={12} />}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCloseTab(k, e);
                            }}
                            style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: 2, display: 'flex' }}
                            title="Close Tab"
                          >
                            <X size={11} />
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}
        
        {/* Clean Close All Tabs Action Button */}
        {onCloseAllTabs && openTabs.length > 0 && (
          <button
            className="close-all-tabs-btn"
            onClick={onCloseAllTabs}
            title="Close All Open Tabs"
          >
            <X size={12} />
            <span>Close All</span>
          </button>
        )}

        {/* Split View Mode Controls */}
        {onChangeSplitCount && (
          <div 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: 2, 
              background: 'var(--bg-surface-elevated)', 
              padding: 2, 
              borderRadius: 'var(--radius-md)', 
              border: '1px solid var(--border-color)',
              marginLeft: 4
            }}
          >
            <button
              className={`btn-icon ${(splitCount === 1 || splitCount === 'single') ? 'active' : ''}`}
              onClick={() => onChangeSplitCount('single')}
              style={{ width: 24, height: 24, color: (splitCount === 1 || splitCount === 'single') ? 'var(--primary)' : 'var(--text-muted)' }}
              title="Single Main Screen (1 Pane)"
            >
              <Square size={13} />
            </button>

            <button
              className={`btn-icon ${(splitCount === 2 || splitCount === 'row') ? 'active' : ''}`}
              onClick={() => onChangeSplitCount('row')}
              style={{ 
                width: 24, 
                height: 24, 
                color: (splitCount === 2 || splitCount === 'row') ? 'var(--primary)' : 'var(--text-muted)'
              }}
              title="Dual Split Screen (2 Panes: Side-by-Side)"
            >
              <Columns size={13} />
            </button>
          </div>
        )}
      </div>

      {/* ────────────────── MINIMAL TAB CONTEXT MENU OVERLAY ────────────────── */}
      {contextMenu && createPortal(
        <div
          ref={menuRef}
          className="tab-context-menu minimal-context-menu"
          style={{
            top: contextMenu.y,
            left: contextMenu.x,
            minWidth: 160,
            transformOrigin: '0px 0px'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close Tab */}
          <button
            className="minimal-menu-item destructive"
            onClick={(e) => {
              onCloseTab(contextMenu.file.tabId || contextMenu.file.id, e);
              setContextMenu(null);
            }}
          >
            <X size={14} />
            <span className="menu-label">Close Tab</span>
            <span className="menu-shortcut">Ctrl+W</span>
          </button>

          {/* Close Other Tabs */}
          {openTabs.length > 1 && onCloseOthers && (
            <button
              className="minimal-menu-item"
              onClick={() => {
                onCloseOthers(contextMenu.file.tabId || contextMenu.file.id);
                setContextMenu(null);
              }}
            >
              <Square size={14} />
              <span className="menu-label">Close Other Tabs</span>
            </button>
          )}

          {/* Close Tabs to the Right */}
          {onCloseToRight && (
            <button
              className="minimal-menu-item"
              onClick={() => {
                onCloseToRight(contextMenu.file.tabId || contextMenu.file.id);
                setContextMenu(null);
              }}
            >
              <ChevronRight size={14} />
              <span className="menu-label">Close Tabs to Right</span>
            </button>
          )}

          <div className="minimal-menu-divider" />

          {/* Pin / Unpin Tab */}
          {onTogglePinTab && (
            <button
              className={`minimal-menu-item${contextMenu.file.isPinned ? ' accent' : ''}`}
              onClick={() => {
                onTogglePinTab(contextMenu.file.tabId || contextMenu.file.id);
                setContextMenu(null);
              }}
            >
              <Pin size={14} />
              <span className="menu-label">{contextMenu.file.isPinned ? 'Unpin Tab' : 'Pin Tab'}</span>
            </button>
          )}

          {/* Duplicate Tab */}
          {onDuplicateTab && (
            <button
              className="minimal-menu-item"
              onClick={() => {
                onDuplicateTab(contextMenu.file);
                setContextMenu(null);
              }}
            >
              <Copy size={14} />
              <span className="menu-label">Duplicate Tab</span>
              <span className="menu-shortcut">Ctrl+D</span>
            </button>
          )}

          {/* Open in Secondary Pane */}
          {onChangeSplitCount && (
            <button
              className="minimal-menu-item"
              onClick={() => {
                onSelectTab(contextMenu.file);
                onChangeSplitCount(2);
                setContextMenu(null);
              }}
            >
              <Columns size={14} />
              <span className="menu-label">Open in Dual Split Pane</span>
            </button>
          )}

          {/* Select Active Tab */}
          <button
            className="minimal-menu-item"
            onClick={() => {
              onSelectTab(contextMenu.file);
              setContextMenu(null);
            }}
          >
            <LayoutDashboard size={14} />
            <span className="menu-label">Focus Active Tab</span>
          </button>

          <div className="minimal-menu-divider" />

          {/* Copy File Path */}
          <button
            className="minimal-menu-item"
            onClick={() => {
              const targetPath = contextMenu.file.fullPath || contextMenu.file.path || contextMenu.file.name;
              navigator.clipboard.writeText(targetPath);
              setCopiedPath(true);
              setTimeout(() => {
                setCopiedPath(false);
                setContextMenu(null);
              }, 1000);
            }}
          >
            {copiedPath ? <CopyCheck size={14} style={{ color: '#4ade80' }} /> : <Copy size={14} />}
            <span className="menu-label">{copiedPath ? 'Path Copied!' : 'Copy File Path'}</span>
          </button>
        </div>,
        document.body
      )}
    </div>
  );
};

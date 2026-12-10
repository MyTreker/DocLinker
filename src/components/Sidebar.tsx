import React, { useState, useMemo, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  Folder, 
  FolderOpen, 
  FileText, 
  File, 
  BookOpen, 
  Search, 
  Plus, 
  Star, 
  ChevronRight, 
  ChevronDown,
  Image as ImageIcon,
  Video as VideoIcon,
  Music as MusicIcon,
  Code as CodeIcon,
  FileSpreadsheet,
  X,
  FolderPlus,
  Trash2,
  AlertTriangle,
  Edit3,
  Presentation,
  Copy,
  Scissors,
  Clipboard,
  ExternalLink,
  Maximize2,
  FileCode,
  PanelLeftOpen,
  PanelLeftClose,
  Check,
  FilePlus,
  ListFilter,
  ChevronsDownUp,
  Library
} from 'lucide-react';
import type { FileItem, MainDirectory } from '../types';
import { getGlobalSession, saveGlobalSession } from '../utils/stateMemory';

interface SidebarProps {
  mainDir: MainDirectory;
  activeFile: FileItem | null;
  onSelectFile: (file: FileItem) => void;
  onSelectMainDirectory: (switchPath?: string) => void;
  onRemoveVault: (vaultPath: string) => Promise<void>;
  onCreateNewNote: (folderPath?: string) => void;
  onCreateNewFolder: (parentFolderPath?: string) => void;
  onCopyItem?: (item: FileItem, targetFolderPath?: string) => Promise<void>;
  onMoveItem?: (item: FileItem, targetFolderPath?: string) => Promise<void>;
  onToggleFavorite: (fileId: string) => void;
  onDeleteItem: (item: FileItem) => void;
  onRenameItem: (item: FileItem, newName: string) => void;
  onOpenInNewTab?: (file: FileItem) => void;
  selectedFilter: string;
  setSelectedFilter: (filter: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  hideDotFolders?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mainDir,
  activeFile,
  onSelectFile,
  onSelectMainDirectory,
  onRemoveVault,
  onCreateNewNote,
  onCreateNewFolder,
  onCopyItem,
  onMoveItem,
  onToggleFavorite,
  onDeleteItem,
  onRenameItem,
  onOpenInNewTab,
  selectedFilter: _selectedFilter,
  setSelectedFilter: _setSelectedFilter,
  searchQuery,
  setSearchQuery,
  hideDotFolders = true,
  isCollapsed = false,
  onToggleCollapse
}) => {
  // Expanded Folders state persisted in global session
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>(() => {
    const session = getGlobalSession();
    return session.expandedFolders || {};
  });

  const expandedFoldersTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (expandedFoldersTimerRef.current) clearTimeout(expandedFoldersTimerRef.current);
    expandedFoldersTimerRef.current = setTimeout(() => {
      saveGlobalSession({ expandedFolders });
    }, 300);
    return () => {
      if (expandedFoldersTimerRef.current) clearTimeout(expandedFoldersTimerRef.current);
    };
  }, [expandedFolders]);

  const [showVaultDropdown, setShowVaultDropdown] = useState<boolean>(false);

  useEffect(() => {
    if (!showVaultDropdown) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.closest('.simple-vault-dropdown') || target.closest('.gemini-vault-pill'))) {
        return;
      }
      setShowVaultDropdown(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowVaultDropdown(false);
    };
    window.addEventListener('click', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('click', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [showVaultDropdown]);
  const [sortOrder, setSortOrder] = useState<'name' | 'date' | 'type'>('name');
  const [showStarredSection, setShowStarredSection] = useState<boolean>(true);
  const [showExplorerSection, setShowExplorerSection] = useState<boolean>(true);
  const [showSearchInput, setShowSearchInput] = useState<boolean>(false);

  // Drag & Drop State
  const [draggedItem, setDraggedItem] = useState<FileItem | null>(null);
  const [dropTargetFolderId, setDropTargetFolderId] = useState<string | null>(null);
  const dragHoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Modals & Clipboard state
  const [itemToDelete, setItemToDelete] = useState<FileItem | null>(null);
  const [itemToRename, setItemToRename] = useState<FileItem | null>(null);
  const [renameInputValue, setRenameInputValue] = useState<string>('');
  const [clipboardItem, setClipboardItem] = useState<{ item: FileItem; mode: 'cut' | 'copy' } | null>(null);

  // Minimal Viewport-Clamped Context Menu State
  const menuRef = useRef<HTMLDivElement>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    clickX: number;
    clickY: number;
    item: FileItem | null;
  } | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const handleCloseMenu = () => setContextMenu(null);
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    window.addEventListener('click', handleCloseMenu);
    window.addEventListener('contextmenu', handleCloseMenu);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('click', handleCloseMenu);
      window.removeEventListener('contextmenu', handleCloseMenu);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [contextMenu]);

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

  // Calculate vault stats & starred notes list
  const counts = useMemo(() => {
    let md = 0, code = 0, csv = 0, pdf = 0, image = 0, video = 0, docx = 0, pptx = 0, fav = 0, total = 0;
    const starredList: FileItem[] = [];

    const traverse = (items: FileItem[]) => {
      for (const item of items) {
        if (item.type === 'folder' && item.children) {
          traverse(item.children);
        } else if (item.type !== 'folder') {
          total++;
          if (item.isFavorite) {
            fav++;
            starredList.push(item);
          }
          if (item.type === 'md') md++;
          else if (item.type === 'code') code++;
          else if (item.type === 'csv') csv++;
          else if (item.type === 'pdf') pdf++;
          else if (item.type === 'image') image++;
          else if (item.type === 'video') video++;
          else if (item.type === 'docx') docx++;
          else if (item.type === 'pptx') pptx++;
        }
      }
    };

    traverse(mainDir.files);
    return { md, code, csv, pdf, image, video, docx, pptx, fav, total, starredList };
  }, [mainDir.files]);

  const toggleFolder = useCallback((folderId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExpandedFolders(prev => ({ ...prev, [folderId]: !prev[folderId] }));
  }, []);

  const handleExpandAll = useCallback(() => {
    const newExpanded: Record<string, boolean> = {};
    const traverse = (items: FileItem[]) => {
      for (const item of items) {
        if (item.type === 'folder') {
          newExpanded[item.id] = true;
          if (item.children) traverse(item.children);
        }
      }
    };
    traverse(mainDir.files);
    setExpandedFolders(newExpanded);
  }, [mainDir.files]);

  const handleCollapseAll = useCallback(() => {
    setExpandedFolders({});
  }, []);

  // Vault Removal Confirmation state
  const [vaultToDelete, setVaultToDelete] = useState<{ name: string; path: string } | null>(null);
  const [vaultConfirmNameInput, setVaultConfirmNameInput] = useState<string>('');

  const promptRemoveVault = (vault: { name: string; path: string }, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setShowVaultDropdown(false);
    setVaultToDelete(vault);
    setVaultConfirmNameInput('');
  };

  const confirmVaultDelete = async () => {
    if (!vaultToDelete) return;
    if (vaultConfirmNameInput.trim() !== vaultToDelete.name.trim()) return;

    const targetPath = vaultToDelete.path;
    setVaultToDelete(null);
    setVaultConfirmNameInput('');

    await onRemoveVault(targetPath);
  };

  const sortItems = useCallback((items: FileItem[]): FileItem[] => {
    const visible = hideDotFolders
      ? items.filter(item => !(item.type === 'folder' && item.name.startsWith('.')))
      : items;
    return [...visible].sort((a, b) => {
      if (a.type === 'folder' && b.type !== 'folder') return -1;
      if (a.type !== 'folder' && b.type === 'folder') return 1;

      if (sortOrder === 'date') {
        return (b.lastModified || 0) - (a.lastModified || 0);
      }
      if (sortOrder === 'type') {
        return a.type.localeCompare(b.type);
      }
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [sortOrder, hideDotFolders]);

  // Minimal Context Menu Trigger (anchored at exact click coordinates)
  const handleContextMenu = useCallback((e: React.MouseEvent, item: FileItem | null) => {
    e.preventDefault();
    e.stopPropagation();

    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      clickX: e.clientX,
      clickY: e.clientY,
      item
    });
  }, []);

  const confirmDelete = () => {
    if (itemToDelete) {
      onDeleteItem(itemToDelete);
      setItemToDelete(null);
    }
  };

  const handleConfirmRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (itemToRename && renameInputValue.trim()) {
      onRenameItem(itemToRename, renameInputValue.trim());
      setItemToRename(null);
    }
  };

  // Drag & Drop Handlers
  const handleDragStart = (e: React.DragEvent, item: FileItem) => {
    e.stopPropagation();
    setDraggedItem(item);
    e.dataTransfer.setData('text/plain', item.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOverFolder = (e: React.DragEvent, folder: FileItem) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';

    if (dropTargetFolderId !== folder.id) {
      setDropTargetFolderId(folder.id);

      if (dragHoverTimerRef.current) clearTimeout(dragHoverTimerRef.current);
      dragHoverTimerRef.current = setTimeout(() => {
        setExpandedFolders(prev => ({ ...prev, [folder.id]: true }));
      }, 500);
    }
  };

  const handleDragLeaveFolder = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragHoverTimerRef.current) clearTimeout(dragHoverTimerRef.current);
    setDropTargetFolderId(null);
  };

  const handleDropOnFolder = async (e: React.DragEvent, targetFolder: FileItem) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragHoverTimerRef.current) clearTimeout(dragHoverTimerRef.current);
    setDropTargetFolderId(null);

    if (draggedItem && onMoveItem && draggedItem.id !== targetFolder.id) {
      await onMoveItem(draggedItem, targetFolder.path);
      setDraggedItem(null);
    }
  };

  // VS Code / Obsidian Zero-Lag Ultra-Fast Tree Row Renderer
  const renderFileRow = (file: FileItem, depth: number = 0): React.ReactNode => {
    const isActive = activeFile ? (
      (activeFile.fullPath && file.fullPath && activeFile.fullPath === file.fullPath) ||
      (activeFile.path && file.path && activeFile.path === file.path) ||
      activeFile.id === file.id
    ) : false;

    const padLeft = 6 + depth * 12;

    if (file.type === 'folder') {
      if (searchTreeState.active && !searchTreeState.visibleIds.has(file.id)) return null;
      const isExpanded = searchTreeState.active
        ? searchTreeState.expandedIds.has(file.id)
        : (expandedFolders[file.id] ?? false);
      const sortedChildren = file.children ? sortItems(file.children) : [];
      const isDropTarget = dropTargetFolderId === file.id;
      const isContextTarget = contextMenu?.item?.id === file.id;

      return (
        <div key={file.id}>
          {/* Folder Row */}
          <div 
            className={`tree-item-row folder-row ${isExpanded ? 'active-folder' : ''} ${isDropTarget ? 'drop-target' : ''} ${isContextTarget ? 'context-target' : ''}`}
            draggable={true}
            onDragStart={(e) => handleDragStart(e, file)}
            onDragOver={(e) => handleDragOverFolder(e, file)}
            onDragLeave={handleDragLeaveFolder}
            onDrop={(e) => handleDropOnFolder(e, file)}
            onClick={(e) => toggleFolder(file.id, e)}
            onContextMenu={(e) => handleContextMenu(e, file)}
            style={{ paddingLeft: padLeft }}
          >
            <div className="tree-row-content">
              <div className={`chevron-icon-wrap ${isExpanded ? 'open' : ''}`}>
                <ChevronRight size={12} />
              </div>
              {isExpanded ? (
                <FolderOpen size={14} className="folder-icon open" />
              ) : (
                <Folder size={14} className="folder-icon" />
              )}
              <span className="node-label-text">{file.name}</span>
            </div>
          </div>

          {/* Subfolder Children Container */}
          {isExpanded && (
            <div className="folder-children-container">
              {sortedChildren.length > 0 ? (
                sortedChildren.map(child => renderFileRow(child, depth + 1))
              ) : (
                <div className="tree-empty-node" style={{ paddingLeft: padLeft + 14 }}>
                  <span className="empty-badge">(empty)</span>
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const nameMatch = file.name.toLowerCase().includes(q);
      const tagMatch = file.tags?.some(t => t.toLowerCase().includes(q));
      if (!nameMatch && !tagMatch) return null;
    }

    return (
      <div 
        key={file.id} 
        draggable={true}
        onDragStart={(e) => handleDragStart(e, file)}
        className={`tree-item-row file-row ${isActive ? 'active' : ''} ${contextMenu?.item?.id === file.id ? 'context-target' : ''}`}
        style={{ paddingLeft: padLeft }}
        onClick={(e) => {
          if (e.ctrlKey || e.metaKey) {
            if (onOpenInNewTab) onOpenInNewTab(file);
            else onSelectFile(file);
          } else {
            onSelectFile(file);
          }
        }}
        onDoubleClick={(e) => {
          e.preventDefault();
          if (onOpenInNewTab) onOpenInNewTab(file);
          else onSelectFile(file);
        }}
        onAuxClick={(e) => {
          if (e.button === 1 && onOpenInNewTab) {
            e.preventDefault();
            onOpenInNewTab(file);
          }
        }}
        onContextMenu={(e) => handleContextMenu(e, file)}
      >
        <div className="tree-row-content">
          {file.type === 'md' && <FileText size={13} className="file-icon icon-md" />}
          {file.type === 'pdf' && <BookOpen size={13} className="file-icon icon-pdf" />}
          {file.type === 'docx' && <File size={13} className="file-icon icon-docx" />}
          {file.type === 'pptx' && <Presentation size={13} className="file-icon icon-pptx" />}
          {file.type === 'image' && <ImageIcon size={13} className="file-icon icon-image" />}
          {file.type === 'video' && <VideoIcon size={13} className="file-icon icon-video" />}
          {(file.type === 'audio' || ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'wma', 'weba'].includes((file.extension || file.name.split('.').pop() || '').toLowerCase())) && <MusicIcon size={13} className="file-icon icon-audio" style={{ color: '#ec4899' }} />}
          {file.type === 'code' && <CodeIcon size={13} className="file-icon icon-code" />}
          {file.type === 'csv' && <FileSpreadsheet size={13} className="file-icon icon-csv" />}
          {(file.type === 'ipynb' || (file.extension || '').toLowerCase() === 'ipynb' || file.name.toLowerCase().endsWith('.ipynb')) && <FileCode size={13} className="file-icon icon-ipynb" style={{ color: '#f97316' }} />}
          {file.type === 'yt' && <VideoIcon size={13} className="file-icon icon-yt" style={{ color: '#ef4444' }} />}
          {file.type === 'other' && !['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'wma', 'weba', 'ipynb'].includes((file.extension || file.name.split('.').pop() || '').toLowerCase()) && <File size={13} className="file-icon icon-other" />}
          
          <span className="node-label-text" title={file.name}>
            {file.name}
          </span>
        </div>

        {file.isFavorite && (
          <Star size={10} className="starred-indicator" />
        )}
      </div>
    );
  };

  const sortedRootFiles = useMemo(() => sortItems(mainDir.files), [sortItems, mainDir.files]);

  // Compute folders to auto-expand & keep visible while searching without mutating saved expandedFolders
  const searchTreeState = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const expandedIds = new Set<string>();
    const visibleIds = new Set<string>();
    if (!q) return { active: false, expandedIds, visibleIds };

    const walk = (items: FileItem[]): boolean => {
      let anyMatched = false;
      for (const item of items) {
        if (item.type === 'folder') {
          if (hideDotFolders && item.name.startsWith('.')) continue;
          const selfMatch = item.name.toLowerCase().includes(q);
          const childMatch = item.children ? walk(item.children) : false;
          if (childMatch) {
            expandedIds.add(item.id);
          }
          if (selfMatch || childMatch) {
            visibleIds.add(item.id);
            anyMatched = true;
          }
        } else {
          if (hideDotFolders && item.name.startsWith('.')) continue;
          const nameMatch = item.name.toLowerCase().includes(q);
          const tagMatch = item.tags?.some((t) => t.toLowerCase().includes(q));
          if (nameMatch || tagMatch) {
            visibleIds.add(item.id);
            anyMatched = true;
          }
        }
      }
      return anyMatched;
    };

    walk(mainDir.files);
    return { active: true, expandedIds, visibleIds };
  }, [searchQuery, mainDir.files, hideDotFolders]);

  if (isCollapsed) {
    return (
      <aside className="sidebar gemini-rail" style={{ userSelect: 'none' }}>
        <div className="gemini-rail-top">
          <button
            type="button"
            className="gemini-menu-btn"
            onClick={onToggleCollapse}
            title="Expand Sidebar (Ctrl+B)"
            aria-label="Expand Sidebar"
          >
            <PanelLeftOpen size={18} />
          </button>

          <button
            type="button"
            className="gemini-rail-btn primary-pill"
            onClick={() => onCreateNewNote()}
            title="New File (Ctrl+N)"
            aria-label="New File"
          >
            <FilePlus size={17} strokeWidth={1.85} />
          </button>

          <button
            type="button"
            className="gemini-rail-btn"
            onClick={() => {
              setShowSearchInput(true);
              onToggleCollapse?.();
            }}
            title="Search Vault"
            aria-label="Search Vault"
          >
            <Search size={17} strokeWidth={1.85} />
          </button>

          <button
            type="button"
            className="gemini-rail-btn"
            onClick={() => {
              setShowVaultDropdown(true);
              onToggleCollapse?.();
            }}
            title="Switch Vault"
            aria-label="Switch Vault"
          >
            <Library size={17} strokeWidth={1.85} />
          </button>
        </div>

        <div className="gemini-rail-bottom">
          <div className="gemini-rail-logo" title={mainDir.name || 'noDir'}>
            <img
              src="/nodirlogo.png"
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = './nodirlogo.png'; }}
              alt="noDir"
              style={{ width: 42, height: 42, objectFit: 'contain' }}
            />
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside className="sidebar gemini-sidebar" style={{ userSelect: 'none' }}>
      
      {/* Gemini-Style 2-Row Top Header: Row 1 = Menu + Vault Selector, Row 2 = Action Buttons */}
      <div
        className="sidebar-obsidian-header gemini-sidebar-header"
        style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6, height: 'auto' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%', minWidth: 0 }}>
          {onToggleCollapse && (
            <button
              type="button"
              className="gemini-menu-btn"
              onClick={onToggleCollapse}
              title="Collapse Sidebar (Ctrl+B)"
              aria-label="Collapse Sidebar"
            >
              <PanelLeftClose size={17} />
            </button>
          )}

          <div
            className="obsidian-vault-selector gemini-vault-pill"
            onClick={() => setShowVaultDropdown(!showVaultDropdown)}
            title="Click to Switch Vault"
            style={{ flex: 1, minWidth: 0, justifyContent: 'space-between' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flex: 1 }}>
              <img
                src="/nodirlogo.png"
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = './nodirlogo.png'; }}
                alt="noDir Logo"
                style={{ width: 34, height: 34, objectFit: 'contain', flexShrink: 0 }}
              />
              <span className="obsidian-vault-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {mainDir.name || 'Vault'}
              </span>
            </div>
            <ChevronDown size={12} className="obsidian-chevron" style={{ flexShrink: 0 }} />
          </div>
        </div>

        {/* Row 2: Action Icons */}
        <div
          className="obsidian-header-actions"
          style={{ width: '100%', justifyContent: 'space-between', padding: '0 2px' }}
        >
          <button 
            type="button" 
            className="obsidian-icon-btn" 
            onClick={() => onCreateNewNote()} 
            title="New File (Ctrl+N)"
          >
            <FilePlus size={15} strokeWidth={1.85} />
          </button>

          <button 
            type="button" 
            className="obsidian-icon-btn" 
            onClick={() => {
              setSortOrder(prev => prev === 'name' ? 'date' : prev === 'date' ? 'type' : 'name');
            }} 
            title={`Sort Order: ${sortOrder.toUpperCase()} (Click to cycle)`}
          >
            <ListFilter size={15} strokeWidth={1.85} />
          </button>

          <button 
            type="button" 
            className="obsidian-icon-btn" 
            onClick={(e) => {
              if (e.shiftKey) handleExpandAll();
              else handleCollapseAll();
            }} 
            title="Collapse Folders (Shift+Click to Expand All)"
          >
            <ChevronsDownUp size={15} strokeWidth={1.85} />
          </button>

          <button 
            type="button" 
            className={`obsidian-icon-btn ${showSearchInput || searchQuery ? 'active' : ''}`} 
            onClick={() => setShowSearchInput(prev => !prev)} 
            title="Search Vault"
          >
            <Search size={15} strokeWidth={1.85} />
          </button>
        </div>
      </div>

      {/* Inline Search Bar (Obsidian Filter) */}
      {(showSearchInput || searchQuery) && (
        <div className="obsidian-inline-search">
          <Search size={11} className="obsidian-search-icon" />
          <input
            type="text"
            className="obsidian-search-input"
            placeholder="Type to filter..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            autoFocus
          />
          {searchQuery && (
            <X size={10} className="obsidian-search-clear" onClick={() => setSearchQuery('')} />
          )}
        </div>
      )}

      {/* Modern Minimal Vault Switcher Popover */}
      {showVaultDropdown && (() => {
        const vaultList = (mainDir.allVaults && mainDir.allVaults.length > 0)
          ? mainDir.allVaults
          : (mainDir.name ? [{ name: mainDir.name, path: mainDir.path }] : []);

        return (
          <div className="simple-vault-dropdown" onClick={(e) => e.stopPropagation()}>
            <div className="simple-vault-header">
              <span>Vaults</span>
              <span className="simple-vault-count">{vaultList.length}</span>
            </div>

            <div className="simple-vault-list">
              {vaultList.length === 0 ? (
                <div className="simple-vault-empty">No registered vaults</div>
              ) : (
                vaultList.map(vault => {
                  const isActive = vault.path === mainDir.path;
                  return (
                    <div
                      key={vault.path}
                      className={`simple-vault-item ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        setShowVaultDropdown(false);
                        onSelectMainDirectory(vault.path);
                      }}
                      title={vault.path}
                    >
                      <div className="simple-vault-name">
                        <div className="simple-vault-icon-box">
                          <BookOpen size={13} />
                        </div>
                        <div className="simple-vault-text">
                          <span className="simple-vault-title">{vault.name}</span>
                          {vault.path && <span className="simple-vault-path">{vault.path}</span>}
                        </div>
                      </div>

                      <div className="simple-vault-actions">
                        {isActive && (
                          <span className="simple-active-check" title="Active Vault">
                            <Check size={14} />
                          </span>
                        )}
                        <button
                          type="button"
                          className="simple-remove-btn"
                          onClick={(e) => promptRemoveVault(vault, e)}
                          title={`Remove ${vault.name}`}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="simple-vault-divider" />

            <button
              type="button"
              className="simple-add-vault-btn"
              onClick={() => {
                setShowVaultDropdown(false);
                onSelectMainDirectory();
              }}
            >
              <FolderPlus size={14} />
              <span>Open Vault Folder...</span>
            </button>
          </div>
        );
      })()}

      {/* 5. VS Code Classic IDE Accordion: Starred Notes */}
      {counts.starredList.length > 0 && (
        <div className="vscode-accordion-section">
          <div 
            className="vscode-accordion-header"
            onClick={() => setShowStarredSection(prev => !prev)}
          >
            <span className="vscode-accordion-title starred">
              {showStarredSection ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
              ★ STARRED NOTES ({counts.starredList.length})
            </span>
          </div>

          {showStarredSection && (
            <div className="vscode-accordion-body">
              {counts.starredList.map(fav => (
                <div
                  key={`star-${fav.id}`}
                  onClick={() => onSelectFile(fav)}
                  onContextMenu={(e) => handleContextMenu(e, fav)}
                  className={`tree-item-row file-row ${contextMenu?.item?.id === fav.id ? 'context-target' : ''}`}
                  style={{ paddingLeft: 18 }}
                >
                  <div className="tree-row-content">
                    <Star size={11} className="starred-indicator" />
                    <span className="node-label-text">{fav.name}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. VS Code Classic IDE Accordion: Vault Explorer */}
      <div className="vscode-accordion-section">
        <div 
          className="vscode-accordion-header"
          onClick={() => setShowExplorerSection(prev => !prev)}
          onContextMenu={(e) => handleContextMenu(e, null)}
        >
          <span className="vscode-accordion-title">
            {showExplorerSection ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
            OPEN DIRECTORY
          </span>
        </div>
      </div>

      {/* 7. Hierarchical Folder Tree Stream */}
      {showExplorerSection && (
        <div
          className="sidebar-tree-viewport"
          onContextMenu={(e) => handleContextMenu(e, null)}
        >
          {sortedRootFiles.length > 0 ? (
            sortedRootFiles.map(item => renderFileRow(item, 0))
          ) : (
            <div className="tree-empty-message">
              No items found.
            </div>
          )}
        </div>
      )}

      {/* ────────────────── MINIMAL CONTEXT MENU OVERLAY ────────────────── */}
      {contextMenu && createPortal(
        <div
          ref={menuRef}
          className="minimal-context-menu"
          style={{
            top: contextMenu.y,
            left: contextMenu.x,
            minWidth: 164,
            transformOrigin: '0px 0px'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.item === null ? (
            <>
              <button
                className="minimal-menu-item"
                onClick={() => {
                  onCreateNewNote();
                  setContextMenu(null);
                }}
              >
                <Plus size={14} />
                <span className="menu-label">New File</span>
                <span className="menu-shortcut">Ctrl+N</span>
              </button>

              <button
                className="minimal-menu-item"
                onClick={() => {
                  onCreateNewFolder();
                  setContextMenu(null);
                }}
              >
                <FolderPlus size={14} />
                <span className="menu-label">New Folder</span>
              </button>

              {clipboardItem && (
                <>
                  <div className="minimal-menu-divider" />
                  <button
                    className="minimal-menu-item"
                    onClick={async () => {
                      const srcPath = clipboardItem.item.fullPath || clipboardItem.item.path;
                      const targetDir = mainDir.path;
                      if (srcPath && targetDir) {
                        if (clipboardItem.mode === 'cut') {
                          if (window.electronAPI?.moveItem) {
                            await window.electronAPI.moveItem(srcPath, targetDir);
                          } else if (onMoveItem) {
                            await onMoveItem(clipboardItem.item, targetDir);
                          }
                          setClipboardItem(null);
                        } else {
                          if (window.electronAPI?.copyItem) {
                            await window.electronAPI.copyItem(srcPath, targetDir);
                          } else if (onCopyItem) {
                            await onCopyItem(clipboardItem.item, targetDir);
                          }
                        }
                        onSelectMainDirectory(mainDir.path);
                      }
                      setContextMenu(null);
                    }}
                  >
                    <Clipboard size={14} />
                    <span className="menu-label">Paste into Vault</span>
                    <span className="menu-shortcut">Ctrl+V</span>
                  </button>
                </>
              )}
            </>
          ) : (() => {
            const menuItem = contextMenu.item;
            if (!menuItem) return null;
            return (
          <>
          {menuItem.type === 'folder' ? (
            <>
              <button
                className="minimal-menu-item"
                onClick={() => {
                  onCreateNewNote(menuItem.path);
                  setContextMenu(null);
                }}
              >
                <Plus size={14} />
                <span className="menu-label">New File in Folder</span>
              </button>

              <button
                className="minimal-menu-item"
                onClick={() => {
                  onCreateNewFolder(menuItem.path);
                  setContextMenu(null);
                }}
              >
                <FolderPlus size={14} />
                <span className="menu-label">New Subfolder</span>
              </button>
            </>
          ) : (
            <>
              {onOpenInNewTab && (
                <button
                  className="minimal-menu-item"
                  onClick={() => {
                    onOpenInNewTab(menuItem);
                    setContextMenu(null);
                  }}
                >
                  <ExternalLink size={14} />
                  <span className="menu-label">Open in New Tab</span>
                  <span className="menu-shortcut">Ctrl+Click</span>
                </button>
              )}

              <button
                className="minimal-menu-item"
                onClick={() => {
                  onSelectFile(menuItem);
                  setContextMenu(null);
                }}
              >
                <Maximize2 size={14} />
                <span className="menu-label">Open in Active Pane</span>
                <span className="menu-shortcut">Enter</span>
              </button>
            </>
          )}

          <div className="minimal-menu-divider" />

          {/* Star / Unstar Option */}
          <button
            className="minimal-menu-item"
            onClick={() => {
              onToggleFavorite(menuItem.id);
              setContextMenu(null);
            }}
          >
            <Star
              size={14}
              fill={menuItem.isFavorite ? 'var(--accent-amber)' : 'none'}
              style={menuItem.isFavorite ? { color: 'var(--accent-amber)' } : undefined}
            />
            <span className="menu-label">{menuItem.isFavorite ? 'Remove Star' : 'Add to Starred'}</span>
          </button>

          {/* Cut Item */}
          <button
            className="minimal-menu-item"
            onClick={() => {
              setClipboardItem({ item: menuItem, mode: 'cut' });
              setContextMenu(null);
            }}
          >
            <Scissors size={14} />
            <span className="menu-label">Cut</span>
            <span className="menu-shortcut">Ctrl+X</span>
          </button>

          {/* Copy Item */}
          <button
            className="minimal-menu-item"
            onClick={() => {
              setClipboardItem({ item: menuItem, mode: 'copy' });
              setContextMenu(null);
            }}
          >
            <Copy size={14} />
            <span className="menu-label">Copy</span>
            <span className="menu-shortcut">Ctrl+C</span>
          </button>

          {/* Paste Item */}
          {clipboardItem && (
            <button
              className="minimal-menu-item"
              onClick={async () => {
                const isFolder = menuItem.type === 'folder';
                let targetDir = mainDir.path;

                if (isFolder) {
                  targetDir = menuItem.fullPath || menuItem.path || mainDir.path;
                } else if (menuItem.fullPath) {
                  const lastSep = Math.max(menuItem.fullPath.lastIndexOf('/'), menuItem.fullPath.lastIndexOf('\\'));
                  targetDir = lastSep > 0 ? menuItem.fullPath.substring(0, lastSep) : mainDir.path;
                }

                const srcPath = clipboardItem.item.fullPath || clipboardItem.item.path;

                if (srcPath && targetDir) {
                  if (clipboardItem.mode === 'cut') {
                    if (window.electronAPI?.moveItem) {
                      await window.electronAPI.moveItem(srcPath, targetDir);
                    } else if (onMoveItem) {
                      await onMoveItem(clipboardItem.item, targetDir);
                    }
                    setClipboardItem(null);
                  } else {
                    if (window.electronAPI?.copyItem) {
                      await window.electronAPI.copyItem(srcPath, targetDir);
                    } else if (onCopyItem) {
                      await onCopyItem(clipboardItem.item, targetDir);
                    }
                  }
                  onSelectMainDirectory(mainDir.path);
                }
                setContextMenu(null);
              }}
            >
              <Clipboard size={14} />
              <span className="menu-label">Paste into {menuItem.type === 'folder' ? menuItem.name : 'Folder'}</span>
              <span className="menu-shortcut">Ctrl+V</span>
            </button>
          )}

          {/* Copy File Path */}
          <button
            className="minimal-menu-item"
            onClick={() => {
              const targetPath = menuItem.fullPath || menuItem.path || menuItem.name;
              navigator.clipboard.writeText(targetPath);
              setContextMenu(null);
            }}
          >
            <Copy size={14} />
            <span className="menu-label">Copy File Path</span>
            <span className="menu-shortcut">Ctrl+Shift+C</span>
          </button>

          <div className="minimal-menu-divider" />

          {/* Rename Item */}
          <button
            className="minimal-menu-item"
            onClick={() => {
              setItemToRename(menuItem);
              setRenameInputValue(menuItem.name);
              setContextMenu(null);
            }}
          >
            <Edit3 size={14} />
            <span className="menu-label">Rename Item</span>
            <span className="menu-shortcut">F2</span>
          </button>

          {/* Delete Item */}
          <button
            className="minimal-menu-item destructive"
            onClick={() => {
              setItemToDelete(menuItem);
              setContextMenu(null);
            }}
          >
            <Trash2 size={14} />
            <span className="menu-label">Delete Item</span>
            <span className="menu-shortcut">Del</span>
          </button>
          </>
            );
          })()}
        </div>,
        document.body
      )}

      {/* Delete Item Confirmation Modal (React Portal - Center Screen) */}
      {itemToDelete && createPortal(
        <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', zIndex: 9999999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 24, maxWidth: 420, width: '90%', boxShadow: '0 20px 50px rgba(0,0,0,0.5)', animation: 'modalSlideIn 0.18s ease-out' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#ef4444', marginBottom: 12 }}>
              <AlertTriangle size={24} />
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>Confirm Deletion</h3>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: 20 }}>
              Are you sure you want to delete <strong style={{ color: 'var(--text-main)' }}>{itemToDelete.name}</strong>?
              {itemToDelete.type === 'folder' && ' All notes and subfolders inside will also be permanently removed.'}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button className="tool-btn" style={{ padding: '8px 16px', fontWeight: 700 }} onClick={() => setItemToDelete(null)}>Cancel</button>
              <button style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '8px 16px', fontWeight: 700, borderRadius: 8, cursor: 'pointer' }} onClick={confirmDelete}>Delete</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Rename Item Modal (React Portal - Center Screen) */}
      {itemToRename && createPortal(
        <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', zIndex: 9999999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <form onSubmit={handleConfirmRename} style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 24, maxWidth: 420, width: '90%', boxShadow: '0 20px 50px rgba(0,0,0,0.5)', animation: 'modalSlideIn 0.18s ease-out' }}>
            <h3 style={{ margin: '0 0 14px', fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>Rename {itemToRename.type === 'folder' ? 'Folder' : 'File'}</h3>
            <input
              type="text"
              className="search-input"
              style={{ width: '100%', padding: '10px 14px', fontSize: '0.9rem', marginBottom: 20 }}
              value={renameInputValue}
              onChange={e => setRenameInputValue(e.target.value)}
              autoFocus
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="tool-btn" style={{ padding: '8px 16px', fontWeight: 700 }} onClick={() => setItemToRename(null)}>Cancel</button>
              <button type="submit" className="btn-primary" style={{ padding: '8px 18px', fontWeight: 700, borderRadius: 8 }}>Save</button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Remove Vault Confirmation Modal (React Portal - Center Screen) */}
      {vaultToDelete && createPortal(
        <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', zIndex: 9999999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <form onSubmit={(e) => { e.preventDefault(); confirmVaultDelete(); }} style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 24, maxWidth: 440, width: '90%', boxShadow: '0 24px 60px rgba(0,0,0,0.6)', animation: 'modalSlideIn 0.18s ease-out' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#ef4444', marginBottom: 14 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(239, 68, 68, 0.14)', border: '1px solid rgba(239, 68, 68, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertTriangle size={22} style={{ color: '#ef4444' }} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 850, color: 'var(--text-main)' }}>Remove Vault</h3>
                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Confirm vault removal from noDir</span>
              </div>
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: 16 }}>
              To unregister and remove this vault from noDir, please type <strong style={{ color: '#ef4444' }}>{vaultToDelete.name}</strong> below:
            </p>

            <input
              type="text"
              className="search-input"
              style={{ width: '100%', padding: '10px 14px', fontSize: '0.9rem', marginBottom: 20, background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', borderRadius: 8 }}
              placeholder={vaultToDelete.name}
              value={vaultConfirmNameInput}
              onChange={e => setVaultConfirmNameInput(e.target.value)}
              autoFocus
            />

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button 
                type="button" 
                className="tool-btn" 
                style={{ padding: '9px 18px', fontWeight: 700, borderRadius: 8 }} 
                onClick={() => { setVaultToDelete(null); setVaultConfirmNameInput(''); }}
              >
                Cancel
              </button>
              <button 
                type="submit" 
                disabled={vaultConfirmNameInput.trim() !== vaultToDelete.name.trim()}
                style={{ 
                  background: vaultConfirmNameInput.trim() === vaultToDelete.name.trim() ? '#ef4444' : 'var(--bg-surface-elevated)', 
                  color: vaultConfirmNameInput.trim() === vaultToDelete.name.trim() ? '#ffffff' : 'var(--text-dim)', 
                  border: 'none', 
                  padding: '9px 20px', 
                  fontWeight: 800, 
                  borderRadius: 8,
                  boxShadow: vaultConfirmNameInput.trim() === vaultToDelete.name.trim() ? '0 4px 14px rgba(239, 68, 68, 0.4)' : 'none',
                  cursor: vaultConfirmNameInput.trim() === vaultToDelete.name.trim() ? 'pointer' : 'not-allowed',
                  transition: 'all 0.15s ease'
                }}
              >
                Confirm Remove
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </aside>
  );
};

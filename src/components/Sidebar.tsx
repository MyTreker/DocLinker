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
  FilePlus,
  ListFilter,
  ChevronsDownUp,
  Library,
  CheckSquare
} from 'lucide-react';
import { CodeFileBadge } from './CodeFileBadge';
import type { FileItem, MainDirectory } from '../types';
import { getGlobalSession, saveGlobalSession } from '../utils/stateMemory';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { isTauriRuntime } from '../utils/craftViewers';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import {
  canRedoFileOp,
  canUndoFileOp,
  clearFileHistory,
  pushFileHistoryOp,
  redoFileOp,
  undoFileOp
} from '../utils/fileHistory';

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
  onOpenMultipleFiles?: (files: FileItem[]) => void;
  selectedFilter: string;
  setSelectedFilter: (filter: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  hideDotFolders?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onRefreshVault?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = React.memo(({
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
  onOpenMultipleFiles,
  selectedFilter: _selectedFilter,
  setSelectedFilter: _setSelectedFilter,
  searchQuery,
  setSearchQuery,
  hideDotFolders = true,
  isCollapsed = false,
  onToggleCollapse,
  onRefreshVault
}) => {
  // Expanded Folders state persisted in global session
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>(() => {
    const session = getGlobalSession();
    return session.expandedFolders || {};
  });

  const expandedFoldersTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isMultiSelectMode, setIsMultiSelectMode] = useState<boolean>(false);
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(() => new Set());
  const treeViewportRef = useRef<HTMLDivElement>(null);
  const vaultListRef = useRef<HTMLDivElement>(null);
  const [isVaultListDropTarget, setIsVaultListDropTarget] = useState<boolean>(false);
  const [marqueeRect, setMarqueeRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const justFinishedMarqueeRef = useRef<boolean>(false);

  const toggleFileSelection = useCallback((fileId: string) => {
    setSelectedFileIds(prev => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  }, []);

  const collectSelectedFiles = useCallback((): FileItem[] => {
    if (selectedFileIds.size === 0) return [];
    const out: FileItem[] = [];
    const walk = (items: FileItem[]) => {
      for (const item of items) {
        if (item.type !== 'folder' && selectedFileIds.has(item.id)) {
          out.push(item);
        }
        if (item.children) walk(item.children);
      }
    };
    walk(mainDir.files || []);
    return out;
  }, [mainDir.files, selectedFileIds]);

  const handleOpenSelectedFiles = useCallback(() => {
    const filesToOpen = collectSelectedFiles();
    if (filesToOpen.length === 0) return;
    if (onOpenMultipleFiles) {
      onOpenMultipleFiles(filesToOpen);
    } else if (onOpenInNewTab) {
      filesToOpen.forEach((f) => onOpenInNewTab(f));
    } else {
      filesToOpen.forEach((f) => onSelectFile(f));
    }
    setSelectedFileIds(new Set());
    setIsMultiSelectMode(false);
  }, [collectSelectedFiles, onOpenMultipleFiles, onOpenInNewTab, onSelectFile]);

  useEffect(() => {
    setSelectedFileIds(new Set());
    clearFileHistory();
  }, [mainDir.path]);

  useEffect(() => {
    if (!isMultiSelectMode && selectedFileIds.size === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedFileIds(new Set());
        setIsMultiSelectMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isMultiSelectMode, selectedFileIds.size]);

  useEffect(() => {
    if (selectedFileIds.size === 0) return;
    const handleGlobalMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('.minimal-context-menu')) return;
      if (target.closest('[data-file-id]')) return;
      if (treeViewportRef.current?.contains(target)) return;
      setSelectedFileIds(new Set());
      setIsMultiSelectMode(false);
    };
    window.addEventListener('mousedown', handleGlobalMouseDown);
    return () => window.removeEventListener('mousedown', handleGlobalMouseDown);
  }, [selectedFileIds.size]);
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
  const [showSearchInput, setShowSearchInput] = useState<boolean>(false);

  // Drag & Drop State
  const [draggedItem, setDraggedItem] = useState<FileItem | null>(null);
  const [dropTargetFolderId, setDropTargetFolderId] = useState<string | null>(null);
  const [isRootDropTarget, setIsRootDropTarget] = useState<boolean>(false);
  const dragHoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHoverFolderIdRef = useRef<string | null>(null);
  const dragAutoOpenedFoldersRef = useRef<Map<string, string>>(new Map());
  const sidebarRef = useRef<HTMLElement | null>(null);

  const restoreAutoOpenedFolders = useCallback((keepTargetDir?: string | null) => {
    const autoOpened = dragAutoOpenedFoldersRef.current;
    if (autoOpened.size === 0) return;

    const norm = (p: string) => p.replace(/[\\/]+/g, '/').replace(/\/$/, '').toLowerCase();
    const normKeep = keepTargetDir ? norm(keepTargetDir) : '';
    const toClose: string[] = [];

    autoOpened.forEach((folderPath, folderId) => {
      const normFolder = norm(folderPath);
      const keep = Boolean(
        normKeep &&
        (normKeep === normFolder || normKeep.startsWith(`${normFolder}/`))
      );
      if (!keep) {
        toClose.push(folderId);
      }
    });

    if (toClose.length === 0) return;
    toClose.forEach((id) => autoOpened.delete(id));
    setExpandedFolders((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const id of toClose) {
        if (next[id]) {
          next[id] = false;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const resolveItemFullPath = useCallback(
    (item: FileItem): string => {
      if (item.fullPath) return item.fullPath;
      if (!mainDir.path || !item.path) return '';
      const cleanMain = mainDir.path.replace(/[\\/]+$/, '');
      const cleanSub = item.path.replace(/^[\\/]+/, '');
      return `${cleanMain}\\${cleanSub.replace(/\//g, '\\')}`;
    },
    [mainDir.path]
  );

  const openFolderInExplorer = useCallback((targetFolderPath: string) => {
    if (!targetFolderPath) return;
    if (isTauriRuntime()) {
      invoke<string>('open_external_file', { filePath: targetFolderPath }).catch(() => {});
    } else if (window.fileAPI?.openExternalFile) {
      window.fileAPI.openExternalFile(targetFolderPath);
    }
  }, []);

  // Native OS Inbound Drag & Drop (from Windows Explorer / Desktop / anywhere -> auto-open hovered folder + copy)
  // Returns the first dropped path that is a directory (via Rust fs check)
  const firstDroppedDirectory = useCallback(async (paths: string[]): Promise<string | null> => {
    for (const p of paths) {
      if (!p) continue;
      try {
        const isDir = await invoke<boolean>('path_is_dir', { path: p });
        if (isDir) return p;
      } catch {}
    }
    return null;
  }, []);

  useEffect(() => {
    if (!isTauriRuntime() || !mainDir.path) return;
    let unlisten: (() => void) | null = null;
    let cancelled = false;

    const getDropTargetFromPosition = (pos: { x: number; y: number }) => {
      const dpr = window.devicePixelRatio || 1;
      const cssX = pos.x / dpr;
      const cssY = pos.y / dpr;
      const el = document.elementFromPoint(cssX, cssY) as HTMLElement | null;

      // Highest priority: the vault folder list zone (drop here = add folder as vault)
      const vaultRect = vaultListRef.current?.getBoundingClientRect();
      if (vaultRect && cssX >= vaultRect.left && cssX <= vaultRect.right && cssY >= vaultRect.top && cssY <= vaultRect.bottom) {
        return {
          folderId: null,
          targetDir: mainDir.path,
          inSidebar: true,
          zone: 'vault-list' as const
        };
      }

      const folderEl = el?.closest('[data-folder-fullpath]') as HTMLElement | null;
      if (folderEl) {
        return {
          folderId: folderEl.getAttribute('data-folder-id') || null,
          targetDir: folderEl.getAttribute('data-folder-fullpath') || mainDir.path,
          inSidebar: true
        };
      }

      const sidebarEl = el?.closest('.sidebar, .gemini-sidebar');
      if (sidebarEl) {
        return {
          folderId: null,
          targetDir: mainDir.path,
          inSidebar: true
        };
      }

      const rect = sidebarRef.current?.getBoundingClientRect();
      if (rect && cssX >= rect.left && cssX <= rect.right && cssY >= rect.top && cssY <= rect.bottom) {
        return {
          folderId: null,
          targetDir: mainDir.path,
          inSidebar: true
        };
      }
      return null;
    };

    const clearHoverState = () => {
      if (dragHoverTimerRef.current) {
        clearTimeout(dragHoverTimerRef.current);
        dragHoverTimerRef.current = null;
      }
      lastHoverFolderIdRef.current = null;
      setDropTargetFolderId(null);
      setIsRootDropTarget(false);
      setIsVaultListDropTarget(false);
    };

    getCurrentWebviewWindow()
      .onDragDropEvent(async (event) => {
        if (cancelled) return;
        const payload = event.payload;

        if (payload.type === 'enter' || payload.type === 'over') {
          const hit = getDropTargetFromPosition(payload.position);
          const nextFolderId = hit?.folderId || null;
          setIsRootDropTarget(Boolean(hit?.inSidebar && !nextFolderId && hit?.zone !== 'vault-list'));
          setIsVaultListDropTarget(hit?.zone === 'vault-list');

          if (nextFolderId !== lastHoverFolderIdRef.current) {
            if (dragHoverTimerRef.current) {
              clearTimeout(dragHoverTimerRef.current);
              dragHoverTimerRef.current = null;
            }
            lastHoverFolderIdRef.current = nextFolderId;
            setDropTargetFolderId(nextFolderId);
            restoreAutoOpenedFolders(hit?.folderId ? hit.targetDir : null);

            if (nextFolderId && hit?.targetDir) {
              const targetDirForTimer = hit.targetDir;
              dragHoverTimerRef.current = setTimeout(() => {
                setExpandedFolders((prev) => {
                  if (prev[nextFolderId]) return prev;
                  dragAutoOpenedFoldersRef.current.set(nextFolderId, targetDirForTimer);
                  return { ...prev, [nextFolderId]: true };
                });
              }, 450);
            }
          }
        } else if (payload.type === 'leave') {
          clearHoverState();
          restoreAutoOpenedFolders(null);
        } else if (payload.type === 'drop') {
          const hit = getDropTargetFromPosition(payload.position);
          clearHoverState();

          // Drop on the vault list zone = add the first dropped folder as a vault
          if (hit?.zone === 'vault-list') {
            restoreAutoOpenedFolders(null);
            const firstDir = await firstDroppedDirectory(payload.paths || []);
            if (firstDir) {
              onSelectMainDirectory(firstDir);
            }
            return;
          }

          if (!hit?.inSidebar || !payload.paths || payload.paths.length === 0) {
            restoreAutoOpenedFolders(null);
            return;
          }
          restoreAutoOpenedFolders(hit.folderId ? hit.targetDir : null);
          dragAutoOpenedFoldersRef.current.clear();
          const targetDir = hit.targetDir;
          const norm = (p: string) => p.replace(/[\\/]+/g, '/').replace(/\/$/, '').toLowerCase();
          const normTarget = norm(targetDir);
          const normVault = mainDir.path ? norm(mainDir.path) : '';

          let changedAny = false;
          const recordedMoves: { sourcePath: string; destPath: string }[] = [];
          const recordedCopies: { sourcePath: string; destPath: string }[] = [];
          for (const srcPath of payload.paths) {
            const normSrc = norm(srcPath);
            const srcParent = normSrc.split('/').slice(0, -1).join('/');
            // Skip dropping onto self, same parent folder, or own descendant
            if (
              !srcPath ||
              normSrc === normTarget ||
              srcParent === normTarget ||
              normTarget.startsWith(normSrc + '/')
            ) continue;
            try {
              const isInsideVault = Boolean(normVault && normSrc.startsWith(normVault + '/'));
              const command = isInsideVault ? 'move_item_with_path' : 'copy_item_with_path';
              const destPath = await invoke<string | null>(command, {
                sourcePath: srcPath,
                targetDir
              });
              if (destPath) {
                changedAny = true;
                if (isInsideVault) {
                  recordedMoves.push({ sourcePath: srcPath, destPath });
                } else {
                  recordedCopies.push({ sourcePath: srcPath, destPath });
                }
              }
            } catch {}
          }
          if (recordedMoves.length > 0) {
            pushFileHistoryOp({ kind: 'move', items: recordedMoves });
          }
          if (recordedCopies.length > 0) {
            pushFileHistoryOp({ kind: 'copy', items: recordedCopies });
          }

          if (hit.folderId) {
            const fid = hit.folderId;
            setExpandedFolders((prev) => ({ ...prev, [fid]: true }));
          }
          if (changedAny && onRefreshVault) {
            onRefreshVault();
          }
        }
      })
      .then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (unlisten) unlisten();
      clearHoverState();
    };
  }, [mainDir.path, onRefreshVault, onSelectMainDirectory]);

  // Modals & Clipboard state
  const [itemsToDelete, setItemsToDelete] = useState<FileItem[]>([]);
  const [itemToRename, setItemToRename] = useState<FileItem | null>(null);
  const [renameInputValue, setRenameInputValue] = useState<string>('');
  const [clipboardItem, setClipboardItem] = useState<{ items: FileItem[]; mode: 'cut' | 'copy' } | null>(null);
  const [systemClipboardFiles, setSystemClipboardFiles] = useState<{ paths: string[]; mode: 'copy' | 'cut' } | null>(null);
  const [focusedItem, setFocusedItem] = useState<FileItem | null>(null);
  const [explicitRootFocus, setExplicitRootFocus] = useState<boolean>(false);
  const deleteModalRef = useRef<HTMLDivElement>(null);
  const deleteConfirmBtnRef = useRef<HTMLButtonElement>(null);
  const renameModalRef = useRef<HTMLFormElement>(null);
  const vaultDeleteModalRef = useRef<HTMLFormElement>(null);

  const closeDeleteModal = useCallback(() => setItemsToDelete([]), []);
  const closeRenameModal = useCallback(() => setItemToRename(null), []);
  const closeVaultDeleteModal = useCallback(() => {
    setVaultToDelete(null);
    setVaultConfirmNameInput('');
  }, []);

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
    const handleCloseMenu = () => {
      if (justFinishedMarqueeRef.current) return;
      setContextMenu(null);
    };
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
          else if (item.type === 'csv' || item.type === 'xlsx') csv++;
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
    if (!e?.ctrlKey && !e?.metaKey && !e?.shiftKey) {
      setSelectedFileIds(new Set());
      setIsMultiSelectMode(false);
    }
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

  useModalFocusTrap({
    isOpen: itemsToDelete.length > 0,
    containerRef: deleteModalRef,
    initialFocusRef: deleteConfirmBtnRef,
    onClose: closeDeleteModal,
  });
  useModalFocusTrap({
    isOpen: Boolean(itemToRename),
    containerRef: renameModalRef,
    onClose: closeRenameModal,
  });
  useModalFocusTrap({
    isOpen: Boolean(vaultToDelete),
    containerRef: vaultDeleteModalRef,
    onClose: closeVaultDeleteModal,
  });

  // Vault list shown in the Open Directory zone (fallback: active vault only)
  const sidebarVaultList = useMemo<{ name: string; path: string }[]>(() => {
    if (mainDir.allVaults && mainDir.allVaults.length > 0) {
      return mainDir.allVaults.map(v => ({ name: v.name, path: v.path }));
    }
    return mainDir.name ? [{ name: mainDir.name, path: mainDir.path }] : [];
  }, [mainDir.allVaults, mainDir.name, mainDir.path]);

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

    if (item) {
      setFocusedItem(item);
    }

    if (window.fileAPI?.getClipboardFiles) {
      window.fileAPI.getClipboardFiles()
        .then((res) => {
          if (res && res.paths.length > 0) {
            setSystemClipboardFiles(res);
          } else {
            setSystemClipboardFiles(null);
          }
        })
        .catch(() => {});
    }

    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      clickX: e.clientX,
      clickY: e.clientY,
      item
    });
  }, []);

  const confirmDelete = async () => {
    if (itemsToDelete.length > 0) {
      for (const item of itemsToDelete) {
        await onDeleteItem(item);
      }
      setItemsToDelete([]);
      setSelectedFileIds(new Set());
      setIsMultiSelectMode(false);
    }
  };

  const copyOrCutItems = useCallback(async (items: FileItem[], mode: 'copy' | 'cut') => {
    if (items.length === 0) return;
    setClipboardItem({ items, mode });
    const paths = items.map(resolveItemFullPath).filter(Boolean);
    if (paths.length > 0) {
      setSystemClipboardFiles({ paths, mode });
      if (window.fileAPI?.setClipboardFiles) {
        await window.fileAPI.setClipboardFiles(paths, mode).catch(() => false);
      }
    }
  }, [resolveItemFullPath]);

  const pasteClipboardToDir = useCallback(async (
    targetDir: string,
    overrideFiles?: { paths: string[]; mode: 'copy' | 'cut' } | null
  ) => {
    if (!targetDir) return;

    if (overrideFiles && overrideFiles.paths.length > 0) {
      const recordedMoves: { sourcePath: string; destPath: string }[] = [];
      const recordedCopies: { sourcePath: string; destPath: string }[] = [];
      for (const srcPath of overrideFiles.paths) {
        if (!srcPath) continue;
        if (overrideFiles.mode === 'cut') {
          if (window.fileAPI?.moveItemWithPath) {
            const destPath = await window.fileAPI.moveItemWithPath(srcPath, targetDir);
            if (destPath) recordedMoves.push({ sourcePath: srcPath, destPath });
          } else if (window.fileAPI?.moveItem) {
            await window.fileAPI.moveItem(srcPath, targetDir);
          }
        } else if (window.fileAPI?.copyItemWithPath) {
          const destPath = await window.fileAPI.copyItemWithPath(srcPath, targetDir);
          if (destPath) recordedCopies.push({ sourcePath: srcPath, destPath });
        } else if (window.fileAPI?.copyItem) {
          await window.fileAPI.copyItem(srcPath, targetDir);
        }
      }
      if (recordedMoves.length > 0) {
        pushFileHistoryOp({ kind: 'move', items: recordedMoves });
      }
      if (recordedCopies.length > 0) {
        pushFileHistoryOp({ kind: 'copy', items: recordedCopies });
      }
      if (overrideFiles.mode === 'cut') {
        setClipboardItem(null);
        setSystemClipboardFiles(null);
        await window.fileAPI?.clearClipboardFiles?.().catch(() => false);
      }
      onSelectMainDirectory(mainDir.path);
      return;
    }

    if (!clipboardItem) return;
    const recordedMoves: { sourcePath: string; destPath: string }[] = [];
    const recordedCopies: { sourcePath: string; destPath: string }[] = [];
    for (const clipItem of clipboardItem.items) {
      const srcPath = resolveItemFullPath(clipItem);
      if (!srcPath) continue;
      if (clipboardItem.mode === 'cut') {
        if (window.fileAPI?.moveItemWithPath) {
          const destPath = await window.fileAPI.moveItemWithPath(srcPath, targetDir);
          if (destPath) recordedMoves.push({ sourcePath: srcPath, destPath });
        } else if (window.fileAPI?.moveItem) {
          await window.fileAPI.moveItem(srcPath, targetDir);
        } else if (onMoveItem) {
          await onMoveItem(clipItem, targetDir);
        }
      } else {
        if (window.fileAPI?.copyItemWithPath) {
          const destPath = await window.fileAPI.copyItemWithPath(srcPath, targetDir);
          if (destPath) recordedCopies.push({ sourcePath: srcPath, destPath });
        } else if (window.fileAPI?.copyItem) {
          await window.fileAPI.copyItem(srcPath, targetDir);
        } else if (onCopyItem) {
          await onCopyItem(clipItem, targetDir);
        }
      }
    }
    if (recordedMoves.length > 0) {
      pushFileHistoryOp({ kind: 'move', items: recordedMoves });
    }
    if (recordedCopies.length > 0) {
      pushFileHistoryOp({ kind: 'copy', items: recordedCopies });
    }
    if (clipboardItem.mode === 'cut') {
      setClipboardItem(null);
      setSystemClipboardFiles(null);
      await window.fileAPI?.clearClipboardFiles?.().catch(() => false);
    }
    onSelectMainDirectory(mainDir.path);
  }, [clipboardItem, mainDir.path, onCopyItem, onMoveItem, onSelectMainDirectory, resolveItemFullPath]);

  const handlePasteShortcut = useCallback(async (targetDir: string) => {
    if (!targetDir) return;
    if (window.fileAPI?.getClipboardFiles) {
      try {
        const sysClip = await window.fileAPI.getClipboardFiles();
        if (sysClip && sysClip.paths.length > 0) {
          await pasteClipboardToDir(targetDir, sysClip);
          return;
        }
      } catch {
        // Fallback to in-app clipboard state
      }
    }
    if (clipboardItem) {
      await pasteClipboardToDir(targetDir);
    }
  }, [clipboardItem, pasteClipboardToDir]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (itemsToDelete.length > 0 || itemToRename || vaultToDelete) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.closest('input, textarea, select, [contenteditable="true"], .cm-editor, .xterm, [data-grid-editor]') || target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          if (canUndoFileOp()) {
            e.preventDefault();
            setContextMenu(null);
            void undoFileOp().then((changed) => {
              if (changed && mainDir.path) onSelectMainDirectory(mainDir.path);
            });
          }
          return;
        }
        if ((key === 'y' && !e.shiftKey) || (key === 'z' && e.shiftKey)) {
          if (canRedoFileOp()) {
            e.preventDefault();
            setContextMenu(null);
            void redoFileOp().then((changed) => {
              if (changed && mainDir.path) onSelectMainDirectory(mainDir.path);
            });
          }
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
        const key = e.key.toLowerCase();
        if (key === 'c' || key === 'x') {
          const inSidebar = Boolean(target && sidebarRef.current?.contains(target));
          const selectedText = window.getSelection()?.toString()?.trim() || '';
          if (!inSidebar && selectedText.length > 0) {
            return;
          }

          let itemsToClip: FileItem[] = [];
          if (selectedFileIds.size > 0) {
            itemsToClip = collectSelectedFiles();
          } else if (focusedItem) {
            itemsToClip = [focusedItem];
          } else if (
            activeFile &&
            sidebarRef.current &&
            (inSidebar || document.activeElement === document.body || sidebarRef.current.contains(document.activeElement))
          ) {
            itemsToClip = [activeFile];
          }

          if (itemsToClip.length > 0) {
            e.preventDefault();
            setContextMenu(null);
            void copyOrCutItems(itemsToClip, key === 'x' ? 'cut' : 'copy');
          }
          return;
        }

        if (key === 'v') {
          let targetDir = mainDir.path;
          if (!explicitRootFocus) {
            const refItem = focusedItem || activeFile;
            if (refItem) {
              if (refItem.type === 'folder') {
                targetDir = resolveItemFullPath(refItem) || mainDir.path;
              } else {
                const full = resolveItemFullPath(refItem);
                const lastSep = Math.max(full.lastIndexOf('/'), full.lastIndexOf('\\'));
                if (lastSep > 0) {
                  targetDir = full.substring(0, lastSep);
                }
              }
            }
          }
          if (targetDir) {
            e.preventDefault();
            setContextMenu(null);
            void handlePasteShortcut(targetDir);
          }
          return;
        }
      }

      if (e.key !== 'Delete') return;
      if (selectedFileIds.size > 0) {
        const selected = collectSelectedFiles();
        if (selected.length > 0) {
          e.preventDefault();
          setContextMenu(null);
          setItemsToDelete(selected);
        }
        return;
      }
      if (
        activeFile &&
        sidebarRef.current &&
        (sidebarRef.current.contains(target) || document.activeElement === document.body || sidebarRef.current.contains(document.activeElement))
      ) {
        e.preventDefault();
        setContextMenu(null);
        setItemsToDelete([activeFile]);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    activeFile,
    collectSelectedFiles,
    copyOrCutItems,
    explicitRootFocus,
    focusedItem,
    handlePasteShortcut,
    itemToRename,
    itemsToDelete.length,
    mainDir.path,
    resolveItemFullPath,
    selectedFileIds.size,
    vaultToDelete
  ]);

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

    if (isTauriRuntime()) {
      const fullPath = resolveItemFullPath(item);
      const pathsToDrag = (selectedFileIds.size > 0 && selectedFileIds.has(item.id))
        ? collectSelectedFiles().map(f => resolveItemFullPath(f)).filter(Boolean)
        : (fullPath ? [fullPath] : []);
      if (pathsToDrag.length > 0) {
        e.preventDefault();
        setDraggedItem(item);
        invoke('start_native_drag', {
          paths: pathsToDrag
        })
          .catch(() => {})
          .finally(() => {
            setDraggedItem(null);
          });
        return;
      }
    }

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
      const folderFullPath = resolveItemFullPath(folder);
      restoreAutoOpenedFolders(folderFullPath);

      if (dragHoverTimerRef.current) clearTimeout(dragHoverTimerRef.current);
      dragHoverTimerRef.current = setTimeout(() => {
        setExpandedFolders(prev => {
          if (prev[folder.id]) return prev;
          if (folderFullPath) dragAutoOpenedFoldersRef.current.set(folder.id, folderFullPath);
          return { ...prev, [folder.id]: true };
        });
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
    setIsRootDropTarget(false);
    restoreAutoOpenedFolders(resolveItemFullPath(targetFolder));
    dragAutoOpenedFoldersRef.current.clear();

    if (draggedItem && onMoveItem && draggedItem.id !== targetFolder.id) {
      await onMoveItem(draggedItem, targetFolder.path);
      setDraggedItem(null);
    }
  };

  const handleDragOverRoot = (e: React.DragEvent) => {
    if (!draggedItem || !mainDir.path) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDropTargetFolderId(null);
    restoreAutoOpenedFolders(null);
    if (!isRootDropTarget) setIsRootDropTarget(true);
  };

  const handleDragLeaveRoot = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsRootDropTarget(false);
      restoreAutoOpenedFolders(null);
    }
  };

  const handleDropOnRoot = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsRootDropTarget(false);
    setDropTargetFolderId(null);
    restoreAutoOpenedFolders(null);
    if (draggedItem && onMoveItem && mainDir.path) {
      await onMoveItem(draggedItem, mainDir.path);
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

    const padLeft = 8 + depth * 14;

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
            data-folder-id={file.id}
            data-folder-fullpath={resolveItemFullPath(file)}
            className={`tree-item-row folder-row ${isExpanded ? 'active-folder' : ''} ${isDropTarget ? 'drop-target' : ''} ${isContextTarget ? 'context-target' : ''}`}
            draggable={true}
            onDragStart={(e) => handleDragStart(e, file)}
            onDragOver={(e) => handleDragOverFolder(e, file)}
            onDragLeave={handleDragLeaveFolder}
            onDrop={(e) => handleDropOnFolder(e, file)}
            onClick={(e) => {
              treeViewportRef.current?.focus({ preventScroll: true });
              setFocusedItem(file);
              setExplicitRootFocus(false);
              toggleFolder(file.id, e);
            }}
            onContextMenu={(e) => {
              setExplicitRootFocus(false);
              handleContextMenu(e, file);
            }}
            style={{
              paddingLeft: padLeft,
              opacity: clipboardItem?.mode === 'cut' && clipboardItem.items.some(i => i.id === file.id) ? 0.55 : undefined
            }}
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
            <div
              className="folder-children-container"
              data-folder-id={file.id}
              data-folder-fullpath={resolveItemFullPath(file)}
              style={{ '--tree-depth': depth } as React.CSSProperties}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('.tree-item-row')) return;
                e.stopPropagation();
                treeViewportRef.current?.focus({ preventScroll: true });
                setFocusedItem(file);
                setExplicitRootFocus(false);
              }}
              onContextMenu={(e) => {
                if ((e.target as HTMLElement).closest('.tree-item-row')) return;
                e.stopPropagation();
                setFocusedItem(file);
                setExplicitRootFocus(false);
                handleContextMenu(e, file);
              }}
            >
              {sortedChildren.length > 0 ? (
                sortedChildren.map(child => renderFileRow(child, depth + 1))
              ) : (
                <div className="tree-empty-node" style={{ paddingLeft: padLeft + 22 }}>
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

    const isMultiSelected = selectedFileIds.has(file.id);

    return (
      <div 
        key={file.id} 
        data-file-id={file.id}
        draggable={!isMultiSelectMode}
        onDragStart={(e) => handleDragStart(e, file)}
        className={`tree-item-row file-row ${isActive ? 'active' : ''} ${isMultiSelected ? 'multi-selected' : ''} ${contextMenu?.item?.id === file.id ? 'context-target' : ''}`}
        style={{
          paddingLeft: padLeft,
          opacity: clipboardItem?.mode === 'cut' && clipboardItem.items.some(i => i.id === file.id) ? 0.55 : undefined
        }}
        onClick={(e) => {
          treeViewportRef.current?.focus({ preventScroll: true });
          setFocusedItem(file);
          setExplicitRootFocus(false);
          if (justFinishedMarqueeRef.current) {
            e.preventDefault();
            return;
          }
          if (isMultiSelectMode) {
            e.preventDefault();
            toggleFileSelection(file.id);
            return;
          }
          if (e.shiftKey) {
            e.preventDefault();
            setIsMultiSelectMode(true);
            toggleFileSelection(file.id);
            return;
          }
          if ((e.ctrlKey || e.metaKey) && selectedFileIds.size > 0) {
            e.preventDefault();
            toggleFileSelection(file.id);
            return;
          }
          if (selectedFileIds.size > 0 && selectedFileIds.has(file.id)) {
            e.preventDefault();
            e.stopPropagation();
            setContextMenu({
              x: e.clientX,
              y: e.clientY,
              clickX: e.clientX,
              clickY: e.clientY,
              item: null
            });
            return;
          }
          if (selectedFileIds.size > 0) {
            setSelectedFileIds(new Set());
          }
          if (e.ctrlKey || e.metaKey) {
            if (onOpenInNewTab) onOpenInNewTab(file);
            else onSelectFile(file);
          } else {
            onSelectFile(file);
          }
        }}
        onDoubleClick={(e) => {
          if (isMultiSelectMode) return;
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
          {file.type === 'code' && <CodeFileBadge fileName={file.name} extension={file.extension} size={13} />}
          {(file.type === 'csv' || file.type === 'xlsx' || ['csv', 'tsv', 'xlsx', 'xlsm', 'xlsb', 'xls', 'ods'].includes((file.extension || file.name.split('.').pop() || '').toLowerCase())) && <FileSpreadsheet size={13} className="file-icon icon-csv" style={{ color: '#22c55e' }} />}
          {(file.type === 'ipynb' || (file.extension || '').toLowerCase() === 'ipynb' || file.name.toLowerCase().endsWith('.ipynb')) && <FileCode size={13} className="file-icon icon-ipynb" style={{ color: '#f97316' }} />}
          {file.type === 'yt' && <VideoIcon size={13} className="file-icon icon-yt" style={{ color: '#ef4444' }} />}
          {file.type === 'other' && !['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'wma', 'weba', 'ipynb', 'csv', 'tsv', 'xlsx', 'xlsm', 'xlsb', 'xls', 'ods'].includes((file.extension || file.name.split('.').pop() || '').toLowerCase()) && <File size={13} className="file-icon icon-other" />}
          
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
          <div className="gemini-rail-logo" title={mainDir.name || 'DocLinker'}>
            <img
              src="/nodirlogo.png"
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = './nodirlogo.png'; }}
              alt="DocLinker"
              style={{ width: 24, height: 24, objectFit: 'contain' }}
            />
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside
      ref={sidebarRef}
      className="sidebar gemini-sidebar"
      style={{ userSelect: 'none' }}
      onDragOver={handleDragOverRoot}
      onDragLeave={handleDragLeaveRoot}
      onDrop={handleDropOnRoot}
    >
      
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
            className={`obsidian-vault-selector gemini-vault-pill ${isRootDropTarget ? 'drop-target-root' : ''}`}
            onClick={() => setShowVaultDropdown(!showVaultDropdown)}
            onDragOver={handleDragOverRoot}
            onDragLeave={handleDragLeaveRoot}
            onDrop={handleDropOnRoot}
            title="Click to Switch Vault (or Drop files to copy to Main Folder)"
            style={{ flex: 1, minWidth: 0, justifyContent: 'space-between' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flex: 1 }}>
              <img
                src="/nodirlogo.png"
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = './nodirlogo.png'; }}
                alt="DocLinker Logo"
                style={{ width: 20, height: 20, objectFit: 'contain', flexShrink: 0 }}
              />
              <span className="obsidian-vault-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {mainDir.name || 'Vault'}
              </span>
            </div>
            <ChevronDown size={12} className="obsidian-chevron" style={{ flexShrink: 0 }} />
          </div>
        </div>

        {/* Row 2: Unified Segmented Action Toolbar */}
        <div
          className="obsidian-header-actions"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            padding: 3,
            background: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-color)',
            borderRadius: 10,
          }}
        >
          <button 
            type="button" 
            className="obsidian-icon-btn" 
            onClick={() => onCreateNewNote()} 
            title="New File (Ctrl+N)"
            style={{ flex: 1, height: 26, borderRadius: 7 }}
          >
            <FilePlus size={14} strokeWidth={1.9} />
          </button>

          <div style={{ width: 1, height: 14, background: 'var(--border-color)', opacity: 0.65, flexShrink: 0 }} />

          <button 
            type="button" 
            className="obsidian-icon-btn"
            onClick={() => {
              setSortOrder(prev => prev === 'name' ? 'date' : prev === 'date' ? 'type' : 'name');
            }} 
            title={`Sort Order: ${sortOrder.toUpperCase()} (Click to cycle)`}
            style={{
              flex: 1.5,
              width: 'auto',
              height: 26,
              padding: '0 7px',
              gap: 4,
              borderRadius: 7,
              fontSize: '0.68rem',
              fontWeight: 600,
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
            }}
          >
            <ListFilter size={13} strokeWidth={1.9} />
            <span>{sortOrder === 'name' ? 'Name' : sortOrder === 'date' ? 'Date' : 'Type'}</span>
          </button>

          <div style={{ width: 1, height: 14, background: 'var(--border-color)', opacity: 0.65, flexShrink: 0 }} />

          <button 
            type="button" 
            className="obsidian-icon-btn" 
            onClick={(e) => {
              if (e.shiftKey) handleExpandAll();
              else handleCollapseAll();
            }} 
            title="Collapse Folders (Shift+Click to Expand All)"
            style={{ flex: 1, height: 26, borderRadius: 7 }}
          >
            <ChevronsDownUp size={14} strokeWidth={1.9} />
          </button>

          <div style={{ width: 1, height: 14, background: 'var(--border-color)', opacity: 0.65, flexShrink: 0 }} />

          <button 
            type="button" 
            className={`obsidian-icon-btn ${showSearchInput || searchQuery ? 'active' : ''}`} 
            onClick={() => setShowSearchInput(prev => !prev)} 
            title="Search Vault"
            style={{ flex: 1, height: 26, borderRadius: 7 }}
          >
            <Search size={14} strokeWidth={1.9} />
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

      {/* Ultra-Minimal Vault Switcher Popover */}
      {showVaultDropdown && (() => {
        const vaultList = (mainDir.allVaults && mainDir.allVaults.length > 0)
          ? mainDir.allVaults
          : (mainDir.name ? [{ name: mainDir.name, path: mainDir.path }] : []);

        return (
          <div className="simple-vault-dropdown" onClick={(e) => e.stopPropagation()}>
            <div className="simple-vault-list">
              {vaultList.length === 0 ? (
                <div className="simple-vault-empty">No vaults</div>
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
                        {isActive ? (
                          <FolderOpen size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                        ) : (
                          <Folder size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                        )}
                        <span className="simple-vault-title">{vault.name}</span>
                      </div>

                      <div className="simple-vault-actions">
                        <button
                          type="button"
                          className="simple-remove-btn"
                          onClick={(e) => promptRemoveVault(vault, e)}
                          title={`Remove ${vault.name}`}
                        >
                          <X size={11} />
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
              <FolderPlus size={13} />
              <span>Open Folder...</span>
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
              {counts.starredList.map(fav => {
                const isFavActive = activeFile ? (
                  (activeFile.fullPath && fav.fullPath && activeFile.fullPath === fav.fullPath) ||
                  (activeFile.path && fav.path && activeFile.path === fav.path) ||
                  activeFile.id === fav.id
                ) : false;
                return (
                <div
                  key={`star-${fav.id}`}
                  onClick={() => onSelectFile(fav)}
                  onContextMenu={(e) => handleContextMenu(e, fav)}
                  className={`tree-item-row file-row ${isFavActive ? 'active' : ''} ${contextMenu?.item?.id === fav.id ? 'context-target' : ''}`}
                  style={{ paddingLeft: 18 }}
                >
                  <div className="tree-row-content">
                    <Star size={11} className="starred-indicator" />
                    <span className="node-label-text">{fav.name}</span>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 6. Modern Section Header: Open Directory (Always Open) */}
      <div
        onContextMenu={(e) => handleContextMenu(e, null)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 10px 5px',
          marginTop: 2,
          borderTop: '1px solid var(--border-color)',
          userSelect: 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: '0.66rem',
            fontWeight: 700,
            letterSpacing: '0.07em',
            color: 'var(--text-dim)',
            textTransform: 'uppercase',
          }}
        >
          <span>Open Directory</span>
        </div>

        <button
          type="button"
          className="obsidian-icon-btn"
          onClick={() => onCreateNewFolder()}
          title="New Folder"
          style={{ width: 20, height: 20, borderRadius: 6 }}
        >
          <FolderPlus size={12} strokeWidth={1.9} />
        </button>
      </div>

      {/* 6b. Vault folder list — shows multiple folders, click to enter its files, drop a folder here to add it */}
      <div
        ref={vaultListRef}
        className={`sidebar-vault-list ${isVaultListDropTarget ? 'drop-target-vault-list' : ''}`}
        onContextMenu={(e) => handleContextMenu(e, null)}
      >
        {sidebarVaultList.map(vault => {
          const isVaultActive = vault.path === mainDir.path;
          return (
            <div
              key={vault.path}
              className={`sidebar-vault-row ${isVaultActive ? 'active' : ''}`}
              onClick={() => onSelectMainDirectory(vault.path)}
              title={vault.path}
            >
              {isVaultActive ? (
                <FolderOpen size={13} className="sidebar-vault-icon" />
              ) : (
                <Folder size={13} className="sidebar-vault-icon" />
              )}
              <span className="sidebar-vault-name">{vault.name}</span>
              <button
                type="button"
                className="sidebar-vault-remove"
                onClick={(e) => promptRemoveVault(vault, e)}
                title={`Remove ${vault.name}`}
              >
                <X size={11} />
              </button>
            </div>
          );
        })}
        <div
          className="sidebar-vault-add"
          onClick={() => onSelectMainDirectory()}
          title="Add folder as vault"
        >
          <FolderPlus size={13} />
          <span>Add Folder...</span>
        </div>
      </div>

      {/* 7. Hierarchical Folder Tree Stream */}
      <div
        ref={treeViewportRef}
        tabIndex={-1}
        className={`sidebar-tree-viewport ${isRootDropTarget ? 'drop-target-root' : ''}`}
        style={{ outline: 'none' }}
        onDragOver={handleDragOverRoot}
        onDragLeave={handleDragLeaveRoot}
        onDrop={handleDropOnRoot}
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          const target = e.target as HTMLElement;
          if (target.closest('button, input, textarea')) return;
          treeViewportRef.current?.focus({ preventScroll: true });
          const onRow = Boolean(target.closest('.tree-item-row'));
          // Allow drag-box selection anywhere in multi-select mode, with Shift+Drag, or from empty space
          if (!isMultiSelectMode && onRow && !e.shiftKey) return;

          const startX = e.clientX;
          const startY = e.clientY;
          const baseSelection = e.ctrlKey || e.metaKey || e.shiftKey ? new Set(selectedFileIds) : new Set<string>();
          let draggingBox = false;
          let latestSelectedCount = baseSelection.size;

          const onMove = (ev: MouseEvent) => {
            const dx = ev.clientX - startX;
            const dy = ev.clientY - startY;
            if (!draggingBox && Math.hypot(dx, dy) < 6) return;
            if (!draggingBox) {
              draggingBox = true;
            }

            const left = Math.min(startX, ev.clientX);
            const top = Math.min(startY, ev.clientY);
            const width = Math.abs(dx);
            const height = Math.abs(dy);
            const right = left + width;
            const bottom = top + height;
            setMarqueeRect({ left, top, width, height });

            const host = treeViewportRef.current;
            if (!host) return;
            const nextSelected = new Set(baseSelection);
            const rows = host.querySelectorAll<HTMLElement>('[data-file-id]');
            rows.forEach((rowEl) => {
              const id = rowEl.dataset.fileId;
              if (!id) return;
              const r = rowEl.getBoundingClientRect();
              const intersects = r.right >= left && r.left <= right && r.bottom >= top && r.top <= bottom;
              if (intersects) {
                nextSelected.add(id);
              }
            });
            latestSelectedCount = nextSelected.size;
            setSelectedFileIds(nextSelected);
          };

          const onUp = (ev: MouseEvent) => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            setMarqueeRect(null);
            if (draggingBox) {
              justFinishedMarqueeRef.current = true;
              setTimeout(() => {
                justFinishedMarqueeRef.current = false;
              }, 80);
              if (latestSelectedCount > 0) {
                setContextMenu({
                  x: ev.clientX,
                  y: ev.clientY,
                  clickX: ev.clientX,
                  clickY: ev.clientY,
                  item: null
                });
              }
            } else if (!ev.ctrlKey && !ev.metaKey && !ev.shiftKey) {
              setSelectedFileIds(new Set());
              setIsMultiSelectMode(false);
              if (!target.closest('.tree-item-row') && !target.closest('.folder-children-container')) {
                setFocusedItem(null);
                setExplicitRootFocus(true);
              }
            }
          };

          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        }}
        onContextMenu={(e) => {
          if (!(e.target as HTMLElement).closest('.tree-item-row') && !(e.target as HTMLElement).closest('.folder-children-container')) {
            setFocusedItem(null);
            setExplicitRootFocus(true);
          }
          handleContextMenu(e, null);
        }}
      >
        {sortedRootFiles.length > 0 ? (
          sortedRootFiles.map(item => renderFileRow(item, 0))
        ) : (
          <div className="tree-empty-message">
            No items found.
          </div>
        )}
      </div>

      {/* Marquee Drag-Select Box */}
      {marqueeRect && createPortal(
        <div
          style={{
            position: 'fixed',
            left: marqueeRect.left,
            top: marqueeRect.top,
            width: marqueeRect.width,
            height: marqueeRect.height,
            border: '1px solid color-mix(in srgb, var(--primary) 80%, transparent)',
            background: 'color-mix(in srgb, var(--primary) 10%, transparent)',
            borderRadius: 3,
            pointerEvents: 'none',
            zIndex: 9999,
          }}
        />,
        document.body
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
              {selectedFileIds.size > 0 && (
                <>
                  <button
                    className="minimal-menu-item"
                    onClick={() => {
                      handleOpenSelectedFiles();
                      setContextMenu(null);
                    }}
                  >
                    <ExternalLink size={14} style={{ color: 'var(--primary)' }} />
                    <span className="menu-label" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                      Open Selected ({selectedFileIds.size})
                    </span>
                  </button>
                  <button
                    className="minimal-menu-item"
                    onClick={() => {
                      const selected = collectSelectedFiles();
                      if (selected.length > 0) {
                        void copyOrCutItems(selected, 'cut');
                      }
                      setSelectedFileIds(new Set());
                      setIsMultiSelectMode(false);
                      setContextMenu(null);
                    }}
                  >
                    <Scissors size={14} />
                    <span className="menu-label">Move (Cut) Selected ({selectedFileIds.size})</span>
                  </button>
                  <button
                    className="minimal-menu-item"
                    onClick={() => {
                      const selected = collectSelectedFiles();
                      if (selected.length > 0) {
                        void copyOrCutItems(selected, 'copy');
                      }
                      setSelectedFileIds(new Set());
                      setIsMultiSelectMode(false);
                      setContextMenu(null);
                    }}
                  >
                    <Copy size={14} />
                    <span className="menu-label">Copy Selected ({selectedFileIds.size})</span>
                  </button>
                  <button
                    className="minimal-menu-item destructive"
                    onClick={() => {
                      const selected = collectSelectedFiles();
                      if (selected.length > 0) {
                        setItemsToDelete(selected);
                      }
                      setContextMenu(null);
                    }}
                  >
                    <Trash2 size={14} />
                    <span className="menu-label">Delete Selected ({selectedFileIds.size})</span>
                  </button>
                  <button
                    className="minimal-menu-item"
                    onClick={() => {
                      setSelectedFileIds(new Set());
                      setIsMultiSelectMode(false);
                      setContextMenu(null);
                    }}
                  >
                    <X size={14} />
                    <span className="menu-label">Clear Selection</span>
                  </button>
                  <div className="minimal-menu-divider" />
                </>
              )}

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

              {mainDir.path && (
                <button
                  className="minimal-menu-item"
                  onClick={() => {
                    openFolderInExplorer(mainDir.path);
                    setContextMenu(null);
                  }}
                >
                  <FolderOpen size={14} />
                  <span className="menu-label">Open in File Explorer</span>
                </button>
              )}

              {(clipboardItem || (systemClipboardFiles && systemClipboardFiles.paths.length > 0)) && (() => {
                const pasteCount = systemClipboardFiles?.paths.length || clipboardItem?.items.length || 0;
                return (
                <>
                  <div className="minimal-menu-divider" />
                  <button
                    className="minimal-menu-item"
                    onClick={async () => {
                      if (mainDir.path) {
                        await pasteClipboardToDir(mainDir.path, systemClipboardFiles);
                      }
                      setContextMenu(null);
                    }}
                  >
                    <Clipboard size={14} />
                    <span className="menu-label">
                      Paste {pasteCount > 1 ? `${pasteCount} Items ` : ''}into Vault
                    </span>
                    <span className="menu-shortcut">Ctrl+V</span>
                  </button>
                </>
                );
              })()}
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

              <button
                className="minimal-menu-item"
                onClick={() => {
                  openFolderInExplorer(resolveItemFullPath(menuItem));
                  setContextMenu(null);
                }}
              >
                <FolderOpen size={14} />
                <span className="menu-label">Open in File Explorer</span>
              </button>
            </>
          ) : (
            <>
              {selectedFileIds.size > 0 && (
                <>
                  <button
                    className="minimal-menu-item"
                    onClick={() => {
                      handleOpenSelectedFiles();
                      setContextMenu(null);
                    }}
                  >
                    <ExternalLink size={14} style={{ color: 'var(--primary)' }} />
                    <span className="menu-label" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                      Open Selected ({selectedFileIds.size})
                    </span>
                  </button>
                  <button
                    className="minimal-menu-item"
                    onClick={() => {
                      const selected = collectSelectedFiles();
                      if (selected.length > 0) {
                        void copyOrCutItems(selected, 'cut');
                      }
                      setSelectedFileIds(new Set());
                      setIsMultiSelectMode(false);
                      setContextMenu(null);
                    }}
                  >
                    <Scissors size={14} />
                    <span className="menu-label">Move (Cut) Selected ({selectedFileIds.size})</span>
                  </button>
                  <button
                    className="minimal-menu-item"
                    onClick={() => {
                      const selected = collectSelectedFiles();
                      if (selected.length > 0) {
                        void copyOrCutItems(selected, 'copy');
                      }
                      setSelectedFileIds(new Set());
                      setIsMultiSelectMode(false);
                      setContextMenu(null);
                    }}
                  >
                    <Copy size={14} />
                    <span className="menu-label">Copy Selected ({selectedFileIds.size})</span>
                  </button>
                  <button
                    className="minimal-menu-item destructive"
                    onClick={() => {
                      const selected = collectSelectedFiles();
                      if (selected.length > 0) {
                        setItemsToDelete(selected);
                      }
                      setContextMenu(null);
                    }}
                  >
                    <Trash2 size={14} />
                    <span className="menu-label">Delete Selected ({selectedFileIds.size})</span>
                  </button>
                  <div className="minimal-menu-divider" />
                </>
              )}

              <button
                className="minimal-menu-item"
                onClick={() => {
                  setIsMultiSelectMode(true);
                  toggleFileSelection(menuItem.id);
                  setContextMenu(null);
                }}
              >
                <CheckSquare size={14} />
                <span className="menu-label">
                  {selectedFileIds.has(menuItem.id) ? 'Deselect File' : 'Select for Multi-Open'}
                </span>
                <span className="menu-shortcut">Shift+Click</span>
              </button>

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

              <button
                className="minimal-menu-item"
                onClick={() => {
                  const full = resolveItemFullPath(menuItem);
                  const parentDir = full.replace(/[\\/][^\\/]+$/, '') || mainDir.path;
                  openFolderInExplorer(parentDir);
                  setContextMenu(null);
                }}
              >
                <FolderOpen size={14} />
                <span className="menu-label">Open Folder in Explorer</span>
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
              void copyOrCutItems([menuItem], 'cut');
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
              void copyOrCutItems([menuItem], 'copy');
              setContextMenu(null);
            }}
          >
            <Copy size={14} />
            <span className="menu-label">Copy</span>
            <span className="menu-shortcut">Ctrl+C</span>
          </button>

          {/* Paste Item */}
          {(clipboardItem || (systemClipboardFiles && systemClipboardFiles.paths.length > 0)) && (() => {
            const pasteCount = systemClipboardFiles?.paths.length || clipboardItem?.items.length || 0;
            return (
            <button
              className="minimal-menu-item"
              onClick={async () => {
                const isFolder = menuItem.type === 'folder';
                let targetDir = mainDir.path;

                if (isFolder) {
                  targetDir = resolveItemFullPath(menuItem) || mainDir.path;
                } else {
                  const full = resolveItemFullPath(menuItem);
                  const lastSep = Math.max(full.lastIndexOf('/'), full.lastIndexOf('\\'));
                  targetDir = lastSep > 0 ? full.substring(0, lastSep) : mainDir.path;
                }

                if (targetDir) {
                  await pasteClipboardToDir(targetDir, systemClipboardFiles);
                }
                setContextMenu(null);
              }}
            >
              <Clipboard size={14} />
              <span className="menu-label">
                Paste {pasteCount > 1 ? `${pasteCount} Items ` : ''}into {menuItem.type === 'folder' ? menuItem.name : 'Folder'}
              </span>
              <span className="menu-shortcut">Ctrl+V</span>
            </button>
            );
          })()}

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
              setItemsToDelete([menuItem]);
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
      {itemsToDelete.length > 0 && createPortal(
        <div className="modal-overlay" onClick={closeDeleteModal} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', zIndex: 9999999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div ref={deleteModalRef} onClick={(e) => e.stopPropagation()} style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 24, maxWidth: 420, width: '90%', boxShadow: '0 20px 50px rgba(0,0,0,0.5)', animation: 'modalSlideIn 0.18s ease-out' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#ef4444', marginBottom: 12 }}>
              <AlertTriangle size={24} />
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>Confirm Deletion</h3>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: 20 }}>
              {itemsToDelete.length === 1 ? (
                <>
                  Are you sure you want to delete <strong style={{ color: 'var(--text-main)' }}>{itemsToDelete[0].name}</strong>?
                  {itemsToDelete[0].type === 'folder' && ' All notes and subfolders inside will also be permanently removed.'}
                </>
              ) : (
                <>
                  Are you sure you want to delete <strong style={{ color: 'var(--text-main)' }}>{itemsToDelete.length} selected files</strong>? This action cannot be undone.
                </>
              )}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="tool-btn" style={{ padding: '8px 16px', fontWeight: 700 }} onClick={closeDeleteModal}>Cancel</button>
              <button ref={deleteConfirmBtnRef} type="button" style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '8px 16px', fontWeight: 700, borderRadius: 8, cursor: 'pointer' }} onClick={confirmDelete}>Delete</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Rename Item Modal (React Portal - Center Screen) */}
      {itemToRename && createPortal(
        <div className="modal-overlay" onClick={closeRenameModal} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', zIndex: 9999999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <form ref={renameModalRef} onClick={(e) => e.stopPropagation()} onSubmit={handleConfirmRename} style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 24, maxWidth: 420, width: '90%', boxShadow: '0 20px 50px rgba(0,0,0,0.5)', animation: 'modalSlideIn 0.18s ease-out' }}>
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
        <div className="modal-overlay" onClick={closeVaultDeleteModal} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', zIndex: 9999999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <form ref={vaultDeleteModalRef} onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); confirmVaultDelete(); }} style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 24, maxWidth: 440, width: '90%', boxShadow: '0 24px 60px rgba(0,0,0,0.6)', animation: 'modalSlideIn 0.18s ease-out' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#ef4444', marginBottom: 14 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(239, 68, 68, 0.14)', border: '1px solid rgba(239, 68, 68, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertTriangle size={22} style={{ color: '#ef4444' }} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 850, color: 'var(--text-main)' }}>Remove Vault</h3>
                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Confirm vault removal from DocLinker</span>
              </div>
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: 16 }}>
              To unregister and remove this vault from DocLinker, please type <strong style={{ color: '#ef4444' }}>{vaultToDelete.name}</strong> below:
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
});

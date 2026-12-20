import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Sidebar } from './components/Sidebar';
import { HeaderBar } from './components/HeaderBar';
import { TabBar } from './components/TabBar';
import { MarkdownViewer } from './components/MarkdownViewer';
import { PdfViewer } from './components/PdfViewer';
import { DocxViewer } from './components/DocxViewer';
import { XlsxViewer } from './components/XlsxViewer';
import { PptxViewer } from './components/PptxViewer';
import { HtmlViewer } from './components/HtmlViewer';
import { ImageViewer } from './components/ImageViewer';
import { SvgViewer } from './components/SvgViewer';
import { VideoViewer } from './components/VideoViewer';
import { AudioViewer } from './components/AudioViewer';
import { YtViewer } from './components/YtViewer';
import { CodeEditor } from './components/CodeEditor';
import { CsvViewer } from './components/CsvViewer';
import { JupyterViewer } from './components/JupyterViewer';
import { DashboardOverview } from './components/DashboardOverview';
import { FlashcardsModal } from './components/FlashcardsModal';
import { CreateNoteModal } from './components/CreateNoteModal';
import { CreateFolderModal } from './components/CreateFolderModal';
import { QuickSearchModal } from './components/QuickSearchModal';
import { SettingsModal } from './components/SettingsModal';
import { ArrowLeftRight, Maximize2, Minimize2, X } from 'lucide-react';
import type { FileItem, FileType, MainDirectory, ReadingSettings, ViewMode, SplitLayoutMode } from './types';
import { EMPTY_MAIN_DIRECTORY } from './utils/sampleData';
import { 
  openMainDirectoryFromDisk, 
  getSavedMainDirectoryOnLaunch, 
  saveFileToDisk, 
  createNewMarkdownFile,
  createNewFolder,
  ensureFileContentLoaded,
  deleteItemFromDisk,
  renameItemOnDisk,
  removeVaultFromSavedList,
  getFileType,
  resolveRelativeFilePath
} from './utils/fileSystem';
import { getGlobalSession, saveGlobalSession, flushPendingStateSaves } from './utils/stateMemory';
import { clearMarkdownRenderCache } from './utils/markdownUtils';
import { pushFileHistoryOp } from './utils/fileHistory';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { isTauriRuntime } from './utils/craftViewers';
import {
  registerCurrentWindowHeartbeat,
  consumeDetachedTabOnMount,
  subscribeToIncomingTabTransfers,
  sendTabToTargetWindow,
  detachTabToNewWindow,
  getOtherRegisteredWindows,
  type WindowBoundsInfo
} from './utils/windowTabs';

export function App() {
  const [mainDir, setMainDir] = useState<MainDirectory>(EMPTY_MAIN_DIRECTORY);
  const [activeFile, setActiveFile] = useState<FileItem | null>(null);
  const [openTabs, setOpenTabs] = useState<FileItem[]>([]);
  const [recentFiles, setRecentFiles] = useState<FileItem[]>(() => {
    try {
      const raw = localStorage.getItem('notestack_recent_files_v1');
      return raw ? (JSON.parse(raw) as FileItem[]) : [];
    } catch {
      return [];
    }
  });
  const mruTabStackRef = useRef<string[]>([]);
  const recentlyClosedTabsRef = useRef<FileItem[]>([]);

  // Keep only the active tab, pinned/audio tabs, and up to 8 MRU tabs mounted in the DOM
  const MAX_MOUNTED_TABS = 8;
  const mountedTabKeys = useMemo(() => {
    const keys = new Set<string>();
    if (activeFile) {
      keys.add(activeFile.tabId || activeFile.id);
    }
    for (const k of mruTabStackRef.current) {
      if (keys.size >= MAX_MOUNTED_TABS) break;
      keys.add(k);
    }
    for (const t of openTabs) {
      const k = t.tabId || t.id;
      if (t.isPinned || t.type === 'audio') {
        keys.add(k);
      }
      if (keys.size < MAX_MOUNTED_TABS) {
        keys.add(k);
      }
    }
    return keys;
  }, [openTabs, activeFile]);
  const [viewMode, setViewMode] = useState<ViewMode>('dashboard');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [showFlashcards, setShowFlashcards] = useState<boolean>(false);
  const [showQuickSearch, setShowQuickSearch] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);

  // Obsidian-style: toggle .is-scrolling on body during active scroll to disable expensive CSS effects
  useEffect(() => {
    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    const handleGlobalScroll = () => {
      if (!document.body.classList.contains('is-scrolling')) {
        document.body.classList.add('is-scrolling');
      }
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        document.body.classList.remove('is-scrolling');
      }, 150);
    };
    document.addEventListener('scroll', handleGlobalScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener('scroll', handleGlobalScroll, { capture: true });
      if (scrollTimer) clearTimeout(scrollTimer);
    };
  }, []);

  // Keep UI chrome non-copyable and disable default browser context menu outside editable/document text
  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const allowNativeMenu = Boolean(
        target.closest(
          'input, textarea, [contenteditable="true"], .cm-editor, .rendered-markdown, .craft-text-layer, .docx-rendered-content, .jnb-output'
        )
      );
      if (!allowNativeMenu) {
        e.preventDefault();
      }
    };
    document.addEventListener('contextmenu', handleContextMenu);
    return () => document.removeEventListener('contextmenu', handleContextMenu);
  }, []);

  // Flush pending debounced state saves to storage before window unload or visibility hide
  useEffect(() => {
    const handleUnloadFlush = () => {
      flushPendingStateSaves();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingStateSaves();
      }
    };
    window.addEventListener('beforeunload', handleUnloadFlush);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', handleUnloadFlush);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);
  
  // Sidebar Resizing & Visibility State
  const [isSidebarVisible, setIsSidebarVisible] = useState<boolean>(true);
  const [sidebarWidth, setSidebarWidth] = useState<number>(260);
  const isDraggingSidebarResizer = useRef<boolean>(false);

  // 2-Pane Split Layout State ('single' | 'split')
  const [splitCount, setSplitCount] = useState<SplitLayoutMode>('single');
  const [splitRatio, setSplitRatio] = useState<number>(50); // % ratio for 2-pane split
  const [maximizedPaneIdx, setMaximizedPaneIdx] = useState<0 | 1 | null>(null);
  const [paneActiveFileIds, setPaneActiveFileIds] = useState<[string | null, string | null]>([null, null]);
  const [activePaneIdx, setActivePaneIdx] = useState<0 | 1>(0);
  const isDraggingSplitter = useRef<boolean>(false);
  const isSidebarVisibleRef = useRef<boolean>(isSidebarVisible);
  const sidebarWidthRef = useRef<number>(sidebarWidth);
  const resizeRafRef = useRef<number | null>(null);

  useEffect(() => {
    isSidebarVisibleRef.current = isSidebarVisible;
  }, [isSidebarVisible]);

  useEffect(() => {
    sidebarWidthRef.current = sidebarWidth;
  }, [sidebarWidth]);
  
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [showCreateFolderModal, setShowCreateFolderModal] = useState<boolean>(false);
  const [targetModuleName, setTargetModuleName] = useState<string | undefined>(undefined);

  const [settings, setSettings] = useState<ReadingSettings>(() => {
    let savedTheme: any = 'light';
    let savedHideDotFolders = true;
    let savedUiScale = 100;
    try {
      savedTheme = localStorage.getItem('notestack_permanent_theme_v2') || 'light';
      const rawHide = localStorage.getItem('notestack_hide_dot_folders_v1');
      if (rawHide !== null) savedHideDotFolders = rawHide === 'true';
      const rawScale = Number(localStorage.getItem('notestack_ui_scale_v1'));
      if (rawScale >= 75 && rawScale <= 150) savedUiScale = rawScale;
    } catch {}
    return {
      theme: savedTheme,
      fontSize: 16,
      lineHeight: 1.7,
      fontFamily: 'Inter',
      bionicReading: false,
      showToc: true,
      speedReadingActive: false,
      speedReadingWpm: 300,
      hideDotFolders: savedHideDotFolders,
      uiScale: savedUiScale
    };
  });

  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [disableSidebarTransition, setDisableSidebarTransition] = useState<boolean>(true);
  const isSessionLoadedRef = useRef<boolean>(false);
  const isSecondaryWindowRef = useRef<boolean>(false);

  useEffect(() => {
    async function loadSavedDirectory() {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const isBlankNewWindow = searchParams.get('newWindow') === '1';
        const detachedTab = consumeDetachedTabOnMount();
        const otherRegistered = getOtherRegisteredWindows();
        const tauriWindows = isTauriRuntime()
          ? await invoke<WindowBoundsInfo[]>('get_open_windows').catch(() => [] as WindowBoundsInfo[])
          : [];
        const isSecondaryWindow =
          isBlankNewWindow ||
          Boolean(detachedTab) ||
          otherRegistered.length > 0 ||
          tauriWindows.length > 1;

        if (isSecondaryWindow) {
          isSecondaryWindowRef.current = true;
          if (isBlankNewWindow) {
            window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
          }
        }
        const launchFiles = isTauriRuntime()
          ? await invoke<FileItem[]>('get_launch_files').catch(() => [] as FileItem[])
          : [];

        if (launchFiles.length > 0 && !detachedTab?.file) {
          isSecondaryWindowRef.current = true;
          setIsSidebarVisible(false);

          const flattenAllMediaFiles = (items: FileItem[]): FileItem[] => {
            const res: FileItem[] = [];
            for (const item of items) {
              if (item.type !== 'folder') res.push(item);
              if (item.children) res.push(...flattenAllMediaFiles(item.children));
            }
            return res;
          };

          const openedLaunchTabs: FileItem[] = [];
          for (let i = 0; i < launchFiles.length; i++) {
            const loaded = await ensureFileContentLoaded(launchFiles[i]);
            const uniqueTabId = `tab_launch_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`;
            openedLaunchTabs.push({
              ...loaded,
              tabId: uniqueTabId
            });
          }

          let importedMediaFiles: FileItem[] = [];
          const primaryLaunch = openedLaunchTabs[0];
          const primaryType = primaryLaunch ? getFileType(primaryLaunch.name).type : 'other';
          if (
            primaryLaunch?.fullPath &&
            (primaryType === 'image' || primaryType === 'audio' || primaryType === 'video') &&
            window.fileAPI?.scanDirectory
          ) {
            try {
              const parentDir = primaryLaunch.fullPath.replace(/[\\/][^\\/]+$/, '');
              if (parentDir) {
                const scanned = isTauriRuntime()
                  ? await invoke<any>('scan_directory', { dirPath: parentDir, persist: false })
                  : await window.fileAPI.scanDirectory(parentDir);
                const dirItems: FileItem[] = Array.isArray(scanned) ? scanned : (scanned?.files || []);
                const flat = flattenAllMediaFiles(dirItems);
                importedMediaFiles = flat.filter((item) => {
                  const t = getFileType(item.name).type;
                  if (t === primaryType) return true;
                  if (primaryType === 'audio' && t === 'image') {
                    return /^(cover|folder|album|front|art)\b/i.test(item.name.replace(/\.[^.]+$/, ''));
                  }
                  return false;
                });
              }
            } catch {}
          }

          setMainDir({
            ...EMPTY_MAIN_DIRECTORY,
            name: 'DocLinker',
            path: '',
            subDirectories: [],
            files: importedMediaFiles,
            allVaults: []
          });

          if (openedLaunchTabs.length > 0) {
            const target = openedLaunchTabs[0];
            setOpenTabs(openedLaunchTabs);
            setActiveFile(target);
            setPaneActiveFileIds([target.tabId || target.id, null]);
            setViewMode('preview');
            isSessionLoadedRef.current = true;
            return;
          }
        }

        const savedDir = await getSavedMainDirectoryOnLaunch();
        const normalizePath = (p?: string) => (p || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').toLowerCase();

        const flattenAllFiles = (items: FileItem[]): FileItem[] => {
          const res: FileItem[] = [];
          for (const item of items) {
            if (item.type !== 'folder') res.push(item);
            if (item.children) res.push(...flattenAllFiles(item.children));
          }
          return res;
        };

        const allVaultFiles = savedDir ? flattenAllFiles(savedDir.files) : [];
        if (savedDir) {
          setMainDir(savedDir);
        }

        if (isSecondaryWindow && !detachedTab?.file && launchFiles.length === 0) {
          setOpenTabs([]);
          setActiveFile(null);
          setPaneActiveFileIds([null, null]);
          setViewMode('dashboard');
          isSessionLoadedRef.current = true;
          return;
        }

        const session = savedDir ? getGlobalSession() : null;
        const restoredTabs: FileItem[] = [];

        if (savedDir && session?.openTabPaths && session.openTabPaths.length > 0) {
          for (let i = 0; i < session.openTabPaths.length; i++) {
            const pathKey = session.openTabPaths[i];
            const matched = allVaultFiles.find(item => 
              normalizePath(item.fullPath) === normalizePath(pathKey) ||
              normalizePath(item.path) === normalizePath(pathKey) ||
              item.id === pathKey ||
              normalizePath(item.name) === normalizePath(pathKey)
            );
            if (matched) {
              const loaded = await ensureFileContentLoaded(matched);
              const uniqueTabId = `tab_${loaded.id}_restored_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`;
              restoredTabs.push({
                ...loaded,
                tabId: uniqueTabId
              });
            }
          }
        }

        if (detachedTab?.file) {
          const loaded = await ensureFileContentLoaded(detachedTab.file);
          const uniqueTabId = `tab_detached_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
          const tabInstance: FileItem = {
            ...loaded,
            tabId: uniqueTabId
          };
          setOpenTabs([tabInstance]);
          setActiveFile(tabInstance);
          setPaneActiveFileIds([uniqueTabId, null]);
          setViewMode(detachedTab.viewMode || 'preview');
          isSessionLoadedRef.current = true;
          return;
        }

        if (launchFiles.length > 0) {
          const openedLaunchTabs: FileItem[] = [];
          for (let i = 0; i < launchFiles.length; i++) {
            const extFile = launchFiles[i];
            const normExt = normalizePath(extFile.fullPath);
            const existingTab = restoredTabs.find(t => normalizePath(t.fullPath) === normExt);
            if (existingTab) {
              openedLaunchTabs.push(existingTab);
              continue;
            }
            const vaultMatch = allVaultFiles.find(item => normalizePath(item.fullPath) === normExt);
            const loaded = await ensureFileContentLoaded(vaultMatch || extFile);
            const uniqueTabId = `tab_launch_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`;
            const tabInstance: FileItem = {
              ...loaded,
              tabId: uniqueTabId
            };
            restoredTabs.push(tabInstance);
            openedLaunchTabs.push(tabInstance);
          }

          if (openedLaunchTabs.length > 0) {
            const target = openedLaunchTabs[0];
            setOpenTabs(restoredTabs);
            setActiveFile(target);
            setPaneActiveFileIds([target.tabId || target.id, null]);
            setViewMode('preview');
            isSessionLoadedRef.current = true;
            return;
          }
        }

        if (savedDir && session) {
          const wasDashboard = session.lastViewMode === 'dashboard' || !session.lastActiveFilePath;

          // 1. Restore all open tabs if openTabPaths exist
          if (restoredTabs.length > 0) {
            setOpenTabs(restoredTabs);

            if (wasDashboard) {
              setActiveFile(null);
              setPaneActiveFileIds(['dashboard', null]);
              setViewMode('dashboard');
            } else {
              let activeToSet = restoredTabs[0];
              if (session.lastActiveFilePath) {
                const activeMatched = restoredTabs.find(t => 
                  normalizePath(t.fullPath) === normalizePath(session.lastActiveFilePath) ||
                  normalizePath(t.path) === normalizePath(session.lastActiveFilePath)
                );
                if (activeMatched) activeToSet = activeMatched;
              }

              setActiveFile(activeToSet);
              setPaneActiveFileIds([activeToSet.tabId || activeToSet.id, null]);

              if (session.lastViewMode) {
                setViewMode(session.lastViewMode as ViewMode);
              } else {
                setViewMode('preview');
              }
            }
            isSessionLoadedRef.current = true;
            return;
          }

          // 2. Fallback: restore single last active file if openTabPaths was not saved yet
          if (!wasDashboard && session.lastActiveFilePath) {
            const matched = allVaultFiles.find(item => 
              normalizePath(item.fullPath) === normalizePath(session.lastActiveFilePath) ||
              normalizePath(item.path) === normalizePath(session.lastActiveFilePath)
            );
            if (matched) {
              const loaded = await ensureFileContentLoaded(matched);
              setActiveFile(loaded);
              setOpenTabs([loaded]);
              setPaneActiveFileIds([loaded.tabId || loaded.id, null]);
              if (session.lastViewMode) {
                setViewMode(session.lastViewMode as ViewMode);
              } else {
                setViewMode('preview');
              }
            }
          }
        }
      } finally {
        isSessionLoadedRef.current = true;
        setIsInitialLoading(false);
        requestAnimationFrame(() => setDisableSidebarTransition(false));
      }
    }
    loadSavedDirectory();
  }, []);

  // Multi-window tab transfer registration & listener
  useEffect(() => {
    const stopHeartbeat = registerCurrentWindowHeartbeat();
    const stopListener = subscribeToIncomingTabTransfers(async (incomingFile, incomingViewMode) => {
      const loaded = await ensureFileContentLoaded(incomingFile);
      const uniqueTabId = `tab_xfer_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const tabInstance: FileItem = {
        ...loaded,
        tabId: uniqueTabId
      };
      setOpenTabs(prev => [...prev, tabInstance]);
      setActiveFile(tabInstance);
      setPaneActiveFileIds(prev => [uniqueTabId, prev[1]]);
      if (incomingViewMode && incomingViewMode !== 'dashboard') {
        setViewMode(incomingViewMode);
      } else {
        setViewMode('preview');
      }
    });
    return () => {
      stopHeartbeat();
      stopListener();
    };
  }, [ensureFileContentLoaded]);

  useEffect(() => {
    if (!isSessionLoadedRef.current || isSecondaryWindowRef.current) return; // Prevent overwriting stored session on initial mount or secondary windows!

    saveGlobalSession({
      lastActiveFilePath: activeFile ? (activeFile.fullPath || activeFile.path) : undefined,
      lastViewMode: viewMode,
      openTabPaths: openTabs.map(t => t.fullPath || t.path || t.id),
      activeTabId: activeFile ? (activeFile.tabId || activeFile.id) : undefined
    });
  }, [activeFile, viewMode, openTabs]);

  useEffect(() => {
    document.body.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    const scale = Math.min(150, Math.max(75, settings.uiScale ?? 100));
    try {
      localStorage.setItem('notestack_ui_scale_v1', String(scale));
    } catch {}
    if (isTauriRuntime()) {
      getCurrentWebview()
        .setZoom(scale / 100)
        .catch(() => {
          (document.documentElement.style as unknown as { zoom: string }).zoom = `${scale / 100}`;
        });
    } else {
      (document.documentElement.style as unknown as { zoom: string }).zoom = `${scale / 100}`;
    }
  }, [settings.uiScale]);

  // Real-time live synchronization for file system changes
  useEffect(() => {
    if (!window.fileAPI) return;

    const unSubVault = window.fileAPI.onVaultUpdated?.((updatedDir) => {
      setMainDir(prev => ({
        ...prev,
        name: updatedDir.name || prev.name,
        path: updatedDir.path || prev.path,
        subDirectories: updatedDir.subDirectories || prev.subDirectories,
        files: updatedDir.files || prev.files,
        allVaults: updatedDir.allVaults || prev.allVaults
      }));
    });

    const unSubFile = window.fileAPI.onFileChanged?.(({ fullPath, content }) => {
      if (!fullPath || content === undefined) return;
      const norm = (p?: string) => (p || '').replace(/\\/g, '/').toLowerCase();
      const targetNorm = norm(fullPath);

      // Invalidate markdown render cache so changes render instantly without manual refresh
      clearMarkdownRenderCache();

      setOpenTabs(prev => prev.map(tab => {
        if (norm(tab.fullPath) === targetNorm || norm(tab.path) === targetNorm) {
          return { ...tab, content };
        }
        return tab;
      }));

      setActiveFile(prev => {
        if (prev && (norm(prev.fullPath) === targetNorm || norm(prev.path) === targetNorm)) {
          return { ...prev, content };
        }
        return prev;
      });

      // Also update mainDir files tree item content in real-time
      setMainDir(prev => {
        const updateItem = (items: FileItem[]): FileItem[] => {
          return items.map(item => {
            if (item.type === 'folder' && item.children) {
              return { ...item, children: updateItem(item.children) };
            }
            if (norm(item.fullPath) === targetNorm || norm(item.path) === targetNorm) {
              return { ...item, content, lastModified: Date.now() };
            }
            return item;
          });
        };
        return { ...prev, files: updateItem(prev.files) };
      });
    });

    const unSubDelete = (window.fileAPI as any).onFileDeleted?.(({ fullPath }: { fullPath: string }) => {
      if (!fullPath) return;
      const norm = (p?: string) => (p || '').replace(/\\/g, '/').toLowerCase();
      const targetNorm = norm(fullPath);

      setOpenTabs(prev => {
        const remainingTabs = prev.filter(t => norm(t.fullPath) !== targetNorm && norm(t.path) !== targetNorm);

        setActiveFile(currentActive => {
          if (currentActive && (norm(currentActive.fullPath) === targetNorm || norm(currentActive.path) === targetNorm)) {
            if (remainingTabs.length > 0) {
              const rightmostTab = remainingTabs[remainingTabs.length - 1];
              ensureFileContentLoaded(rightmostTab);
              setPaneActiveFileIds(p => [rightmostTab.tabId || rightmostTab.id, p[1]]);
              setViewMode('preview');
              return rightmostTab;
            } else {
              setPaneActiveFileIds([null, null]);
              setViewMode('dashboard');
              return null;
            }
          }
          return currentActive;
        });

        return remainingTabs;
      });
    });

    return () => {
      if (unSubVault) unSubVault();
      if (unSubFile) unSubFile();
      if (unSubDelete) unSubDelete();
    };
  }, []);

  const handleSelectMainDirectory = async (switchPath?: string) => {
    try {
      const selected = await openMainDirectoryFromDisk(switchPath);
      if (selected) {
        const isSameVault = Boolean(mainDir.path && selected.path === mainDir.path);
        setMainDir(selected);
        if (!isSameVault) {
          setActiveFile(null);
          setPaneActiveFileIds(['dashboard', null]);
          setViewMode('dashboard');
        }
      }
    } catch (err) {
      console.error("Failed to select local directory:", err);
    }
  };

  const handleRemoveVault = async (vaultPath: string) => {
    try {
      const { allVaults, activePath } = await removeVaultFromSavedList(vaultPath);
      if (vaultPath === mainDir.path) {
        if (activePath) {
          const loaded = await openMainDirectoryFromDisk(activePath);
          if (loaded) {
            setMainDir({ ...loaded, allVaults });
          } else {
            setMainDir({ ...EMPTY_MAIN_DIRECTORY, allVaults });
          }
        } else {
          setMainDir({ ...EMPTY_MAIN_DIRECTORY, allVaults: [] });
        }
        setActiveFile(null);
        setOpenTabs([]);
        setViewMode('dashboard');
      } else {
        setMainDir(prev => ({
          ...prev,
          allVaults
        }));
      }
    } catch (err) {
      console.error("Failed to remove vault:", err);
    }
  };

  const handleSelectFile = useCallback((file: FileItem) => {
    if (!file) return;

    // Dynamically ensure the file type and extension are up to date
    const detected = getFileType(file.name);
    const correctedType = (detected.type !== 'other') ? detected.type : file.type;
    const correctedExt = detected.extension || file.extension;

    const fileNormalized: FileItem = {
      ...file,
      type: correctedType,
      extension: correctedExt
    };

    // Track recently opened files
    if (fileNormalized.type !== 'folder') {
      const key = fileNormalized.fullPath || fileNormalized.path || fileNormalized.id;
      setRecentFiles((prev) => {
        const next = [fileNormalized, ...prev.filter((r) => (r.fullPath || r.path || r.id) !== key)].slice(0, 12);
        try {
          localStorage.setItem('notestack_recent_files_v1', JSON.stringify(next.map(({ content: _c, arrayBuffer: _ab, ...meta }) => meta)));
        } catch {}
        return next;
      });
    }

    const norm = (p?: string) => (p || '').replace(/\\/g, '/').toLowerCase();
    const fileNorm = norm(fileNormalized.fullPath || fileNormalized.path);

    // 1. If file has an explicit tabId (e.g. clicked directly from TabBar), match by tabId!
    let targetTab: FileItem | undefined;

    if (fileNormalized.tabId) {
      targetTab = openTabs.find(t => t.tabId === fileNormalized.tabId);
    }

    if (!targetTab) {
      // If clicking from sidebar/search (no tabId):
      // If activeFile is already a tab of this file, stay on activeFile tab!
      if (activeFile && (
        (fileNorm && norm(activeFile.fullPath || activeFile.path) === fileNorm) ||
        activeFile.id === fileNormalized.id
      )) {
        targetTab = activeFile;
      } else {
        // Fallback to first matching open tab
        targetTab = openTabs.find(t => 
          (fileNorm && norm(t.fullPath || t.path) === fileNorm) ||
          t.id === fileNormalized.id
        );
      }
    }

    const finalTab: FileItem = targetTab ? {
      ...targetTab,
      ...fileNormalized,
      tabId: targetTab.tabId || targetTab.id,
      content: targetTab.content || fileNormalized.content,
      arrayBuffer: targetTab.arrayBuffer || fileNormalized.arrayBuffer
    } : {
      ...fileNormalized,
      tabId: fileNormalized.tabId || fileNormalized.id
    };

    const targetKey = finalTab.tabId!;

    // 2. Record tab activation in MRU history stack
    mruTabStackRef.current = [targetKey, ...mruTabStackRef.current.filter(k => k !== targetKey)];

    // 3. Synchronous instant active file selection
    setActiveFile(finalTab);

    // 4. Update target pane ID
    const isSinglePane = splitCount === 'single';
    const targetPane: 0 | 1 = isSinglePane ? 0 : activePaneIdx;
    if (isSinglePane) {
      setActivePaneIdx(0);
    }

    setPaneActiveFileIds(prev => {
      const next: [string | null, string | null] = [prev[0], prev[1]];
      next[targetPane] = targetKey;
      return next;
    });

    if (viewMode === 'dashboard') {
      setViewMode('preview');
    }

    // 5. Ensure file is present in openTabs
    setOpenTabs(prev => {
      const exists = prev.some(t => t.tabId === targetKey);
      if (exists) {
        return prev.map(t => t.tabId === targetKey ? { ...t, ...finalTab } : t);
      }
      return [...prev, finalTab];
    });

    // 6. Asynchronously load content in background if missing
    if (!finalTab.content && !finalTab.arrayBuffer && !finalTab.url) {
      ensureFileContentLoaded({ ...finalTab }).then(loaded => {
        if (loaded) {
          const { tabId: _ignoredTabId, ...loadedWithoutTabId } = loaded;
          setActiveFile(prev => (prev && (prev.tabId || prev.id) === targetKey) ? { ...prev, ...loadedWithoutTabId, tabId: prev.tabId || targetKey } : prev);
          setOpenTabs(prev => prev.map(t => {
            const isTarget = (t.tabId || t.id) === targetKey;
            const isSameFile = Boolean(t.fullPath && finalTab.fullPath && t.fullPath === finalTab.fullPath);
            return (isTarget || isSameFile) ? { ...t, ...loadedWithoutTabId, tabId: t.tabId || targetKey } : t;
          }));
        }
      });
    }
  }, [openTabs, activeFile, splitCount, activePaneIdx, viewMode]);

  const handleOpenFileByLink = useCallback(async (targetPathOrName: string) => {
    if (!targetPathOrName) return;

    // 1. Resolve relative path against current active file's directory
    const currentBasePath = activeFile?.fullPath || activeFile?.path || '';
    const { cleanPath } = resolveRelativeFilePath(currentBasePath, targetPathOrName);
    
    const norm = (p?: string) => (p || '').replace(/\\/g, '/').toLowerCase();
    const targetNorm = norm(cleanPath);
    const targetFileName = cleanPath.split('/').pop()?.toLowerCase() || '';

    // Flatten vault tree
    const flattenAllFiles = (items: FileItem[]): FileItem[] => {
      const res: FileItem[] = [];
      for (const item of items) {
        if (item.type !== 'folder') res.push(item);
        if (item.children) res.push(...flattenAllFiles(item.children));
      }
      return res;
    };
    const allVaultFiles = flattenAllFiles(mainDir.files);

    // 2. Search Strategy:
    // a) Exact fullPath or path match
    // b) Path suffix match
    // c) Pure filename match (e.g. "1.1_Fundamental_Network_Concepts.md")
    let matched = allVaultFiles.find(f => norm(f.fullPath) === targetNorm || norm(f.path) === targetNorm);
    if (!matched) {
      matched = allVaultFiles.find(f => norm(f.fullPath).endsWith(targetNorm) || norm(f.path).endsWith(targetNorm));
    }
    if (!matched) {
      matched = allVaultFiles.find(f => 
        f.name.toLowerCase() === targetFileName || 
        f.name.toLowerCase() === `${targetFileName}.md` ||
        f.name.toLowerCase() === targetFileName.replace(/\.md$/, '')
      );
    }

    if (matched) {
      const loadedFile = await ensureFileContentLoaded(matched);
      handleSelectFile(loadedFile);
    } else if (window.fileAPI?.readFileText && cleanPath) {
      try {
        const fileContent = await window.fileAPI.readFileText(cleanPath);
        const fileName = cleanPath.split(/[/\\]/).pop() || targetPathOrName;
        const fileTypeInfo = getFileType(fileName);
        const dynamicFile: FileItem = {
          id: `link-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: fileName,
          type: fileTypeInfo.type,
          extension: fileTypeInfo.extension,
          path: cleanPath,
          fullPath: cleanPath,
          content: fileContent || ''
        };
        handleSelectFile(dynamicFile);
      } catch (err) {
        console.warn(`Could not open file by link: ${targetPathOrName}`, err);
      }
    }
  }, [activeFile, mainDir, ensureFileContentLoaded, handleSelectFile]);

  const handleOpenInNewTab = useCallback((file: FileItem) => {
    if (!file) return;

    // Generate a unique tab ID for opening in a new tab
    const uniqueTabId = `${file.id}_tab_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    const tabInstance: FileItem = {
      ...file,
      tabId: uniqueTabId
    };

    // Record tab activation in MRU history stack
    mruTabStackRef.current = [uniqueTabId, ...mruTabStackRef.current.filter(k => k !== uniqueTabId)];

    // Target active split pane
    const isSinglePaneTab = splitCount === 'single';
    const targetPane: 0 | 1 = isSinglePaneTab ? 0 : activePaneIdx;
    if (isSinglePaneTab) {
      setActivePaneIdx(0);
    }

    // Activate state
    setActiveFile(tabInstance);
    setOpenTabs(prev => [...prev, tabInstance]);

    setPaneActiveFileIds(prev => {
      const next: [string | null, string | null] = [prev[0], prev[1]];
      next[targetPane] = uniqueTabId;
      return next;
    });

    if (viewMode === 'dashboard') {
      setViewMode('preview');
    }

    // Load file content if missing
    if (!tabInstance.content && !tabInstance.arrayBuffer && !tabInstance.url) {
      ensureFileContentLoaded({ ...tabInstance }).then(loaded => {
        if (loaded) {
          const { tabId: _ignoredTabId, ...loadedWithoutTabId } = loaded;
          setActiveFile(prev => (prev && prev.tabId === uniqueTabId) ? { ...prev, ...loadedWithoutTabId, tabId: prev.tabId } : prev);
          setOpenTabs(prev => prev.map(t => t.tabId === uniqueTabId ? { ...t, ...loadedWithoutTabId, tabId: t.tabId } : t));
        }
      });
    }
  }, [splitCount, activePaneIdx, viewMode]);

  const handleOpenMultipleFiles = useCallback(async (files: FileItem[]) => {
    const validFiles = files.filter(f => f && f.type !== 'folder');
    if (validFiles.length === 0) return;

    const now = Date.now();
    const newTabs: FileItem[] = [];
    let lastTargetTab: FileItem | null = null;

    setOpenTabs(prev => {
      const next = [...prev];
      validFiles.forEach((f, idx) => {
        const existing = next.find(
          t => t.id === f.id || (f.fullPath && t.fullPath === f.fullPath)
        );
        if (existing) {
          lastTargetTab = existing;
        } else {
          const uniqueTabId = `${f.id}_tab_${now}_${idx}_${Math.random().toString(36).substring(2, 6)}`;
          const tabInstance: FileItem = { ...f, tabId: uniqueTabId };
          next.push(tabInstance);
          newTabs.push(tabInstance);
          lastTargetTab = tabInstance;
        }
      });
      return next;
    });

    const targetTab = lastTargetTab || newTabs[newTabs.length - 1] || validFiles[validFiles.length - 1];
    const targetKey = targetTab.tabId || targetTab.id;

    mruTabStackRef.current = [targetKey, ...mruTabStackRef.current.filter(k => k !== targetKey)];

    const isSinglePaneTab = splitCount === 'single';
    const targetPane: 0 | 1 = isSinglePaneTab ? 0 : activePaneIdx;
    if (isSinglePaneTab) {
      setActivePaneIdx(0);
    }

    setActiveFile(targetTab);
    setPaneActiveFileIds(prev => {
      const next: [string | null, string | null] = [prev[0], prev[1]];
      next[targetPane] = targetKey;
      return next;
    });

    if (viewMode === 'dashboard') {
      setViewMode('preview');
    }

    await Promise.all(
      newTabs.map(async (tab) => {
        if (!tab.content && !tab.arrayBuffer && !tab.url) {
          try {
            const loaded = await ensureFileContentLoaded({ ...tab });
            if (loaded) {
              const { tabId: _ignoredTabId, ...loadedWithoutTabId } = loaded;
              setOpenTabs(prev =>
                prev.map(t => (t.tabId === tab.tabId ? { ...t, ...loadedWithoutTabId, tabId: t.tabId } : t))
              );
              setActiveFile(prev =>
                prev && prev.tabId === tab.tabId ? { ...prev, ...loadedWithoutTabId, tabId: prev.tabId } : prev
              );
            }
          } catch (err) {
            console.error('Failed to load file in multi-open:', err);
          }
        }
      })
    );
  }, [splitCount, activePaneIdx, viewMode, ensureFileContentLoaded]);

  const focusPane = useCallback((paneIdx: 0 | 1) => {
    setActivePaneIdx(paneIdx);
    const assignedKey = paneActiveFileIds[paneIdx];
    if (assignedKey === 'dashboard') {
      setActiveFile(null);
      setViewMode('dashboard');
      return;
    }
    const matched = assignedKey
      ? openTabs.find(t => (t.tabId || t.id) === assignedKey)
      : undefined;
    if (matched) {
      const key = matched.tabId || matched.id;
      mruTabStackRef.current = [key, ...mruTabStackRef.current.filter(k => k !== key)];
      setActiveFile(matched);
      if (viewMode === 'dashboard') {
        setViewMode('preview');
      }
    }
  }, [paneActiveFileIds, openTabs, viewMode]);

  const handleChangeSplitCount = useCallback((mode: SplitLayoutMode, targetRightTabKey?: string) => {
    setMaximizedPaneIdx(null);

    if (mode === 'single') {
      const keepKey = paneActiveFileIds[activePaneIdx]
        || (activeFile ? (activeFile.tabId || activeFile.id) : null)
        || (openTabs[0] ? (openTabs[0].tabId || openTabs[0].id) : null);
      setPaneActiveFileIds([keepKey, null]);
      setActivePaneIdx(0);
      setSplitCount('single');
      if (keepKey === 'dashboard') {
        setActiveFile(null);
        setViewMode('dashboard');
      } else if (keepKey) {
        const matched = openTabs.find(t => (t.tabId || t.id) === keepKey);
        if (matched) {
          setActiveFile(matched);
          if (viewMode === 'dashboard') setViewMode('preview');
        }
      }
      return;
    }

    // Entering 'split' mode: resolve Left (0) and Right (1)
    const activeKey = activeFile ? (activeFile.tabId || activeFile.id) : null;
    const isValidOpenKey = (k: string | null | undefined) =>
      Boolean(k && k !== 'dashboard' && openTabs.some(t => (t.tabId || t.id) === k));

    let leftKey = isValidOpenKey(paneActiveFileIds[0])
      ? paneActiveFileIds[0]
      : (isValidOpenKey(activeKey) ? activeKey : (openTabs[0] ? (openTabs[0].tabId || openTabs[0].id) : 'dashboard'));

    let rightKey: string | null = null;
    if (targetRightTabKey && isValidOpenKey(targetRightTabKey)) {
      rightKey = targetRightTabKey;
      // If user clicked "Open in Right Split" on the only tab in Left, keep Left as-is or show it
      if (leftKey === rightKey) {
        const otherTab = openTabs.find(t => (t.tabId || t.id) !== rightKey);
        if (otherTab) leftKey = otherTab.tabId || otherTab.id;
      }
    } else if (isValidOpenKey(paneActiveFileIds[1]) && paneActiveFileIds[1] !== leftKey) {
      rightKey = paneActiveFileIds[1];
    } else {
      const mruOther = mruTabStackRef.current.find(k => k !== leftKey && isValidOpenKey(k));
      const anyOther = openTabs.find(t => (t.tabId || t.id) !== leftKey);
      rightKey = mruOther || (anyOther ? (anyOther.tabId || anyOther.id) : 'dashboard');
    }

    setPaneActiveFileIds([leftKey, rightKey]);
    setSplitCount('split');

    if (targetRightTabKey && rightKey && rightKey !== 'dashboard') {
      const targetTab = openTabs.find(t => (t.tabId || t.id) === rightKey);
      if (targetTab) {
        setActivePaneIdx(1);
        setActiveFile(targetTab);
        if (viewMode === 'dashboard') setViewMode('preview');
      }
    }
  }, [paneActiveFileIds, activePaneIdx, activeFile, openTabs, viewMode]);

  const handleSwapSplitPanes = useCallback(() => {
    setPaneActiveFileIds(prev => [prev[1], prev[0]]);
    setActivePaneIdx(prev => (prev === 0 ? 1 : 0));
  }, []);

  const handleCloseSplitPane = useCallback((paneIdx: 0 | 1) => {
    const keepIdx: 0 | 1 = paneIdx === 0 ? 1 : 0;
    const keepKey = paneActiveFileIds[keepIdx];
    setMaximizedPaneIdx(null);
    setPaneActiveFileIds([keepKey, null]);
    setActivePaneIdx(0);
    setSplitCount('single');
    if (!keepKey || keepKey === 'dashboard') {
      setActiveFile(null);
      setViewMode('dashboard');
    } else {
      const matched = openTabs.find(t => (t.tabId || t.id) === keepKey);
      if (matched) {
        setActiveFile(matched);
        if (viewMode === 'dashboard') setViewMode('preview');
      }
    }
  }, [paneActiveFileIds, openTabs, viewMode]);

  const handleAssignFileToPane = (paneIdx: 0 | 1, fileId: string | null) => {
    setPaneActiveFileIds(prev => {
      const next: [string | null, string | null] = [prev[0], prev[1]];
      next[paneIdx] = fileId;
      return next;
    });
    if (fileId && fileId !== 'dashboard') {
      const matched = openTabs.find(t => (t.tabId || t.id) === fileId);
      if (matched) {
        setActiveFile(matched);
        ensureFileContentLoaded(matched);
      }
    } else if (fileId === 'dashboard') {
      setActiveFile(null);
    }
  };

  const handleReorderTabs = (reorderedTabs: FileItem[]) => {
    setOpenTabs(reorderedTabs);
  };

  const handleCloseTab = (tabKey: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setOpenTabs(prev => {
      const closingIdx = prev.findIndex(t => (t.tabId || t.id) === tabKey || t.tabId === tabKey);
      if (closingIdx === -1) return prev;

      const closingTab = prev[closingIdx];
      if (closingTab) {
        recentlyClosedTabsRef.current = [closingTab, ...recentlyClosedTabsRef.current.slice(0, 19)];
      }

      const nextTabs = prev.filter((_, idx) => idx !== closingIdx);
      const actualTabKey = closingTab.tabId || closingTab.id;
      mruTabStackRef.current = mruTabStackRef.current.filter(k => k !== actualTabKey && k !== tabKey);

      const currentActiveKey = activeFile ? (activeFile.tabId || activeFile.id) : null;
      if (currentActiveKey === actualTabKey || currentActiveKey === tabKey) {
        if (nextTabs.length > 0) {
          // Switch to the LAST and RIGHTMOST open tab in the tab bar
          const rightmostTab = nextTabs[nextTabs.length - 1];
          setActiveFile(rightmostTab);
          ensureFileContentLoaded(rightmostTab);
          if (viewMode === 'dashboard') {
            setViewMode('preview');
          }
        } else {
          setActiveFile(null);
          setViewMode('dashboard');
        }
      }

      setPaneActiveFileIds(panePrev => {
        const fallbackKey = nextTabs.length > 0 ? (nextTabs[nextTabs.length - 1].tabId || nextTabs[nextTabs.length - 1].id) : 'dashboard';
        return [
          (panePrev[0] === actualTabKey || panePrev[0] === tabKey) ? fallbackKey : panePrev[0],
          (panePrev[1] === actualTabKey || panePrev[1] === tabKey) ? 'dashboard' : panePrev[1]
        ];
      });

      return nextTabs;
    });
  };

  const handleCloseOthers = useCallback((targetTabKey: string) => {
    setOpenTabs(prev => {
      const keepTab = prev.find(t => (t.tabId || t.id) === targetTabKey);
      if (!keepTab) return prev;
      setActiveFile(keepTab);
      return [keepTab];
    });
  }, []);

  const handleCloseToRight = useCallback((targetTabKey: string) => {
    setOpenTabs(prev => {
      const targetIdx = prev.findIndex(t => (t.tabId || t.id) === targetTabKey);
      if (targetIdx < 0) return prev;
      return prev.slice(0, targetIdx + 1);
    });
  }, []);

  const handleTogglePinTab = useCallback((targetTabKey: string) => {
    setOpenTabs(prev => prev.map(t => {
      if ((t.tabId || t.id) === targetTabKey) {
        return { ...t, isPinned: !t.isPinned };
      }
      return t;
    }));
  }, []);

  const handleRestoreLastClosedTab = useCallback(() => {
    if (recentlyClosedTabsRef.current.length === 0) return;
    const restoredTab = recentlyClosedTabsRef.current.shift();
    if (restoredTab) {
      setOpenTabs(prev => {
        const exists = prev.some(t => (t.tabId || t.id) === (restoredTab.tabId || restoredTab.id));
        if (exists) return prev;
        return [...prev, restoredTab];
      });
      setActiveFile(restoredTab);
      ensureFileContentLoaded(restoredTab);
      if (viewMode === 'dashboard') {
        setViewMode('preview');
      }
    }
  }, [viewMode]);

  // Global Pro Keyboard Shortcuts (capture phase so WebView2 / child editors don't swallow app navigation)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod && e.key !== 'F11') return;

      const target = e.target as HTMLElement | null;
      const inEditable = Boolean(
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          target.closest('.cm-editor'))
      );

      const key = e.key.toLowerCase();

      // Ctrl+B -> Toggle Sidebar Collapse
      if (mod && !e.shiftKey && !e.altKey && key === 'b') {
        e.preventDefault();
        setIsSidebarVisible(prev => !prev);
        return;
      }

      // Ctrl+N -> Create New File
      if (mod && !e.shiftKey && !e.altKey && key === 'n') {
        e.preventDefault();
        setTargetModuleName(undefined);
        setShowCreateModal(true);
        return;
      }

      // Ctrl+, -> Open / Toggle Settings
      if (mod && !e.shiftKey && !e.altKey && e.key === ',') {
        e.preventDefault();
        setShowSettingsModal(prev => !prev);
        return;
      }

      // Ctrl+W -> Close Active Tab
      if (mod && !e.shiftKey && !e.altKey && key === 'w') {
        e.preventDefault();
        if (activeFile && viewMode !== 'dashboard') {
          handleCloseTab(activeFile.tabId || activeFile.id);
        }
        return;
      }

      // Ctrl+Shift+T -> Reopen Last Closed Tab
      if (mod && e.shiftKey && !e.altKey && key === 't') {
        e.preventDefault();
        handleRestoreLastClosedTab();
        return;
      }

      // Ctrl+Tab / Ctrl+Shift+Tab or Ctrl+PageUp / Ctrl+PageDown -> Cycle Open Tabs
      if (mod && !e.altKey && (e.key === 'Tab' || e.key === 'PageUp' || e.key === 'PageDown')) {
        e.preventDefault();
        if (openTabs.length > 0) {
          const activeKey = activeFile ? (activeFile.tabId || activeFile.id) : null;
          const rawIdx = openTabs.findIndex(t => (t.tabId || t.id) === activeKey);
          const isBack = (e.key === 'Tab' && e.shiftKey) || e.key === 'PageUp';
          if (viewMode === 'dashboard' || rawIdx < 0) {
            handleSelectFile(openTabs[isBack ? openTabs.length - 1 : 0]);
          } else {
            const direction = isBack ? -1 : 1;
            const nextIdx = (rawIdx + direction + openTabs.length) % openTabs.length;
            handleSelectFile(openTabs[nextIdx]);
          }
        }
        return;
      }

      // Ctrl+1..9 -> Jump directly to Tab 1..8 (or last tab for Ctrl+9)
      if (mod && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key)) {
        if (openTabs.length > 0) {
          e.preventDefault();
          const n = Number(e.key);
          const targetIdx = n === 9 ? openTabs.length - 1 : Math.min(n - 1, openTabs.length - 1);
          handleSelectFile(openTabs[targetIdx]);
        }
        return;
      }

      // Ctrl+Shift+H -> Jump to Dashboard Tab
      if (mod && e.shiftKey && !e.altKey && key === 'h') {
        e.preventDefault();
        setViewMode('dashboard');
        return;
      }

      // Ctrl+Shift+D (always) or Ctrl+D (outside editor/inputs) -> Duplicate Active Tab
      if ((mod && e.shiftKey && key === 'd') || (mod && !e.shiftKey && !e.altKey && key === 'd' && !inEditable)) {
        e.preventDefault();
        if (activeFile) {
          handleOpenInNewTab(activeFile);
        }
        return;
      }

      // Ctrl+P -> Quick Vault Search
      if (mod && !e.shiftKey && !e.altKey && key === 'p') {
        e.preventDefault();
        setShowQuickSearch(prev => !prev);
        return;
      }

      // Ctrl+\ -> Toggle Split Screen (2-Pane Split <-> Single)
      if (mod && !e.altKey && e.key === '\\') {
        e.preventDefault();
        handleChangeSplitCount(splitCount === 'single' ? 'split' : 'single');
        return;
      }

      // Ctrl+Alt+Right / Left -> Switch Active Focused Pane
      if (mod && e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        if (splitCount === 'split') {
          e.preventDefault();
          focusPane(activePaneIdx === 0 ? 1 : 0);
        }
        return;
      }

      // Ctrl+Shift+N -> Open New DocLinker Window
      if (mod && e.shiftKey && !e.altKey && key === 'n') {
        if (isTauriRuntime()) {
          e.preventDefault();
          invoke('create_new_window', {}).catch(() => {});
          return;
        }
      }

      // Ctrl+Shift+M -> Toggle Maximize Active Pane
      if (mod && e.shiftKey && !e.altKey && key === 'm') {
        e.preventDefault();
        setMaximizedPaneIdx(prev => (prev === null ? activePaneIdx : null));
        return;
      }

      // F11 -> Toggle Focus Mode
      if (e.key === 'F11') {
        e.preventDefault();
        setViewMode(prev => (prev === 'focus' ? (activeFile ? 'preview' : 'dashboard') : 'focus'));
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown, true);
    const preventPagePinchZoom = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };
    window.addEventListener('wheel', preventPagePinchZoom, { passive: false });
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown, true);
      window.removeEventListener('wheel', preventPagePinchZoom);
    };
  }, [
    activeFile,
    openTabs,
    viewMode,
    splitCount,
    activePaneIdx,
    handleCloseTab,
    handleOpenInNewTab,
    handleRestoreLastClosedTab,
    handleSelectFile,
    handleChangeSplitCount,
    focusPane
  ]);

  const handleCloseAllTabs = useCallback(() => {
    setOpenTabs([]);
    setActiveFile(null);
    setPaneActiveFileIds([null, null]);
    setActivePaneIdx(0);
    setSplitCount('single');
    setMaximizedPaneIdx(null);
    setViewMode('dashboard');
  }, []);

  // Drag Resizing for Sidebar and Dual Split Screen (60 FPS rAF Throttled)
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (
        !isDraggingSidebarResizer.current &&
        !isDraggingSplitter.current
      ) {
        return;
      }

      if (resizeRafRef.current !== null) return;

      const clientX = e.clientX;

      resizeRafRef.current = requestAnimationFrame(() => {
        resizeRafRef.current = null;

        if (isDraggingSidebarResizer.current) {
          const newWidth = Math.max(160, Math.min(500, clientX));
          setSidebarWidth(newWidth);
        }

        if (isDraggingSplitter.current) {
          const currentSidebarW = isSidebarVisibleRef.current ? sidebarWidthRef.current : 56;
          const totalCanvasWidth = window.innerWidth - currentSidebarW;

          if (totalCanvasWidth > 0) {
            const mouseRelative = clientX - currentSidebarW;
            const newRatio = (mouseRelative / totalCanvasWidth) * 100;
            if (newRatio >= 15 && newRatio <= 85) {
              setSplitRatio(Math.round(newRatio * 10) / 10);
            }
          }
        }
      });
    };

    const handleMouseUp = () => {
      if (
        isDraggingSidebarResizer.current ||
        isDraggingSplitter.current
      ) {
        isDraggingSidebarResizer.current = false;
        isDraggingSplitter.current = false;
        document.body.style.cursor = 'default';
        document.body.classList.remove('is-resizing-active');

        // Dispatch window resize event so editors/viewers recalculate layout smoothly on release
        window.dispatchEvent(new Event('resize'));
      }

      if (resizeRafRef.current !== null) {
        cancelAnimationFrame(resizeRafRef.current);
        resizeRafRef.current = null;
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      if (resizeRafRef.current !== null) {
        cancelAnimationFrame(resizeRafRef.current);
      }
    };
  }, []);

  const handleContentChange = useCallback((newContent: string) => {
    if (!activeFile) return;
    const updated = { ...activeFile, content: newContent };
    setActiveFile(updated);

    // Sync content across any duplicate open tabs of the same file
    setOpenTabs(prev => prev.map(t => {
      const isSameFile = (t.fullPath && activeFile.fullPath && t.fullPath === activeFile.fullPath) ||
                         (t.path && activeFile.path && t.path === activeFile.path) ||
                         t.id === activeFile.id;
      return isSameFile ? { ...t, content: newContent } : t;
    }));

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(async () => {
      await saveFileToDisk(updated, newContent, mainDir.path);

      setMainDir(prev => {
        const updateFilesRecursive = (items: FileItem[]): FileItem[] => {
          return items.map(item => {
            if (item.id === updated.id) {
              return updated;
            }
            if (item.type === 'folder' && item.children) {
              return { ...item, children: updateFilesRecursive(item.children) };
            }
            return item;
          });
        };
        return { ...prev, files: updateFilesRecursive(prev.files) };
      });
    }, 1000);
  }, [activeFile, mainDir.path]);

  const triggerOpenCreateModal = (moduleName?: string) => {
    setTargetModuleName(moduleName);
    setShowCreateModal(true);
  };

  const triggerOpenCreateFolderModal = (moduleName?: string) => {
    setTargetModuleName(moduleName);
    setShowCreateFolderModal(true);
  };

  const handleCreateNoteSubmit = async (title: string, targetFolderPath?: string, initialText?: string) => {
    setShowCreateModal(false);
    if (!title || !title.trim()) return;

    const newFile = await createNewMarkdownFile(mainDir, title.trim(), targetFolderPath);
    
    if (initialText) {
      // Only write to disk if the AI content differs from the template content
      // that createNewMarkdownFile already wrote
      newFile.content = initialText;
      if (newFile.fullPath && window.fileAPI?.writeFileText) {
        // Direct Electron write is faster than saveFileToDisk for known fullPath
        await window.fileAPI.writeFileText(newFile.fullPath, initialText);
      } else {
        await saveFileToDisk(newFile, initialText, mainDir.path);
      }
    }

    // Update tree + open tab in one synchronous block
    setMainDir(prev => {
      let folderPathToMatch = (targetFolderPath || newFile.moduleName || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
      if (!folderPathToMatch && newFile.path && newFile.path.includes('/')) {
        folderPathToMatch = newFile.path.substring(0, newFile.path.lastIndexOf('/')).replace(/^\/+|\/+$/g, '');
      }

      if (!folderPathToMatch) {
        const filtered = prev.files.filter(c => c.id !== newFile.id && c.path !== newFile.path);
        return { ...prev, files: [...filtered, newFile] };
      }

      let insertedSuccessfully = false;

      const addFileRecursive = (items: FileItem[]): FileItem[] => {
        return items.map(item => {
          if (item.type === 'folder') {
            const itemCleanPath = item.path.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
            const folderMatches = (itemCleanPath === folderPathToMatch) ||
                                  (item.name === folderPathToMatch) ||
                                  (itemCleanPath.endsWith(`/${folderPathToMatch}`));

            if (folderMatches) {
              insertedSuccessfully = true;
              const existingChildren = item.children || [];
              const filteredChildren = existingChildren.filter(c => c.id !== newFile.id && c.path !== newFile.path);
              return {
                ...item,
                children: [...filteredChildren, newFile]
              };
            }

            if (item.children) {
              return {
                ...item,
                children: addFileRecursive(item.children)
              };
            }
          }
          return item;
        });
      };

      const updatedFiles = addFileRecursive(prev.files);

      if (!insertedSuccessfully) {
        const filteredRoot = updatedFiles.filter(c => c.id !== newFile.id && c.path !== newFile.path);
        return { ...prev, files: [...filteredRoot, newFile] };
      }

      return { ...prev, files: updatedFiles };
    });

    // Open and view immediately without requiring a refresh!
    if (newFile.fullPath) {
      pushFileHistoryOp({ kind: 'create', items: [{ path: newFile.fullPath }] });
    }
    await handleSelectFile(newFile);
  };

  const handleCreateFolderSubmit = async (folderName: string, parentFolderPath?: string) => {
    setShowCreateFolderModal(false);
    if (!folderName || !folderName.trim()) return;

    const newFolder = await createNewFolder(mainDir, folderName.trim(), parentFolderPath);
    if (newFolder.fullPath) {
      pushFileHistoryOp({ kind: 'create', items: [{ path: newFolder.fullPath }] });
    }

    setMainDir(prev => {
      const cleanParentPath = (parentFolderPath || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');

      if (!cleanParentPath) {
        const filtered = prev.files.filter(c => c.id !== newFolder.id && c.path !== newFolder.path);
        return { ...prev, files: [...filtered, newFolder] };
      }

      let folderInserted = false;

      const addFolderRecursive = (items: FileItem[]): FileItem[] => {
        return items.map(item => {
          if (item.type === 'folder') {
            const itemCleanPath = item.path.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
            const isMatch = (itemCleanPath === cleanParentPath) || (item.name === cleanParentPath) || itemCleanPath.endsWith(`/${cleanParentPath}`);

            if (isMatch) {
              folderInserted = true;
              const existingChildren = item.children || [];
              const filteredChildren = existingChildren.filter(c => c.id !== newFolder.id && c.path !== newFolder.path);
              return {
                ...item,
                children: [...filteredChildren, newFolder]
              };
            }

            if (item.children) {
              return {
                ...item,
                children: addFolderRecursive(item.children)
              };
            }
          }
          return item;
        });
      };

      const updatedFiles = addFolderRecursive(prev.files);
      if (!folderInserted) {
        const filteredRoot = updatedFiles.filter(c => c.id !== newFolder.id && c.path !== newFolder.path);
        return { ...prev, files: [...filteredRoot, newFolder] };
      }

      return { ...prev, files: updatedFiles };
    });
  };

  const handleCopyFile = useCallback(async (source: FileItem, targetFolderPath?: string) => {
    const destDirRelPath = (targetFolderPath || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    const cleanVaultPath = mainDir.path.replace(/\\/g, '/').replace(/\/$/, '');
    
    const sourceParent = (source.path || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').split('/').slice(0, -1).join('/');
    const isSameDir = sourceParent === destDirRelPath;

    let newName = source.name;
    if (isSameDir) {
      const extIndex = source.name.lastIndexOf('.');
      if (extIndex !== -1) {
        const namePart = source.name.substring(0, extIndex);
        const extPart = source.name.substring(extIndex);
        newName = `${namePart}_copy${extPart}`;
      } else {
        newName = `${source.name}_copy`;
      }
    }

    const newRelPath = destDirRelPath ? `${destDirRelPath}/${newName}` : newName;
    const destFullPath = `${cleanVaultPath}/${newRelPath}`;

    const loadedSource = (source.content !== undefined) ? source : await ensureFileContentLoaded(source);
    const contentToCopy = loadedSource.content || '';

    if (window.fileAPI?.writeFileText) {
      await window.fileAPI.writeFileText(destFullPath, contentToCopy);
    }

    const newFileItem: FileItem = {
      id: `file-${newRelPath}`,
      name: newName,
      path: newRelPath,
      fullPath: destFullPath,
      type: source.type,
      extension: source.extension,
      size: source.size,
      lastModified: Date.now(),
      content: contentToCopy
    };

    setMainDir(prev => {
      if (!destDirRelPath) {
        const filtered = prev.files.filter(c => c.id !== newFileItem.id && c.path !== newFileItem.path);
        return { ...prev, files: [...filtered, newFileItem] };
      }

      let insertedSuccessfully = false;

      const addFileRecursive = (items: FileItem[]): FileItem[] => {
        return items.map(item => {
          if (item.type === 'folder') {
            const itemCleanPath = item.path.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
            const folderMatches = (itemCleanPath === destDirRelPath) ||
                                  (item.name === destDirRelPath) ||
                                  (itemCleanPath.endsWith(`/${destDirRelPath}`));

            if (folderMatches) {
              insertedSuccessfully = true;
              const existingChildren = item.children || [];
              const filteredChildren = existingChildren.filter(c => c.id !== newFileItem.id && c.path !== newFileItem.path);
              return {
                ...item,
                children: [...filteredChildren, newFileItem]
              };
            }

            if (item.children) {
              return {
                ...item,
                children: addFileRecursive(item.children)
              };
            }
          }
          return item;
        });
      };

      const updatedFiles = addFileRecursive(prev.files);

      if (!insertedSuccessfully) {
        const filteredRoot = updatedFiles.filter(c => c.id !== newFileItem.id && c.path !== newFileItem.path);
        return { ...prev, files: [...filteredRoot, newFileItem] };
      }

      return { ...prev, files: updatedFiles };
    });
  }, [mainDir.path]);

  const handleMoveFile = useCallback(async (source: FileItem, targetFolderPath?: string) => {
    const cleanVaultPath = mainDir.path.replace(/\\/g, '/').replace(/\/$/, '');
    const rawTarget = (targetFolderPath || '').replace(/\\/g, '/').replace(/\/+$/, '');
    const isAbsoluteTarget = Boolean(rawTarget && (rawTarget === cleanVaultPath || rawTarget.startsWith(`${cleanVaultPath}/`) || /^[a-zA-Z]:\//.test(rawTarget)));
    const destDirRelPath = isAbsoluteTarget
      ? (rawTarget === cleanVaultPath ? '' : rawTarget.slice(cleanVaultPath.length + 1).replace(/^\/+|\/+$/g, ''))
      : rawTarget.replace(/^\/+/, '');
    const destDirFullPath = destDirRelPath ? `${cleanVaultPath}/${destDirRelPath}` : cleanVaultPath;

    const newRelPath = destDirRelPath ? `${destDirRelPath}/${source.name}` : source.name;
    let destFullPath = `${cleanVaultPath}/${newRelPath}`;

    if (source.fullPath?.replace(/\\/g, '/') === destFullPath || source.path === newRelPath) return;

    if (window.fileAPI?.moveItemWithPath && source.fullPath) {
      const movedDest = await window.fileAPI.moveItemWithPath(source.fullPath, destDirFullPath);
      if (!movedDest) return;
      destFullPath = movedDest;
      pushFileHistoryOp({ kind: 'move', items: [{ sourcePath: source.fullPath, destPath: movedDest }] });
      await handleSelectMainDirectory(mainDir.path);
      return;
    }

    const loadedSource = (source.content !== undefined) ? source : await ensureFileContentLoaded(source);
    const contentToMove = loadedSource.content || '';

    if (window.fileAPI?.deleteItem && source.fullPath) {
      await window.fileAPI.deleteItem(source.fullPath);
    }
    if (window.fileAPI?.writeFileText) {
      await window.fileAPI.writeFileText(destFullPath, contentToMove);
    }
    if (source.fullPath) {
      pushFileHistoryOp({ kind: 'move', items: [{ sourcePath: source.fullPath, destPath: destFullPath }] });
    }

    const movedItem: FileItem = {
      ...source,
      id: `file-${newRelPath}`,
      path: newRelPath,
      fullPath: destFullPath,
      content: contentToMove
    };

    setMainDir(prev => {
      const removeRecursive = (items: FileItem[]): FileItem[] => {
        return items.filter(c => c.id !== source.id && c.path !== source.path).map(item => {
          if (item.type === 'folder' && item.children) {
            return { ...item, children: removeRecursive(item.children) };
          }
          return item;
        });
      };

      const cleanedFiles = removeRecursive(prev.files);

      if (!destDirRelPath) {
        return { ...prev, files: [...cleanedFiles, movedItem] };
      }

      let insertedSuccessfully = false;

      const addFileRecursive = (items: FileItem[]): FileItem[] => {
        return items.map(item => {
          if (item.type === 'folder') {
            const itemCleanPath = item.path.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
            const folderMatches = (itemCleanPath === destDirRelPath) ||
                                  (item.name === destDirRelPath) ||
                                  (itemCleanPath.endsWith(`/${destDirRelPath}`));

            if (folderMatches) {
              insertedSuccessfully = true;
              const existingChildren = item.children || [];
              const filteredChildren = existingChildren.filter(c => c.id !== movedItem.id && c.path !== movedItem.path);
              return {
                ...item,
                children: [...filteredChildren, movedItem]
              };
            }

            if (item.children) {
              return {
                ...item,
                children: addFileRecursive(item.children)
              };
            }
          }
          return item;
        });
      };

      const updatedFiles = addFileRecursive(cleanedFiles);

      if (!insertedSuccessfully) {
        const filteredRoot = updatedFiles.filter(c => c.id !== movedItem.id && c.path !== movedItem.path);
        return { ...prev, files: [...filteredRoot, movedItem] };
      }

      return { ...prev, files: updatedFiles };
    });
  }, [mainDir.path]);

  const handleToggleFavorite = (fileId: string) => {
    setMainDir(prev => {
      const toggleRecursive = (items: FileItem[]): FileItem[] => {
        return items.map(item => {
          if (item.id === fileId) {
            return { ...item, isFavorite: !item.isFavorite };
          }
          if (item.type === 'folder' && item.children) {
            return { ...item, children: toggleRecursive(item.children) };
          }
          return item;
        });
      };
      return { ...prev, files: toggleRecursive(prev.files) };
    });

    if (activeFile && activeFile.id === fileId) {
      setActiveFile(prev => prev ? { ...prev, isFavorite: !prev.isFavorite } : null);
    }
  };

  const handleDeleteItem = async (item: FileItem) => {
    let success = false;
    if (window.fileAPI?.trashItemUndoable && item.fullPath) {
      const trashPath = await window.fileAPI.trashItemUndoable(item.fullPath);
      if (trashPath) {
        success = true;
        pushFileHistoryOp({
          kind: 'delete',
          items: [{ originalPath: item.fullPath, trashPath }]
        });
      }
    } else {
      success = await deleteItemFromDisk(item);
    }
    if (!success) return;

    const norm = (p?: string) => (p || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    const itemPathClean = norm(item.path);
    const itemFullPathClean = norm(item.fullPath);

    const isTargetItem = (t: FileItem) => {
      if (t.id === item.id) return true;
      const tPathClean = norm(t.path);
      const tFullPathClean = norm(t.fullPath);

      if (tPathClean === itemPathClean || (itemFullPathClean && tFullPathClean === itemFullPathClean)) return true;
      if (item.type === 'folder') {
        if (tPathClean.startsWith(`${itemPathClean}/`)) return true;
        if (itemFullPathClean && tFullPathClean.startsWith(`${itemFullPathClean}/`)) return true;
      }
      return false;
    };

    setMainDir(prev => {
      const deleteRecursive = (items: FileItem[]): FileItem[] => {
        return items
          .filter(i => !isTargetItem(i))
          .map(i => {
            if (i.type === 'folder' && i.children) {
              return { ...i, children: deleteRecursive(i.children) };
            }
            return i;
          });
      };
      return { ...prev, files: deleteRecursive(prev.files) };
    });

    setOpenTabs(prev => {
      const remainingTabs = prev.filter(t => !isTargetItem(t));
      const isActiveDeleted = activeFile ? isTargetItem(activeFile) : false;

      if (isActiveDeleted || (activeFile && !remainingTabs.some(t => (t.tabId || t.id) === (activeFile.tabId || activeFile.id)))) {
        if (remainingTabs.length > 0) {
          const rightmostTab = remainingTabs[remainingTabs.length - 1];
          setActiveFile(rightmostTab);
          ensureFileContentLoaded(rightmostTab);
          if (viewMode === 'dashboard') {
            setViewMode('preview');
          }
        } else {
          setActiveFile(null);
          setViewMode('dashboard');
        }
      }

      return remainingTabs;
    });
  };

  const handleRenameItem = async (item: FileItem, newName: string) => {
    const cleanName = newName.trim();
    if (!cleanName || cleanName === item.name) return;

    const res = await renameItemOnDisk(item, cleanName);
    if (!res.success) return;
    if (item.fullPath && res.newPath) {
      pushFileHistoryOp({
        kind: 'rename',
        oldPath: item.fullPath,
        newPath: res.newPath,
        oldName: item.name,
        newName: cleanName
      });
    }

    const { type, extension } = item.type === 'folder' ? { type: 'folder' as const, extension: '' } : getFileType(cleanName);

    setMainDir(prev => {
      const updateRecursive = (items: FileItem[]): FileItem[] => {
        return items.map(i => {
          if (i.id === item.id) {
            const oldPath = i.path;
            const parentDir = oldPath.substring(0, oldPath.lastIndexOf('/'));
            const newPath = `${parentDir}/${cleanName}`;
            const updatedFullPath = res.newPath || i.fullPath;

            if (i.type === 'folder') {
              const updateChildrenPaths = (children?: FileItem[]): FileItem[] | undefined => {
                if (!children) return undefined;
                return children.map(c => {
                  const childRel = c.path.substring(oldPath.length);
                  const childNewPath = `${newPath}${childRel}`;
                  let childFullPath = c.fullPath;
                  if (c.fullPath && i.fullPath && updatedFullPath) {
                    childFullPath = c.fullPath.replace(i.fullPath, updatedFullPath);
                  }
                  return {
                    ...c,
                    path: childNewPath,
                    fullPath: childFullPath,
                    children: updateChildrenPaths(c.children)
                  };
                });
              };

              return {
                ...i,
                name: cleanName,
                path: newPath,
                fullPath: updatedFullPath,
                moduleName: cleanName,
                children: updateChildrenPaths(i.children)
              };
            } else {
              return {
                ...i,
                name: cleanName,
                path: newPath,
                fullPath: updatedFullPath,
                type,
                extension
              };
            }
          }

          if (i.type === 'folder' && i.children) {
            return { ...i, children: updateRecursive(i.children) };
          }
          return i;
        });
      };
      return { ...prev, files: updateRecursive(prev.files) };
    });

    if (activeFile && activeFile.id === item.id) {
      setActiveFile(prev => prev ? {
        ...prev,
        name: cleanName,
        type: item.type === 'folder' ? prev.type : type,
        extension: item.type === 'folder' ? prev.extension : extension
      } : null);
    }
  };



  const renderFileViewer = (file: FileItem, isTabActive: boolean = true) => {
    const key = file.tabId || file.id;
    const ext = (file.extension || file.name.split('.').pop() || '').toLowerCase();
    const detected = getFileType(file.name);
    
    let effectiveType: FileType = file.type;
    if (ext === 'ipynb' || file.name.toLowerCase().endsWith('.ipynb')) {
      effectiveType = 'ipynb';
    } else if (['yt', 'ytvd', 'ytpy'].includes(ext) || file.name.toLowerCase().endsWith('.yt') || file.name.toLowerCase().endsWith('.ytvd') || file.name.toLowerCase().endsWith('.ytpy')) {
      effectiveType = 'yt';
    } else if (detected.type !== 'other') {
      effectiveType = detected.type;
    }

    switch (effectiveType) {
      case 'md':
        return (
          <MarkdownViewer 
            key={key}
            file={file}
            isActive={isTabActive}
            onContentChange={(c) => {
              if ((activeFile?.tabId || activeFile?.id) === (file.tabId || file.id)) handleContentChange(c);
            }}
            settings={settings}
            onToggleBionic={() => setSettings(prev => ({ ...prev, bionicReading: !prev.bionicReading }))}
            onOpenFlashcards={() => setShowFlashcards(true)}
            onOpenFile={handleOpenFileByLink}
            viewMode={viewMode === 'focus' ? 'split' : viewMode as any}
          />
        );
      case 'code':
        return (
          <CodeEditor 
            key={key}
            file={file} 
            onContentChange={(c) => {
              if ((activeFile?.tabId || activeFile?.id) === (file.tabId || file.id)) handleContentChange(c);
            }} 
          />
        );
      case 'csv':
        return (
          <CsvViewer 
            key={key}
            file={file} 
            onContentChange={(c) => {
              if ((activeFile?.tabId || activeFile?.id) === (file.tabId || file.id)) handleContentChange(c);
            }} 
          />
        );
      case 'ipynb':
        return (
          <JupyterViewer 
            key={key}
            file={file}
            onContentChange={(c) => {
              if ((activeFile?.tabId || activeFile?.id) === (file.tabId || file.id)) handleContentChange(c);
            }}
          />
        );
      case 'image':
        if (file.extension?.toLowerCase() === 'svg' || file.name.toLowerCase().endsWith('.svg')) {
          return <SvgViewer key={key} file={file} />;
        }
        return <ImageViewer key={key} file={file} allFiles={mainDir.files} isStandaloneLaunch={mainDir.path === ''} />;
      case 'video':
        return <VideoViewer key={key} file={file} allFiles={mainDir.files} isStandaloneLaunch={mainDir.path === ''} />;
      case 'audio':
        return <AudioViewer key={key} file={file} allFiles={mainDir.files} isStandaloneLaunch={mainDir.path === ''} />;
      case 'yt':
        return (
          <YtViewer 
            key={key} 
            file={file} 
            onContentChange={(c) => {
              if ((activeFile?.tabId || activeFile?.id) === (file.tabId || file.id)) handleContentChange(c);
            }} 
          />
        );
      case 'pdf':
        return <PdfViewer key={key} file={file} />;
      case 'docx':
        return <DocxViewer key={key} file={file} />;
      case 'xlsx':
        return <XlsxViewer key={key} file={file} />;
      case 'pptx':
        return <PptxViewer key={key} file={file} settings={settings} />;
      case 'html':
        return <HtmlViewer key={key} file={file} />;
      default:
        return (
          <div key={key} style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
            Unsupported file type ({file.extension}).
          </div>
        );
    }
  };

  const renderPaneContainer = (paneIdx: 0 | 1) => {
    let targetFileId = paneActiveFileIds[paneIdx];
    if (!targetFileId) {
      if (paneIdx === 0) {
        targetFileId = activeFile
          ? (activeFile.tabId || activeFile.id)
          : (openTabs.length > 0 ? (openTabs[openTabs.length - 1].tabId || openTabs[openTabs.length - 1].id) : 'dashboard');
      } else {
        targetFileId = 'dashboard';
      }
    }

    let assignedFile = targetFileId === 'dashboard' ? null : openTabs.find(t => (t.tabId || t.id) === targetFileId) || null;
    if (!assignedFile && targetFileId !== 'dashboard' && paneIdx === 0 && openTabs.length > 0) {
      assignedFile = openTabs[openTabs.length - 1];
    }

    const isSplitMode = splitCount === 'split';
    const isPaneFocused = activePaneIdx === paneIdx;
    const paneTitle = assignedFile ? assignedFile.name : 'Dashboard';

    return (
      <div
        key={paneIdx}
        onMouseDown={() => {
          if (isSplitMode && activePaneIdx !== paneIdx) {
            focusPane(paneIdx);
          }
        }}
        className={isSplitMode ? (isPaneFocused ? 'pro-pane-container focused' : 'pro-pane-container') : 'pro-pane-container-single'}
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          width: '100%',
          minWidth: 0,
          overflow: 'hidden',
          background: 'var(--bg-main)',
          borderRadius: isSplitMode ? 8 : 0,
          border: isSplitMode
            ? (isPaneFocused ? '1px solid var(--text-muted)' : '1px solid var(--border-color)')
            : 'none',
          position: 'relative',
          transition: 'border-color 0.15s ease'
        }}
      >
        {/* Minimalist Split Pane Header Bar */}
        {isSplitMode && (
          <div
            style={{
              height: 30,
              minHeight: 30,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 8px 0 10px',
              background: isPaneFocused ? 'var(--bg-surface-elevated)' : 'var(--bg-surface)',
              borderBottom: '1px solid var(--border-color)',
              userSelect: 'none',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flex: 1 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: isPaneFocused ? 'var(--text-primary)' : 'var(--text-muted)',
                  opacity: isPaneFocused ? 1 : 0.35,
                  flexShrink: 0,
                }}
              />
              <span
                style={{
                  fontSize: '0.73rem',
                  fontWeight: isPaneFocused ? 600 : 500,
                  color: isPaneFocused ? 'var(--text-primary)' : 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={assignedFile?.fullPath || paneTitle}
              >
                {paneTitle}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
              <button
                type="button"
                className="btn-icon"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSwapSplitPanes();
                }}
                style={{ width: 22, height: 22, color: 'var(--text-muted)' }}
                title="Swap Left & Right Panes"
              >
                <ArrowLeftRight size={12} />
              </button>
              <button
                type="button"
                className="btn-icon"
                onClick={(e) => {
                  e.stopPropagation();
                  setMaximizedPaneIdx(maximizedPaneIdx === paneIdx ? null : paneIdx);
                }}
                style={{ width: 22, height: 22, color: 'var(--text-muted)' }}
                title={maximizedPaneIdx === paneIdx ? 'Restore Split View' : 'Maximize Pane'}
              >
                {maximizedPaneIdx === paneIdx ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
              </button>
              <button
                type="button"
                className="btn-icon"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCloseSplitPane(paneIdx);
                }}
                style={{ width: 22, height: 22, color: 'var(--text-muted)' }}
                title="Close This Pane"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        )}

        <div style={{ flex: 1, position: 'relative', overflow: 'hidden', width: '100%', height: '100%' }}>
          {!isSplitMode ? (
            <>
              {/* Dashboard view when no active file or dashboard selected */}
              <div
                aria-hidden={!(!assignedFile || targetFileId === 'dashboard')}
                style={{
                  display: 'flex',
                  flex: 1,
                  width: '100%',
                  height: '100%',
                  flexDirection: 'column',
                  position: 'absolute',
                  inset: 0,
                  overflow: 'hidden',
                  background: 'var(--bg-main)',
                  pointerEvents: (!assignedFile || targetFileId === 'dashboard') ? 'auto' : 'none',
                  zIndex: (!assignedFile || targetFileId === 'dashboard') ? 10 : 0
                }}
              >
                <DashboardOverview
                  mainDir={mainDir}
                  onSelectMainDirectory={handleSelectMainDirectory}
                  onSelectFile={handleSelectFile}
                  onCreateNewNote={triggerOpenCreateModal}
                  onCreateFolder={triggerOpenCreateFolderModal}
                  onToggleFavorite={handleToggleFavorite}
                  hideDotFolders={settings.hideDotFolders ?? true}
                  isActive={!assignedFile || targetFileId === 'dashboard'}
                />
              </div>

              {/* LRU Windowed mounted tabs in Single Screen mode (caps DOM/canvas memory for large tab counts) */}
              {openTabs.map(tab => {
                const tabKey = tab.tabId || tab.id;
                const isTabActive = Boolean(targetFileId !== 'dashboard' && assignedFile && (assignedFile.tabId || assignedFile.id) === tabKey);
                if (!isTabActive && !mountedTabKeys.has(tabKey)) {
                  return null;
                }

                return (
                  <div
                    key={tabKey}
                    aria-hidden={!isTabActive}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      flex: 1,
                      width: '100%',
                      height: '100%',
                      position: 'absolute',
                      inset: 0,
                      overflow: 'hidden',
                      background: 'var(--bg-main)',
                      pointerEvents: isTabActive ? 'auto' : 'none',
                      zIndex: isTabActive ? 10 : 0
                    }}
                  >
                    {renderFileViewer(tab, isTabActive)}
                  </div>
                );
              })}
            </>
          ) : assignedFile ? (
            <div
              key={`split_pane_${paneIdx}_${assignedFile.tabId || assignedFile.id}`}
              style={{
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                height: '100%',
                overflow: 'hidden',
              }}
            >
              {renderFileViewer(assignedFile, isPaneFocused)}
            </div>
          ) : (
            <DashboardOverview
              mainDir={mainDir}
              onSelectMainDirectory={handleSelectMainDirectory}
              onSelectFile={(file) => {
                setActivePaneIdx(paneIdx);
                handleSelectFile(file);
              }}
              onCreateNewNote={triggerOpenCreateModal}
              onCreateFolder={triggerOpenCreateFolderModal}
              onToggleFavorite={handleToggleFavorite}
              hideDotFolders={settings.hideDotFolders ?? true}
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="app-container">
      {isInitialLoading && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'var(--bg-main)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 999999,
          gap: 16
        }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            border: '3px solid rgba(168, 85, 247, 0.15)',
            borderTopColor: '#a855f7',
            animation: 'spin 0.7s linear infinite'
          }} />
          <div style={{
            fontSize: '0.86rem',
            fontWeight: 600,
            color: 'var(--text-muted)',
            letterSpacing: '0.05em',
            fontFamily: 'var(--font-body)'
          }}>
            Restoring DocLinker Session...
          </div>
        </div>
      )}
      {viewMode !== 'focus' && (
        <div 
          className="gemini-sidebar-shell"
          style={{ 
            width: isSidebarVisible ? `${sidebarWidth}px` : '56px', 
            height: '100%', 
            position: 'relative',
            flexShrink: 0,
            borderRight: '1px solid var(--border-color)',
            transition: (isDraggingSidebarResizer.current || disableSidebarTransition) ? 'none' : 'width 0.18s cubic-bezier(0.2, 0, 0, 1)',
          }}
        >
          <Sidebar 
            mainDir={mainDir}
            activeFile={activeFile}
            onSelectFile={handleSelectFile}
            onSelectMainDirectory={handleSelectMainDirectory}
            onRemoveVault={handleRemoveVault}
            onCreateNewNote={triggerOpenCreateModal}
            onCreateNewFolder={triggerOpenCreateFolderModal}
            onCopyItem={handleCopyFile}
            onMoveItem={handleMoveFile}
            onToggleFavorite={handleToggleFavorite}
            onDeleteItem={handleDeleteItem}
            onRenameItem={handleRenameItem}
            onOpenInNewTab={handleOpenInNewTab}
            onOpenMultipleFiles={handleOpenMultipleFiles}
            selectedFilter={selectedFilter}
            setSelectedFilter={setSelectedFilter}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            hideDotFolders={settings.hideDotFolders ?? true}
            isCollapsed={!isSidebarVisible}
            onToggleCollapse={() => setIsSidebarVisible(prev => !prev)}
            onRefreshVault={() => {
              if (mainDir.path) handleSelectMainDirectory(mainDir.path);
            }}
          />
          {/* Overlay Sidebar Resizer Handle (only when expanded) */}
          {isSidebarVisible && (
            <div
              className="sidebar-resizer-bar"
              onMouseDown={(e) => {
                e.preventDefault();
                isDraggingSidebarResizer.current = true;
                document.body.style.cursor = 'col-resize';
                document.body.classList.add('is-resizing-active');
              }}
              onDoubleClick={() => setSidebarWidth(260)}
              style={{
                position: 'absolute',
                right: -3,
                top: 0,
                bottom: 0,
                width: 6,
                cursor: 'col-resize',
                zIndex: 20,
                userSelect: 'none'
              }}
              title="Drag to resize sidebar width | Double-click to reset 260px"
            />
          )}
        </div>
      )}

      <main className="main-canvas">
        <HeaderBar 
          mainDirName={mainDir.name}
          activeFile={activeFile}
          viewMode={viewMode}
          onSetViewMode={setViewMode}
          settings={settings}
          onUpdateSettings={(newSet) => setSettings(prev => ({ ...prev, ...newSet }))}
          onGoToDashboard={() => setViewMode('dashboard')}
          isSidebarVisible={isSidebarVisible && viewMode !== 'focus'}
          onToggleSidebar={() => setIsSidebarVisible(prev => !prev)}
          onOpenSettings={() => setShowSettingsModal(true)}
        />

        <TabBar 
          openTabs={openTabs}
          activeFile={activeFile}
          onSelectTab={(file) => {
            handleSelectFile(file);
            if (viewMode === 'dashboard') setViewMode('preview');
          }}
          onCloseTab={handleCloseTab}
          onCloseOthers={handleCloseOthers}
          onCloseToRight={handleCloseToRight}
          onCloseAllTabs={handleCloseAllTabs}
          onDuplicateTab={handleOpenInNewTab}
          onTogglePinTab={handleTogglePinTab}
          onGoToDashboard={() => {
            setViewMode('dashboard');
            handleAssignFileToPane(activePaneIdx, 'dashboard');
          }}
          isDashboardActive={viewMode === 'dashboard' || (!activeFile && openTabs.length === 0)}
          onNewNoteClick={() => setShowQuickSearch(true)}
          onReorderTabs={handleReorderTabs}
          splitCount={splitCount}
          paneTabIds={paneActiveFileIds}
          onChangeSplitCount={handleChangeSplitCount}
          onMoveTabToWindow={async (file, target) => {
            const ok = await sendTabToTargetWindow(target, file, viewMode);
            if (ok) {
              handleCloseTab(file.tabId || file.id);
            }
          }}
          onMoveTabToNewWindow={async (file, screenX, screenY) => {
            const ok = await detachTabToNewWindow(file, viewMode, screenX, screenY);
            if (ok) {
              handleCloseTab(file.tabId || file.id);
            }
          }}
        />

        <div style={{ flex: 1, display: 'flex', position: 'relative', overflow: 'hidden', width: '100%', height: '100%', padding: splitCount === 'split' ? 6 : 0, gap: 0 }}>
          {maximizedPaneIdx !== null ? (
            <div style={{ flex: 1, width: '100%', height: '100%', minWidth: 0, display: 'flex', position: 'relative' }}>
              {renderPaneContainer(maximizedPaneIdx)}
            </div>
          ) : splitCount === 'single' ? (
            renderPaneContainer(0)
          ) : (
            <>
              {/* Left Pane (Pane 0) */}
              <div style={{ flex: `${splitRatio} 1 0%`, height: '100%', display: 'flex', minWidth: 0, overflow: 'hidden' }}>
                {renderPaneContainer(0)}
              </div>

              {/* Resizable Splitter Handle */}
              <div
                className="pro-split-divider"
                onMouseDown={(e) => {
                  e.preventDefault();
                  isDraggingSplitter.current = true;
                  document.body.style.cursor = 'col-resize';
                  document.body.classList.add('is-resizing-active');
                }}
                onDoubleClick={() => setSplitRatio(50)}
                style={{
                  width: 6,
                  flexShrink: 0,
                  height: '100%',
                  cursor: 'col-resize',
                  background: 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 10,
                  userSelect: 'none',
                }}
                title="Drag to resize split | Double-click to reset 50/50"
              >
                <div style={{ width: 2, height: 32, borderRadius: 99, background: 'var(--border-color)' }} />
              </div>

              {/* Right Pane (Pane 1) */}
              <div style={{ flex: `${100 - splitRatio} 1 0%`, height: '100%', display: 'flex', minWidth: 0, overflow: 'hidden' }}>
                {renderPaneContainer(1)}
              </div>
            </>
          )}
        </div>
      </main>

      {showFlashcards && activeFile && activeFile.type === 'md' && (
        <FlashcardsModal 
          file={activeFile} 
          onClose={() => setShowFlashcards(false)} 
        />
      )}

      {showCreateModal && (
        <CreateNoteModal 
          mainDir={mainDir}
          initialModuleName={targetModuleName}
          onClose={() => setShowCreateModal(false)}
          onCreate={(title, moduleName, content) => handleCreateNoteSubmit(title, moduleName, content)}
        />
      )}

      {showCreateFolderModal && (
        <CreateFolderModal 
          mainDir={mainDir}
          initialParentFolderPath={targetModuleName}
          onClose={() => setShowCreateFolderModal(false)}
          onCreateFolder={(folderName, parentFolderPath) => handleCreateFolderSubmit(folderName, parentFolderPath)}
        />
      )}

      <QuickSearchModal 
        isOpen={showQuickSearch}
        onClose={() => setShowQuickSearch(false)}
        files={mainDir.files}
        openTabs={openTabs}
        recentFiles={recentFiles}
        activeFile={activeFile}
        onSelectFile={(file) => {
          handleSelectFile(file);
          setShowQuickSearch(false);
        }}
        onCreateNewNote={() => triggerOpenCreateModal()}
      />

      <SettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        readingSettings={settings}
        onUpdateReadingSettings={(newSet: Partial<ReadingSettings>) => {
          setSettings(prev => {
            const updated = { ...prev, ...newSet };
            if (newSet.theme) {
              try { localStorage.setItem('notestack_permanent_theme_v2', newSet.theme); } catch {}
            }
            return updated;
          });
        }}
      />
    </div>
  );
}

export default App;

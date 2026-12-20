import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { 
  Globe, 
  Layers, 
  Search, 
  X, 
  RotateCcw, 
  FileText, 
  Code, 
  Folder, 
  FilePlus,
  FolderPlus,
  Sliders,
  Maximize2,
  Play,
  Pause,
  ExternalLink,
  FileSpreadsheet,
  Command,
  Copy,
  Check,
  BarChart3,
  GitFork,
  HardDrive,
  PieChart,
  Star,
  Clock,
  ZoomIn,
  ZoomOut,
  Tag,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  File,
  FileCode,
  Image as ImageIcon,
  Music,
  Presentation,
  Video,
  Terminal
} from 'lucide-react';
import type { FileItem, MainDirectory } from '../types';
import { VaultTerminal } from './VaultTerminal';

export interface DashboardOverviewProps {
  mainDir: MainDirectory;
  onSelectMainDirectory?: () => void;
  onSelectFile: (file: FileItem) => void;
  onOpenFile?: (file: FileItem) => void;
  onCreateNewNote: (folderPath?: string) => void;
  onCreateFolder: (parentFolderPath?: string) => void;
  onToggleFavorite: (fileId: string) => void;
  hideDotFolders?: boolean;
  isActive?: boolean;
}

export type ViewMode = 'terminal' | '2d' | 'grid';
export type FilterCategory = 'all' | 'notes' | 'code' | 'pdf' | 'media';
export type SummaryChartType = 'fileTypes' | 'hubNotes' | 'folders' | 'storage';

export interface GraphNode {
  id: string;
  name: string;
  type: 'folder' | 'cluster' | 'md' | 'yt' | 'code' | 'pdf' | 'image' | 'video' | 'pptx' | 'docx' | 'csv' | 'ipynb' | 'html' | 'other';
  extension: string;
  path: string;
  size: number;
  lastModified: number;
  item?: FileItem;
  parentId?: string;
  clusterCount?: number;
  isFavorite?: boolean;
  moduleName?: string;
  connectionsCount: number;
  val: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
}

export interface GraphLink {
  source: string;
  target: string;
  sourceNode?: GraphNode;
  targetNode?: GraphNode;
  color?: string;
  isHighlight?: boolean;
}

// Obsidian Constellation Graph Dark Theme Palette (high-luminance contrast on dark/black)
export const OBSIDIAN_COLORS = {
  bg: '#0b0e17',
  dotGrid: 'rgba(148, 163, 184, 0.10)',
  rootNucleus: '#38bdf8',   // Vault Core (Celestial Sky)
  folder: '#fbbf24',        // Folder (Bright Solar Amber)
  md: '#c084fc',            // Markdown (Luminous Violet)
  code: '#4ade80',          // Code (Crisp Emerald)
  ipynb: '#fb923c',         // Jupyter Notebook (Vivid Apricot)
  pdf: '#f87171',           // PDF (Bright Coral Red)
  image: '#f472b6',         // Images (Bright Orchid)
  video: '#818cf8',         // Video (Periwinkle Indigo)
  yt: '#fb7185',            // YouTube Note (Ruby Rose)
  pptx: '#fde047',          // PPTX Presentation (Bright Sun Gold)
  docx: '#60a5fa',          // Word Document (Azure Blue)
  csv: '#2dd4bf',           // CSV Spreadsheet (Seafoam Teal)
  other: '#cbd5e1',         // Other Files (Crisp Light Slate)
  linkNormal: 'rgba(148, 163, 184, 0.28)',
  linkHighlight: '#38bdf8',
  linkDim: 'rgba(148, 163, 184, 0.08)'
};

// Light & Sepia Theme Palette (deep WCAG-contrast ink tones on white & warm paper)
export const OBSIDIAN_LIGHT_COLORS = {
  rootNucleus: '#0369a1',   // Vault Core (Deep Cerulean)
  folder: '#b45309',        // Folder (Deep Ochre)
  md: '#5b21b6',            // Markdown (Deep Royal Iris)
  code: '#047857',          // Code (Deep Forest Emerald)
  ipynb: '#c2410c',         // Jupyter Notebook (Deep Terracotta)
  pdf: '#b91c1c',           // PDF (Deep Crimson)
  image: '#9d174d',         // Images (Deep Magenta)
  video: '#3730a3',         // Video (Deep Indigo)
  yt: '#991b1b',            // YouTube Note (Deep Ruby)
  pptx: '#854d0e',          // PPTX Presentation (Deep Antique Gold)
  docx: '#1e40af',          // Word Document (Deep Cobalt)
  csv: '#115e59',           // CSV Spreadsheet (Deep Teal)
  other: '#334155',         // Other Files (Deep Ink Slate)
};

function getThemeNodeColor(node: GraphNode, isLight: boolean): string {
  const palette = isLight ? OBSIDIAN_LIGHT_COLORS : OBSIDIAN_COLORS;
  if (node.id === 'root-nucleus') return palette.rootNucleus;
  if (node.type === 'folder') return palette.folder;
  if (node.type === 'cluster') return palette.folder;
  return palette[node.type as keyof typeof OBSIDIAN_LIGHT_COLORS] || palette.other;
}

interface SavedGraphSettings {
  nodeSizeMultiplier: number;
  linkDistance: number;
  repulsionStrength: number;
  showLabels: boolean;
  fadeUnconnected: boolean;
  isPhysicsRunning: boolean;
  filterCategory: FilterCategory;
  lastViewMode: ViewMode;
  summaryChartType: SummaryChartType;
}

const getSavedGraphSettings = (): SavedGraphSettings => {
  try {
    const saved = localStorage.getItem('notestack_graph_settings_v2');
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        nodeSizeMultiplier: typeof parsed.nodeSizeMultiplier === 'number' ? parsed.nodeSizeMultiplier : 1.0,
        linkDistance: typeof parsed.linkDistance === 'number' ? parsed.linkDistance : 90,
        repulsionStrength: typeof parsed.repulsionStrength === 'number' ? parsed.repulsionStrength : 700,
        showLabels: typeof parsed.showLabels === 'boolean' ? parsed.showLabels : true,
        fadeUnconnected: typeof parsed.fadeUnconnected === 'boolean' ? parsed.fadeUnconnected : true,
        isPhysicsRunning: typeof parsed.isPhysicsRunning === 'boolean' ? parsed.isPhysicsRunning : true,
        filterCategory: ['all', 'notes', 'code', 'pdf', 'media'].includes(parsed.filterCategory) ? parsed.filterCategory : 'all',
        lastViewMode: (parsed.lastViewMode === 'grid' || parsed.lastViewMode === '2d' || parsed.lastViewMode === 'terminal') ? parsed.lastViewMode : 'terminal',
        summaryChartType: ['fileTypes', 'hubNotes', 'folders', 'storage'].includes(parsed.summaryChartType) ? parsed.summaryChartType : 'fileTypes'
      };
    }
  } catch (e) {
    console.warn("Failed to load saved graph settings:", e);
  }
  return {
    nodeSizeMultiplier: 1.0,
    linkDistance: 90,
    repulsionStrength: 700,
    showLabels: true,
    fadeUnconnected: true,
    isPhysicsRunning: true,
    filterCategory: 'all',
    lastViewMode: 'terminal',
    summaryChartType: 'fileTypes'
  };
};

const formatBytes = (bytes: number): string => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

export const DashboardOverview: React.FC<DashboardOverviewProps> = React.memo(({
  mainDir,
  onSelectMainDirectory: _onSelectMainDirectory,
  onSelectFile,
  onOpenFile,
  onCreateNewNote,
  onCreateFolder,
  onToggleFavorite: _onToggleFavorite,
  hideDotFolders = true,
  isActive = true
}) => {
  const handleOpen = useCallback((file: FileItem) => {
    if (onOpenFile) {
      onOpenFile(file);
    } else {
      onSelectFile(file);
    }
  }, [onOpenFile, onSelectFile]);

  const [savedSettings] = useState<SavedGraphSettings>(getSavedGraphSettings);
  const [viewMode, setViewMode] = useState<ViewMode>(savedSettings.lastViewMode);
  const [filterCategory, setFilterCategory] = useState<FilterCategory>(savedSettings.filterCategory);
  const [summaryChartType, setSummaryChartType] = useState<SummaryChartType>(savedSettings.summaryChartType);
  const [dashSearch, setDashSearch] = useState('');
  const [debouncedGraphSearch, setDebouncedGraphSearch] = useState('');
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedGraphSearch(dashSearch.trim().toLowerCase());
    }, 220);
    return () => clearTimeout(t);
  }, [dashSearch]);
  const [showControlPanel, setShowControlPanel] = useState(false);
  const [showLabels, setShowLabels] = useState(savedSettings.showLabels);
  const [isPhysicsRunning, setIsPhysicsRunning] = useState(savedSettings.isPhysicsRunning);
  const [fadeUnconnected, setFadeUnconnected] = useState(savedSettings.fadeUnconnected);
  const [copiedPath, setCopiedPath] = useState(false);
  const [folderBreadcrumb, setFolderBreadcrumb] = useState<FileItem[]>([]);
  const [graphFolderBreadcrumb, setGraphFolderBreadcrumb] = useState<FileItem[]>([]);

  const activeBrowseFolder = folderBreadcrumb.length > 0 ? folderBreadcrumb[folderBreadcrumb.length - 1] : null;
  const activeGraphBrowseFolder = graphFolderBreadcrumb.length > 0 ? graphFolderBreadcrumb[graphFolderBreadcrumb.length - 1] : null;

  const openGraphNode = useCallback((node: GraphNode) => {
    if (node.id === 'root-nucleus') {
      const rootFolder: FileItem = {
        id: 'root-nucleus',
        name: mainDir.name || 'Main Vault',
        path: '',
        type: 'folder',
        extension: '',
        children: mainDir.files || [],
      };
      setGraphFolderBreadcrumb([rootFolder]);
      return;
    }
    if (node.type === 'folder' && node.item) {
      setGraphFolderBreadcrumb([node.item]);
      return;
    }
    if (node.type === 'cluster') {
      const targetParentId = node.parentId || 'root-nucleus';
      setExpandedClusterIds((prev) => {
        const next = new Set(prev);
        next.add(targetParentId);
        return next;
      });
      setSelectedNode(null);
      setHoveredNode(null);
      return;
    }
    if (node.item) {
      handleOpen(node.item);
    }
  }, [handleOpen, mainDir.files, mainDir.name]);

  const renderLargeExplorerIcon = useCallback((item: FileItem) => {
    const ext = (item.extension || item.name.split('.').pop() || '').toLowerCase();
    if (item.type === 'folder') {
      return { icon: <Folder size={38} strokeWidth={1.6} />, color: 'var(--accent-amber)', bg: 'color-mix(in srgb, var(--accent-amber) 14%, transparent)' };
    }
    if (item.type === 'md' || ext === 'md' || ext === 'markdown' || ext === 'txt') {
      return { icon: <FileText size={36} strokeWidth={1.6} />, color: '#818cf8', bg: 'rgba(129, 140, 248, 0.14)' };
    }
    if (item.type === 'pdf' || ext === 'pdf') {
      return { icon: <BookOpen size={36} strokeWidth={1.6} />, color: '#fb7185', bg: 'rgba(251, 113, 133, 0.14)' };
    }
    if (item.type === 'docx' || ext === 'docx' || ext === 'doc') {
      return { icon: <FileText size={36} strokeWidth={1.6} />, color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)' };
    }
    if (item.type === 'pptx' || ext === 'pptx' || ext === 'ppt' || ext === 'ppsx' || ext === 'odp') {
      return { icon: <Presentation size={36} strokeWidth={1.6} />, color: '#f97316', bg: 'rgba(249, 115, 22, 0.14)' };
    }
    if (item.type === 'csv' || item.type === 'xlsx' || ['csv', 'tsv', 'xlsx', 'xlsm', 'xlsb', 'xls', 'ods'].includes(ext)) {
      return { icon: <FileSpreadsheet size={36} strokeWidth={1.6} />, color: '#22c55e', bg: 'rgba(34, 197, 94, 0.14)' };
    }
    if (item.type === 'ipynb' || ext === 'ipynb') {
      return { icon: <FileCode size={36} strokeWidth={1.6} />, color: '#f97316', bg: 'rgba(249, 115, 22, 0.14)' };
    }
    if (item.type === 'code' || ['js', 'ts', 'tsx', 'jsx', 'py', 'rs', 'go', 'java', 'cpp', 'c', 'html', 'css', 'json', 'sql', 'sh', 'ps1'].includes(ext)) {
      return { icon: <Code size={36} strokeWidth={1.6} />, color: '#4ade80', bg: 'rgba(74, 222, 128, 0.14)' };
    }
    if (item.type === 'image' || ['png', 'jpg', 'jpeg', 'svg', 'webp', 'gif'].includes(ext)) {
      return { icon: <ImageIcon size={36} strokeWidth={1.6} />, color: '#22d3ee', bg: 'rgba(34, 211, 238, 0.14)' };
    }
    if (item.type === 'video' || item.type === 'yt' || ['mp4', 'webm', 'mkv', 'mov', 'avi', 'yt', 'ytvd', 'ytpy'].includes(ext)) {
      return { icon: <Video size={36} strokeWidth={1.6} />, color: item.type === 'yt' ? '#ef4444' : '#c084fc', bg: item.type === 'yt' ? 'rgba(239, 68, 68, 0.14)' : 'rgba(192, 132, 252, 0.14)' };
    }
    if (item.type === 'audio' || ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'wma', 'weba'].includes(ext)) {
      return { icon: <Music size={36} strokeWidth={1.6} />, color: '#ec4899', bg: 'rgba(236, 72, 153, 0.14)' };
    }
    return { icon: <File size={36} strokeWidth={1.6} />, color: 'var(--text-muted)', bg: 'var(--bg-surface)' };
  }, []);

  const renderLargeIconFolderView = useCallback((
    activeFolder: FileItem,
    trail: FileItem[],
    setTrail: React.Dispatch<React.SetStateAction<FileItem[]>>,
    rootLabel: string,
    onClose?: () => void
  ) => {
    const children = [...(activeFolder.children || [])]
      .filter(item => !(hideDotFolders && item.type === 'folder' && item.name.startsWith('.')))
      .sort((a, b) => {
        if (a.type === 'folder' && b.type !== 'folder') return -1;
        if (a.type !== 'folder' && b.type === 'folder') return 1;
        return a.name.localeCompare(b.name);
      });

    return (
      <>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, borderBottom: '1px solid var(--border-color)', paddingBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
            <button
              type="button"
              onClick={() => {
                if (onClose && trail.length <= 1) onClose();
                else setTrail(prev => prev.slice(0, -1));
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 10px',
                borderRadius: 8,
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-main)',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <ArrowLeft size={13} /> Back
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', fontSize: '0.78rem' }}>
              <button
                type="button"
                onClick={() => {
                  if (onClose) onClose();
                  else setTrail([]);
                }}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontWeight: 600, padding: '2px 4px' }}
              >
                {rootLabel}
              </button>
              {trail.map((crumb, idx) => (
                <React.Fragment key={crumb.id}>
                  <ChevronRight size={13} style={{ color: 'var(--text-dim)' }} />
                  <button
                    type="button"
                    onClick={() => setTrail(prev => prev.slice(0, idx + 1))}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: idx === trail.length - 1 ? 'var(--text-main)' : 'var(--text-muted)',
                      fontWeight: idx === trail.length - 1 ? 700 : 600,
                      cursor: 'pointer',
                      padding: '2px 4px'
                    }}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
              {children.length} items
            </span>
            <button
              type="button"
              onClick={() => onCreateNewNote(activeFolder.path)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 10px',
                borderRadius: 8,
                background: 'var(--primary-light)',
                border: '1px solid var(--border-highlight)',
                color: 'var(--primary)',
                fontSize: '0.74rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <FilePlus size={13} /> New Note Here
            </button>
            {onClose && (
              <button
                type="button"
                className="btn-icon"
                onClick={onClose}
                title="Close Folder View"
                style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid var(--border-color)' }}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {children.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-dim)', fontSize: '0.84rem' }}>
            This folder is empty.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))', gap: 12 }}>
            {children.map((item) => {
              const visual = renderLargeExplorerIcon(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.type === 'folder') {
                      setTrail(prev => [...prev, item]);
                    } else {
                      handleOpen(item);
                    }
                  }}
                  title={item.name}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    gap: 10,
                    padding: '16px 10px 12px',
                    borderRadius: 12,
                    background: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-color)',
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'border-color 0.15s ease, transform 0.15s ease'
                  }}
                >
                  <div style={{
                    width: 64,
                    height: 64,
                    borderRadius: 14,
                    background: visual.bg,
                    color: visual.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    {visual.icon}
                  </div>
                  <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <span style={{
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      color: 'var(--text-main)',
                      lineHeight: 1.3,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      wordBreak: 'break-word'
                    }}>
                      {item.name}
                    </span>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>
                      {item.type === 'folder'
                        ? `${item.children?.length || 0} items`
                        : formatBytes(item.size || 0)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </>
    );
  }, [handleOpen, hideDotFolders, onCreateNewNote, renderLargeExplorerIcon]);

  // Obsidian Physics Controls
  const [nodeSizeMultiplier, setNodeSizeMultiplier] = useState(savedSettings.nodeSizeMultiplier);
  const [linkDistance, setLinkDistance] = useState(savedSettings.linkDistance);
  const [repulsionStrength, setRepulsionStrength] = useState(savedSettings.repulsionStrength);

  // Save Settings State automatically to localStorage on any change
  useEffect(() => {
    try {
      localStorage.setItem('notestack_graph_settings_v2', JSON.stringify({
        nodeSizeMultiplier,
        linkDistance,
        repulsionStrength,
        showLabels,
        fadeUnconnected,
        isPhysicsRunning,
        filterCategory,
        lastViewMode: viewMode,
        summaryChartType
      }));
    } catch (e) {
      console.warn("Failed to save graph settings:", e);
    }
  }, [nodeSizeMultiplier, linkDistance, repulsionStrength, showLabels, fadeUnconnected, isPhysicsRunning, filterCategory, viewMode, summaryChartType]);

  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [zoomPercent, setZoomPercent] = useState<number>(100);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Canvas Pan & Zoom State
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const zoomRef = useRef<number>(1.0);
  const isPanningRef = useRef<boolean>(false);
  const startPanRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [expandedClusterIds, setExpandedClusterIds] = useState<Set<string>>(() => new Set());
  const mouseDownNodeRef = useRef<{ node: GraphNode; x: number; y: number } | null>(null);
  const draggedNodeRef = useRef<GraphNode | null>(null);
  const nodePositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  useEffect(() => {
    setExpandedClusterIds(new Set());
  }, [mainDir?.path]);

  const trimmedDashSearch = dashSearch.trim().toLowerCase();

  // Parse MainDirectory structure into Graph Nodes & Edges
  const { initialNodes, initialLinks, analytics } = useMemo(() => {
    const nodeList: GraphNode[] = [];
    const linkList: GraphLink[] = [];
    const allFiles: FileItem[] = [];
    const allFolders: FileItem[] = [];
    const folderParentMap = new Map<string, string>();
    const folderChildCountMap = new Map<string, number>();
    const subtreeStatsMap = new Map<string, { folders: number; files: number }>();
    const folderByIdMap = new Map<string, FileItem>();
    const fileParentMap = new Map<string, string>();
    const MAX_GRAPH_NODES = 2500;
    const MAX_GRAPH_FOLDERS = 600;
    const MAX_SUBFOLDERS_PER_FOLDER = 12;
    const MAX_SUBTREE_FOLDERS = 30;
    const MAX_FILES_PER_FOLDER = 50;
    const includedGraphNodeIds = new Set<string>(['root-nucleus']);
    const collapsedSubtreeParents = new Set<string>();
    const omittedFilesByParent = new Map<string, number>();
    const includedFilesPerParent = new Map<string, number>();

    // Auxiliary assets that are implementation details, not content worth graphing.
    // (style.css and friends clutter the graph without adding navigational value.)
    const GRAPH_HIDDEN_EXTS = new Set([
      'css', 'scss', 'less', 'sass', 'styl', 'map',
      'lock', 'log', 'tmp', 'bak', 'min',
    ]);
    const GRAPH_HIDDEN_NAMES = new Set([
      'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml',
      'cargo.lock', 'composer.lock', 'gemfile.lock',
      'tsconfig.json', 'tsconfig.app.json', 'tsconfig.node.json',
    ]);
    const isGraphHiddenFile = (item: FileItem): boolean => {
      if (item.type === 'folder') return false;
      const name = (item.name || '').toLowerCase();
      if (GRAPH_HIDDEN_NAMES.has(name)) return true;
      const ext = (item.extension || name.split('.').pop() || '').toLowerCase();
      return GRAPH_HIDDEN_EXTS.has(ext);
    };

    const traverse = (items: FileItem[], parentFolderId?: string): { folders: number; files: number } => {
      let folders = 0;
      let files = 0;
      if (!items || !Array.isArray(items)) return { folders, files };
      for (const item of items) {
        if (hideDotFolders && item.type === 'folder' && item.name.startsWith('.')) {
          continue;
        }
        if (isGraphHiddenFile(item)) {
          continue;
        }
        const pId = parentFolderId || 'root-nucleus';
        if (item.type === 'folder') {
          folders++;
          allFolders.push(item);
          folderByIdMap.set(item.id, item);
          folderParentMap.set(item.id, pId);
          folderChildCountMap.set(pId, (folderChildCountMap.get(pId) || 0) + 1);
          const childStats = item.children && item.children.length > 0
            ? traverse(item.children, item.id)
            : { folders: 0, files: 0 };
          subtreeStatsMap.set(item.id, childStats);
          folders += childStats.folders;
          files += childStats.files;
        } else {
          files++;
          allFiles.push(item);
          fileParentMap.set(item.id, pId);
        }
      }
      return { folders, files };
    };

    // Central Vault Nucleus Root Node
    nodeList.push({
      id: 'root-nucleus',
      name: mainDir?.name || 'Main Vault',
      type: 'folder',
      extension: '',
      path: mainDir?.path || '/',
      size: 0,
      lastModified: Date.now(),
      connectionsCount: 0,
      val: 24,
      radius: 9.5,
      color: OBSIDIAN_COLORS.rootNucleus,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0
    });

    if (mainDir?.files) {
      const rootStats = traverse(mainDir.files);
      subtreeStatsMap.set('root-nucleus', rootStats);
    }

    // When searching with >= 2 chars, debounced: reveal only up to 15 simplest matches & at most 8 ancestor folder paths
    const searchExpandedFolderIds = new Set<string>();
    const searchMatchedFileIds = new Set<string>();
    const MAX_SEARCH_MATCH_FILES = 15;
    const MAX_SEARCH_EXPANDED_FOLDERS = 8;
    const getQuickNameScore = (name: string, isFav?: boolean): number => {
      const lower = name.toLowerCase();
      let score = name.length + (name.match(/[0-9_-]/g) || []).length * 2.5;
      if (lower.startsWith('readme') || lower.startsWith('index.') || lower.startsWith('main.') || lower.startsWith('app.')) {
        score -= 12;
      }
      if (isFav) score -= 15;
      return score;
    };

    if (debouncedGraphSearch.length >= 2) {
      const markAncestors = (startFolderId?: string) => {
        let cur = startFolderId;
        while (cur && cur !== 'root-nucleus' && !searchExpandedFolderIds.has(cur)) {
          if (searchExpandedFolderIds.size >= MAX_SEARCH_EXPANDED_FOLDERS) break;
          searchExpandedFolderIds.add(cur);
          cur = folderParentMap.get(cur);
        }
      };

      const matchingFolders = allFolders
        .filter((f) => f.name.toLowerCase().includes(debouncedGraphSearch))
        .sort((a, b) => getQuickNameScore(a.name, a.isFavorite) - getQuickNameScore(b.name, b.isFavorite))
        .slice(0, MAX_SEARCH_EXPANDED_FOLDERS);
      for (const f of matchingFolders) {
        if (searchExpandedFolderIds.size < MAX_SEARCH_EXPANDED_FOLDERS) {
          searchExpandedFolderIds.add(f.id);
          markAncestors(folderParentMap.get(f.id));
        }
      }

      const matchingFiles = allFiles
        .filter(
          (file) =>
            file.name.toLowerCase().includes(debouncedGraphSearch) ||
            (file.path && file.path.toLowerCase().includes(debouncedGraphSearch))
        )
        .sort((a, b) => getQuickNameScore(a.name, a.isFavorite) - getQuickNameScore(b.name, b.isFavorite))
        .slice(0, MAX_SEARCH_MATCH_FILES);
      for (const file of matchingFiles) {
        searchMatchedFileIds.add(file.id);
        markAncestors(fileParentMap.get(file.id));
      }
    }

    // Graph Law — Pass 1:
    // - Always show top-level folders & small folders.
    // - If a folder has many subfolders (>12) or deep branching subfolders (>=3 direct & >30 subtree folders),
    //   collapse its nested subfolders into a named Subtree Cluster node.
    for (const item of allFolders) {
      const pId = folderParentMap.get(item.id) || 'root-nucleus';
      if (!includedGraphNodeIds.has(pId)) continue;
      if (pId !== 'root-nucleus' && !expandedClusterIds.has(pId)) {
        const directSubfolders = folderChildCountMap.get(pId) || 0;
        const parentSubtree = subtreeStatsMap.get(pId);
        const subtreeFolders = parentSubtree?.folders || 0;
        const subtreeFiles = parentSubtree?.files || 0;
        const isDeepBranchingTree =
          (subtreeFiles >= 50 &&
            (directSubfolders > MAX_SUBFOLDERS_PER_FOLDER ||
              (directSubfolders >= 3 && subtreeFolders > MAX_SUBTREE_FOLDERS))) ||
          nodeList.length >= MAX_GRAPH_FOLDERS;
        if (isDeepBranchingTree && !searchExpandedFolderIds.has(item.id)) {
          collapsedSubtreeParents.add(pId);
          continue;
        }
      }
      includedGraphNodeIds.add(item.id);
      nodeList.push({
        id: item.id,
        name: item.name,
        type: 'folder',
        extension: '',
        path: item.path || item.name,
        size: 0,
        lastModified: item.lastModified || Date.now(),
        item,
        parentId: pId,
        isFavorite: item.isFavorite,
        moduleName: item.moduleName,
        connectionsCount: 0,
        val: 14,
        radius: pId === 'root-nucleus' ? 6.2 : 4.6,
        color: OBSIDIAN_COLORS.folder,
        x: (Math.random() - 0.5) * 400,
        y: (Math.random() - 0.5) * 400,
        vx: 0,
        vy: 0
      });
      linkList.push({
        source: pId,
        target: item.id,
        color: 'rgba(245, 158, 11, 0.4)'
      });
    }

    const getSimplerNameScore = (file: FileItem): number => {
      const name = file.name;
      const lower = name.toLowerCase();
      let score = name.length;
      const noiseCount = (name.match(/[0-9_-]/g) || []).length;
      score += noiseCount * 2.5;
      if (lower.startsWith('readme') || lower.startsWith('index.') || lower.startsWith('main.') || lower.startsWith('app.')) {
        score -= 12;
      }
      if (file.isFavorite) score -= 15;
      return score;
    };

    // Pass 2: For folders with <50 files show all; for large folders (>=50 files) openly show the 10 simplest-named files
    const filesByParent = new Map<string, FileItem[]>();
    for (const item of allFiles) {
      const pId = fileParentMap.get(item.id) || 'root-nucleus';
      if (!includedGraphNodeIds.has(pId)) continue;
      let list = filesByParent.get(pId);
      if (!list) {
        list = [];
        filesByParent.set(pId, list);
      }
      list.push(item);
    }

    for (const [pId, parentFiles] of filesByParent.entries()) {
      const isLargeFolder = parentFiles.length >= MAX_FILES_PER_FOLDER;
      const orderedFiles = (isLargeFolder || debouncedGraphSearch.length >= 2)
        ? [...parentFiles].sort((a, b) => getSimplerNameScore(a) - getSimplerNameScore(b))
        : parentFiles;
      const folderFileCap = expandedClusterIds.has(pId) ? 120 : (isLargeFolder ? 10 : MAX_FILES_PER_FOLDER);
      let searchShownInFolder = 0;

      for (const item of orderedFiles) {
        const folderFileCount = includedFilesPerParent.get(pId) || 0;
        const isSearchMatch = searchMatchedFileIds.has(item.id);
        const allowSearchBypass = isSearchMatch && (!isLargeFolder || searchShownInFolder < 10);
        if (!allowSearchBypass && (nodeList.length >= MAX_GRAPH_NODES || folderFileCount >= folderFileCap)) {
          omittedFilesByParent.set(pId, (omittedFilesByParent.get(pId) || 0) + 1);
          continue;
        }
        if (isSearchMatch) searchShownInFolder++;
        includedFilesPerParent.set(pId, folderFileCount + 1);
        const ext = (item.extension || '').toLowerCase();

      let effectiveType: GraphNode['type'] = 'other';
      let nodeColor = OBSIDIAN_COLORS.other;

      if (item.type === 'yt' || ext === 'yt' || ext === 'ytvd' || ext === 'ytpy' || item.name.toLowerCase().endsWith('.yt') || (item.url && item.url.includes('youtu'))) {
        effectiveType = 'yt';
        nodeColor = OBSIDIAN_COLORS.yt;
      } else if (item.type === 'md' || ext === 'md' || ext === 'markdown' || ext === 'txt') {
        effectiveType = 'md';
        nodeColor = OBSIDIAN_COLORS.md;
      } else if (item.type === 'code' || ['js', 'ts', 'tsx', 'jsx', 'py', 'html', 'css', 'json', 'cpp', 'c', 'java', 'go', 'rs', 'sql', 'sh', 'ps1'].includes(ext)) {
        effectiveType = 'code';
        nodeColor = OBSIDIAN_COLORS.code;
      } else if (item.type === 'ipynb' || ext === 'ipynb') {
        effectiveType = 'ipynb';
        nodeColor = OBSIDIAN_COLORS.ipynb;
      } else if (item.type === 'pdf' || ext === 'pdf') {
        effectiveType = 'pdf';
        nodeColor = OBSIDIAN_COLORS.pdf;
      } else if (item.type === 'image' || ['png', 'jpg', 'jpeg', 'svg', 'webp', 'gif'].includes(ext)) {
        effectiveType = 'image';
        nodeColor = OBSIDIAN_COLORS.image;
      } else if (item.type === 'video' || ['mp4', 'webm', 'mkv', 'mov', 'avi'].includes(ext)) {
        effectiveType = 'video';
        nodeColor = OBSIDIAN_COLORS.video;
      } else if (item.type === 'pptx' || ext === 'pptx' || ext === 'ppt') {
        effectiveType = 'pptx';
        nodeColor = OBSIDIAN_COLORS.pptx;
      } else if (item.type === 'docx' || ext === 'docx' || ext === 'doc') {
        effectiveType = 'docx';
        nodeColor = OBSIDIAN_COLORS.docx;
      } else if (item.type === 'csv' || ext === 'csv' || ext === 'xlsx') {
        effectiveType = 'csv';
        nodeColor = OBSIDIAN_COLORS.csv;
      }

      includedGraphNodeIds.add(item.id);
      nodeList.push({
        id: item.id,
        name: item.name,
        type: effectiveType,
        extension: ext,
        path: item.path || item.name,
        size: item.size || 0,
        lastModified: item.lastModified || Date.now(),
        item,
        parentId: pId,
        isFavorite: item.isFavorite,
        moduleName: item.moduleName,
        connectionsCount: 0,
        val: item.isFavorite ? 8 : 4,
        radius: item.isFavorite ? 3.8 : 2.7,
        color: nodeColor,
        x: (Math.random() - 0.5) * 500,
        y: (Math.random() - 0.5) * 500,
        vx: 0,
        vy: 0
      });

      linkList.push({
        source: pId,
        target: item.id,
        color: nodeColor
      });
      }
    }

    // Pass 3: Add named Subtree Cluster & File Overflow nodes for collapsed large folders
    const clusterParents = new Set<string>([
      ...collapsedSubtreeParents,
      ...omittedFilesByParent.keys()
    ]);
    for (const pId of clusterParents) {
      const isSubtreeCollapsed = collapsedSubtreeParents.has(pId);
      const subtreeStats = subtreeStatsMap.get(pId);
      const folderCount = isSubtreeCollapsed ? (subtreeStats?.folders || 0) : 0;
      const omittedDirectFiles = omittedFilesByParent.get(pId) || 0;
      const fileCount = isSubtreeCollapsed
        ? Math.max(omittedDirectFiles, (subtreeStats?.files || 0) - (includedFilesPerParent.get(pId) || 0))
        : omittedDirectFiles;
      const totalOmitted = folderCount + fileCount;
      if (totalOmitted <= 0) continue;

      const parentItem = pId === 'root-nucleus' ? undefined : folderByIdMap.get(pId);
      const parentName = parentItem?.name || mainDir?.name || 'Vault';
      const labelParts: string[] = [];
      if (folderCount > 0) labelParts.push(`${folderCount} folders`);
      if (fileCount > 0) labelParts.push(`${fileCount} files`);
      const label = isSubtreeCollapsed
        ? `${parentName} Tree (+${labelParts.join(' · ')})`
        : `+${labelParts.join(' · ')}`;

      const clusterId = `cluster-${pId}`;
      includedGraphNodeIds.add(clusterId);
      nodeList.push({
        id: clusterId,
        name: label,
        type: 'cluster',
        extension: '',
        path: parentItem?.path || '/',
        size: 0,
        lastModified: Date.now(),
        item: parentItem,
        parentId: pId,
        clusterCount: totalOmitted,
        moduleName: parentItem?.name,
        connectionsCount: 0,
        val: 12,
        radius: isSubtreeCollapsed ? 7 : 5.8,
        color: isSubtreeCollapsed ? '#f59e0b' : '#38bdf8',
        x: (Math.random() - 0.5) * 400,
        y: (Math.random() - 0.5) * 400,
        vx: 0,
        vy: 0
      });
      linkList.push({
        source: pId,
        target: clusterId,
        color: isSubtreeCollapsed ? 'rgba(245, 158, 11, 0.55)' : 'rgba(56, 189, 248, 0.45)'
      });
    }

    // Wiki-link cross connections ([[Note Name]])
    const fileNodeMap = new Map<string, GraphNode>();
    nodeList.forEach(n => fileNodeMap.set(n.name.toLowerCase(), n));

    allFiles.forEach(file => {
      if (file.content) {
        const wikiRegex = /\[\[([^\]]+)\]\]/g;
        let match;
        while ((match = wikiRegex.exec(file.content)) !== null) {
          const targetName = match[1].trim().toLowerCase();
          const targetNode = fileNodeMap.get(targetName) || Array.from(fileNodeMap.values()).find(n => n.name.toLowerCase().startsWith(targetName));
          if (targetNode && targetNode.id !== file.id) {
            linkList.push({
              source: file.id,
              target: targetNode.id,
              color: 'rgba(236, 72, 153, 0.65)',
              isHighlight: true
            });
          }
        }
      }
    });

    const connMap = new Map<string, number>();
    linkList.forEach(l => {
      connMap.set(l.source, (connMap.get(l.source) || 0) + 1);
      connMap.set(l.target, (connMap.get(l.target) || 0) + 1);
    });

    nodeList.forEach(n => {
      n.connectionsCount = connMap.get(n.id) || 0;
      if (n.id !== 'root-nucleus' && n.connectionsCount > 2) {
        n.radius += Math.min(n.connectionsCount * 0.28, 3.2);
      }
    });

    let totalBytes = 0;
    let mdCount = 0;
    let codeCount = 0;
    let pdfCount = 0;
    let officeCount = 0;
    let imageCount = 0;
    let mediaCount = 0;
    let mdBytes = 0;
    let codeBytes = 0;
    let pdfBytes = 0;
    let officeBytes = 0;
    let mediaBytes = 0;

    allFiles.forEach(f => {
      const sz = f.size || 0;
      totalBytes += sz;
      const ext = (f.extension || '').toLowerCase();
      if (f.type === 'md' || ext === 'md') {
        mdCount++;
        mdBytes += sz;
      } else if (f.type === 'code' || f.type === 'ipynb' || ['js', 'ts', 'py', 'cpp', 'html', 'css', 'ipynb'].includes(ext)) {
        codeCount++;
        codeBytes += sz;
      } else if (f.type === 'pdf' || ext === 'pdf') {
        pdfCount++;
        pdfBytes += sz;
      } else if (['docx', 'xlsx', 'pptx', 'csv'].includes(f.type) || ['docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'csv'].includes(ext)) {
        officeCount++;
        officeBytes += sz;
      } else if (['image', 'video', 'yt'].includes(f.type) || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'mp4', 'mov', 'mkv', 'webm'].includes(ext)) {
        if (f.type === 'image' || ['png', 'jpg', 'jpeg'].includes(ext)) imageCount++;
        mediaCount++;
        mediaBytes += sz;
      }
    });

    const recentNotes = [...allFiles]
      .sort((a, b) => (b.lastModified || 0) - (a.lastModified || 0))
      .slice(0, 8);

    const largestFiles = [...allFiles]
      .sort((a, b) => (b.size || 0) - (a.size || 0))
      .slice(0, 5);

    const favoriteFiles = allFiles.filter(f => f.isFavorite).slice(0, 6);

    return {
      initialNodes: nodeList,
      initialLinks: linkList,
      analytics: {
        totalFiles: allFiles.length,
        totalFolders: allFolders.length,
        totalBytes,
        mdCount,
        codeCount,
        pdfCount,
        officeCount,
        imageCount,
        mediaCount,
        mdBytes,
        codeBytes,
        pdfBytes,
        officeBytes,
        mediaBytes,
        recentNotes,
        largestFiles,
        favoriteFiles,
        allFolders,
        allFiles
      }
    };
  }, [mainDir, hideDotFolders, expandedClusterIds, debouncedGraphSearch]);

  const graphSearchMatches = useMemo(() => {
    if (!trimmedDashSearch) return { items: [] as FileItem[], total: 0 };
    const scoreName = (item: FileItem): number => {
      const name = item.name;
      const lower = name.toLowerCase();
      let score = name.length + (name.match(/[0-9_-]/g) || []).length * 2.5;
      if (lower.startsWith('readme') || lower.startsWith('index.') || lower.startsWith('main.') || lower.startsWith('app.')) {
        score -= 12;
      }
      if (item.isFavorite) score -= 15;
      return score;
    };
    const prefixMatches: FileItem[] = [];
    const substringMatches: FileItem[] = [];
    const checkItem = (item: FileItem) => {
      const lowerName = item.name.toLowerCase();
      if (lowerName.startsWith(trimmedDashSearch)) {
        prefixMatches.push(item);
      } else if (
        lowerName.includes(trimmedDashSearch) ||
        (item.path && item.path.toLowerCase().includes(trimmedDashSearch))
      ) {
        substringMatches.push(item);
      }
    };
    for (const node of initialNodes) {
      if (node.id === 'root-nucleus' || node.type === 'cluster' || !node.item) continue;
      checkItem(node.item);
    }
    prefixMatches.sort((a, b) => scoreName(a) - scoreName(b));
    substringMatches.sort((a, b) => scoreName(a) - scoreName(b));
    const combined = [...prefixMatches, ...substringMatches];
    return {
      items: combined.slice(0, 60),
      total: combined.length
    };
  }, [initialNodes, trimmedDashSearch]);

  // Derived Analytics Data for Summary Graph Changer
  const topConnectedHubNotes = useMemo(() => {
    return [...initialNodes]
      .filter(n => n.id !== 'root-nucleus')
      .sort((a, b) => b.connectionsCount - a.connectionsCount)
      .slice(0, 6);
  }, [initialNodes]);

  const folderDensities = useMemo(() => {
    return analytics.allFolders.map(folder => ({
      ...folder,
      count: folder.children?.length || 0
    })).sort((a, b) => b.count - a.count);
  }, [analytics.allFolders]);

  // Maintain active 2D Node Instances across physics ticks
  const nodesRef = useRef<GraphNode[]>([]);
  const linksRef = useRef<GraphLink[]>([]);

  // Shared stabilized physics tick used both for initial pre-settling and live animation
  const stepGraphPhysics = useCallback((
    nodes: GraphNode[],
    links: GraphLink[],
    targetLinkDist: number,
    repulsion: number,
    draggedNode: GraphNode | null
  ): number => {
    const applyPairRepulsion = (n1: GraphNode, n2: GraphNode) => {
      let dx = n2.x - n1.x;
      let dy = n2.y - n1.y;
      if (dx === 0 && dy === 0) {
        dx = 0.5;
        dy = 0.5;
      }
      const rawDistSq = dx * dx + dy * dy;
      if (rawDistSq >= 202500) return; // 450^2
      const distSq = Math.max(rawDistSq, 400);
      const dist = Math.sqrt(rawDistSq) || 1;
      const force = repulsion / distSq;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      n1.vx -= fx;
      n1.vy -= fy;
      n2.vx += fx;
      n2.vy += fy;
    };

    if (nodes.length <= 150) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          applyPairRepulsion(nodes[i], nodes[j]);
        }
      }
    } else {
      // O(N) spatial hash grid for large vaults
      const CELL_SIZE = 450;
      const grid = new Map<string, number[]>();
      for (let i = 0; i < nodes.length; i++) {
        const cx = Math.floor(nodes[i].x / CELL_SIZE);
        const cy = Math.floor(nodes[i].y / CELL_SIZE);
        const key = `${cx},${cy}`;
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(i);
      }

      for (let i = 0; i < nodes.length; i++) {
        const n1 = nodes[i];
        const cx = Math.floor(n1.x / CELL_SIZE);
        const cy = Math.floor(n1.y / CELL_SIZE);
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const bucket = grid.get(`${cx + ox},${cy + oy}`);
            if (!bucket) continue;
            for (let k = 0; k < bucket.length; k++) {
              const j = bucket[k];
              if (j > i) {
                applyPairRepulsion(n1, nodes[j]);
              }
            }
          }
        }
      }
    }

    for (const link of links) {
      if (!link.sourceNode || !link.targetNode) continue;
      const s = link.sourceNode;
      const t = link.targetNode;
      const dx = t.x - s.x;
      const dy = t.y - s.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const force = (dist - targetLinkDist) * 0.035;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;

      s.vx += fx;
      s.vy += fy;
      t.vx -= fx;
      t.vy -= fy;
    }

    const maxVel = 10;
    for (const n of nodes) {
      if (n === draggedNode) continue;

      if (n.id === 'root-nucleus') {
        n.vx *= 0.7;
        n.vy *= 0.7;
        n.x += n.vx;
        n.y += n.vy;
        continue;
      }

      const dx = 0 - n.x;
      const dy = 0 - n.y;
      n.vx += dx * 0.0006;
      n.vy += dy * 0.0006;

      n.vx *= 0.86;
      n.vy *= 0.86;

      const speedSq = n.vx * n.vx + n.vy * n.vy;
      if (speedSq > maxVel * maxVel) {
        const speed = Math.sqrt(speedSq);
        n.vx = (n.vx / speed) * maxVel;
        n.vy = (n.vy / speed) * maxVel;
      }

      n.x += n.vx;
      n.y += n.vy;
    }

    let maxSpeedSq = 0;
    for (const n of nodes) {
      const s2 = n.vx * n.vx + n.vy * n.vy;
      if (s2 > maxSpeedSq) maxSpeedSq = s2;
    }
    return maxSpeedSq;
  }, []);

  // Place nodes in a clean hierarchical radial tree and pre-settle before first render
  const layoutAndSettleNodes = useCallback((
    nodes: GraphNode[],
    links: GraphLink[],
    targetLinkDist: number,
    repulsion: number
  ) => {
    const nodeMap = new Map<string, GraphNode>();
    const childrenMap = new Map<string, GraphNode[]>();
    nodes.forEach(n => {
      nodeMap.set(n.id, n);
      if (n.id !== 'root-nucleus') {
        const pid = n.parentId && nodeMap.has(n.parentId) ? n.parentId : (n.parentId || 'root-nucleus');
        if (!childrenMap.has(pid)) childrenMap.set(pid, []);
        childrenMap.get(pid)!.push(n);
      }
    });

    // Compute subtree sizes so larger folders get wider angular sectors
    const weightCache = new Map<string, number>();
    const getWeight = (id: string, visited = new Set<string>()): number => {
      if (weightCache.has(id)) return weightCache.get(id)!;
      if (visited.has(id)) return 1;
      visited.add(id);
      const kids = childrenMap.get(id) || [];
      let w = 1;
      for (const k of kids) {
        w += getWeight(k.id, visited);
      }
      weightCache.set(id, w);
      return w;
    };

    const root = nodeMap.get('root-nucleus');
    if (root) {
      root.x = 0;
      root.y = 0;
      root.vx = 0;
      root.vy = 0;
    }

    const placeSubtree = (parentId: string, px: number, py: number, startAngle: number, endAngle: number, depth: number) => {
      const kids = childrenMap.get(parentId) || [];
      if (kids.length === 0) return;

      const totalWeight = kids.reduce((acc, k) => acc + getWeight(k.id), 0) || kids.length;
      const baseDist = Math.max(targetLinkDist, 65) * (depth === 0 ? 1.15 : 0.95);
      let cursor = startAngle;

      kids.forEach((child, idx) => {
        const w = getWeight(child.id);
        const span = ((endAngle - startAngle) * w) / totalWeight;
        const midAngle = cursor + span / 2;
        const stagger = kids.length > 8 ? (1 + (idx % 3) * 0.22) : 1;
        const r = baseDist * stagger;

        child.x = px + Math.cos(midAngle) * r;
        child.y = py + Math.sin(midAngle) * r;
        child.vx = 0;
        child.vy = 0;

        placeSubtree(child.id, child.x, child.y, cursor, cursor + span, depth + 1);
        cursor += span;
      });
    };

    // Include any orphan nodes whose parentId wasn't in nodeMap
    const placedIds = new Set<string>(['root-nucleus']);
    const markPlaced = (pid: string) => {
      for (const k of (childrenMap.get(pid) || [])) {
        if (!placedIds.has(k.id)) {
          placedIds.add(k.id);
          markPlaced(k.id);
        }
      }
    };
    markPlaced('root-nucleus');

    placeSubtree('root-nucleus', 0, 0, 0, Math.PI * 2, 0);

    let orphanIdx = 0;
    nodes.forEach(n => {
      if (!placedIds.has(n.id)) {
        orphanIdx++;
        const angle = orphanIdx * 2.399963; // golden angle
        const r = Math.max(targetLinkDist, 80) * (1 + Math.sqrt(orphanIdx) * 0.4);
        n.x = Math.cos(angle) * r;
        n.y = Math.sin(angle) * r;
        n.vx = 0;
        n.vy = 0;
      }
    });

    // Run damped physics ticks synchronously so the graph starts already settled at equilibrium
    const settleTicks = nodes.length > 250 ? 20 : nodes.length > 120 ? 45 : 85;
    for (let tick = 0; tick < settleTicks; tick++) {
      stepGraphPhysics(nodes, links, targetLinkDist, repulsion, null);
    }
    nodes.forEach(n => {
      n.vx = 0;
      n.vy = 0;
      nodePositionsRef.current.set(n.id, { x: n.x, y: n.y });
    });
  }, [stepGraphPhysics]);

  useEffect(() => {
    const updatedNodes = initialNodes.map(n => {
      const saved = nodePositionsRef.current.get(n.id);
      if (saved) {
        return { ...n, x: saved.x, y: saved.y, vx: 0, vy: 0 };
      }
      return { ...n };
    });

    const hasAnySaved = initialNodes.some(n => n.id !== 'root-nucleus' && nodePositionsRef.current.has(n.id));
    nodesRef.current = updatedNodes;

    const nodeMap = new Map<string, GraphNode>();
    updatedNodes.forEach(n => nodeMap.set(n.id, n));

    const boundLinks = initialLinks.map(l => ({
      ...l,
      sourceNode: nodeMap.get(l.source),
      targetNode: nodeMap.get(l.target)
    })).filter(l => l.sourceNode && l.targetNode);

    linksRef.current = boundLinks;

    if (!hasAnySaved && updatedNodes.length > 0) {
      layoutAndSettleNodes(updatedNodes, boundLinks, linkDistance, repulsionStrength);
    } else {
      // Place any newly added nodes near their parent so they don't scatter
      updatedNodes.forEach((n, idx) => {
        if (n.id !== 'root-nucleus' && !nodePositionsRef.current.has(n.id)) {
          const parent = n.parentId ? nodeMap.get(n.parentId) : nodeMap.get('root-nucleus');
          const px = parent ? parent.x : 0;
          const py = parent ? parent.y : 0;
          const angle = idx * 2.399963;
          n.x = px + Math.cos(angle) * Math.max(linkDistance, 60);
          n.y = py + Math.sin(angle) * Math.max(linkDistance, 60);
          n.vx = 0;
          n.vy = 0;
          nodePositionsRef.current.set(n.id, { x: n.x, y: n.y });
        }
      });
    }
  }, [initialNodes, initialLinks, layoutAndSettleNodes]);

  const isNodeMatchingFilter = useCallback((node: GraphNode): boolean => {
    if (node.type === 'folder') return true;
    if (filterCategory === 'all') return true;
    if (filterCategory === 'notes') return node.type === 'md';
    if (filterCategory === 'code') return node.type === 'code';
    if (filterCategory === 'pdf') return node.type === 'pdf';
    if (filterCategory === 'media') return ['image', 'video', 'pptx', 'docx', 'csv', 'other'].includes(node.type);
    return true;
  }, [filterCategory]);

  const isNodeMatchingSearch = useCallback((node: GraphNode): boolean => {
    if (!dashSearch.trim()) return true;
    const q = dashSearch.toLowerCase();
    return node.name.toLowerCase().includes(q) || node.path.toLowerCase().includes(q);
  }, [dashSearch]);

  // Center & Reset Canvas View
  const handleCenterView = useCallback(() => {
    if (!containerRef.current) return;
    panRef.current = { x: containerRef.current.clientWidth / 2, y: containerRef.current.clientHeight / 2 };
    zoomRef.current = 1.0;
    setZoomPercent(100);
  }, []);

  const handleZoomStep = useCallback((factor: number) => {
    if (!containerRef.current) return;
    const w = containerRef.current.clientWidth || 800;
    const h = containerRef.current.clientHeight || 600;
    const cx = w / 2;
    const cy = h / 2;
    const nextZoom = Math.min(Math.max(zoomRef.current * factor, 0.25), 4.5);
    panRef.current = {
      x: cx - (cx - panRef.current.x) * (nextZoom / zoomRef.current),
      y: cy - (cy - panRef.current.y) * (nextZoom / zoomRef.current)
    };
    zoomRef.current = nextZoom;
    setZoomPercent(Math.round(nextZoom * 100));
  }, []);

  const handleFocusNode = useCallback((node: GraphNode) => {
    if (!containerRef.current) return;
    const w = containerRef.current.clientWidth || 800;
    const h = containerRef.current.clientHeight || 600;
    panRef.current = {
      x: w / 2 - node.x * zoomRef.current,
      y: h / 2 - node.y * zoomRef.current
    };
  }, []);

  const handleResetPositions = useCallback(() => {
    layoutAndSettleNodes(nodesRef.current, linksRef.current, linkDistance, repulsionStrength);
    handleCenterView();
  }, [handleCenterView, layoutAndSettleNodes, linkDistance, repulsionStrength]);

  const copyPath = (path: string) => {
    navigator.clipboard.writeText(path);
    setCopiedPath(true);
    setTimeout(() => setCopiedPath(false), 1800);
  };

  // Global Ctrl+F / Escape listener for fast searching
  useEffect(() => {
    if (!isActive) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && (dashSearch || document.activeElement === searchInputRef.current)) {
        e.preventDefault();
        setDashSearch('');
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, dashSearch]);

  // Pure 2D HTML5 Canvas Force Physics & Obsidian Graph Rendering Engine
  useEffect(() => {
    if (!isActive || viewMode !== '2d') return;
    if (!canvasRef.current || !containerRef.current) return;

    const canvas = canvasRef.current;
    const container = containerRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let needsInitialDraw = true;
    let lastPanX = NaN;
    let lastPanY = NaN;
    let lastZoom = NaN;

    const readThemeTokens = () => {
      const cs = getComputedStyle(document.body);
      const dataTheme =
        document.documentElement.getAttribute('data-theme') ||
        document.body.getAttribute('data-theme') ||
        'dark';
      const isLight = dataTheme === 'light' || dataTheme === 'sepia';
      return {
        isLight,
        isSepia: dataTheme === 'sepia',
        themeBg: cs.getPropertyValue('--bg-main').trim() || OBSIDIAN_COLORS.bg,
        themeSurface: cs.getPropertyValue('--bg-surface-elevated').trim() || (isLight ? 'rgba(255, 255, 255, 0.96)' : 'rgba(15, 23, 42, 0.94)'),
        themeText: cs.getPropertyValue('--text-main').trim() || (isLight ? '#0f172a' : '#f8fafc'),
        themeMuted: cs.getPropertyValue('--text-muted').trim() || (isLight ? '#475569' : '#94a3b8'),
        themePrimary: cs.getPropertyValue('--primary').trim() || '#6366f1',
      };
    };

    let theme = readThemeTokens();
    const themeObserver = new MutationObserver(() => {
      theme = readThemeTokens();
      needsInitialDraw = true;
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });

    const resize = () => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 600;
      canvas.width = w * window.devicePixelRatio;
      canvas.height = h * window.devicePixelRatio;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      if (panRef.current.x === 0 && panRef.current.y === 0) {
        panRef.current = { x: w / 2, y: h / 2 };
      }
      needsInitialDraw = true;
    };

    resize();
    window.addEventListener('resize', resize);

    const getConnectedNodeIds = (targetId?: string): Set<string> => {
      const set = new Set<string>();
      if (!targetId) return set;
      set.add(targetId);
      linksRef.current.forEach(l => {
        if (l.source === targetId) set.add(l.target);
        if (l.target === targetId) set.add(l.source);
      });
      return set;
    };

    const renderLoop = () => {
      const width = container.clientWidth || 800;
      const height = container.clientHeight || 600;

      const nodes = nodesRef.current;
      const links = linksRef.current;

      // 1. Physics Step (auto-sleeps when settled and not dragging)
      let physicsMoved = false;
      if (isPhysicsRunning) {
        const maxSpeedSq = stepGraphPhysics(nodes, links, linkDistance, repulsionStrength, draggedNodeRef.current);
        physicsMoved = draggedNodeRef.current !== null || maxSpeedSq >= 0.0025;
        if (physicsMoved) {
          for (const n of nodes) {
            if (n !== draggedNodeRef.current) {
              nodePositionsRef.current.set(n.id, { x: n.x, y: n.y });
            }
          }
        }
      }

      const cameraMoved =
        panRef.current.x !== lastPanX ||
        panRef.current.y !== lastPanY ||
        zoomRef.current !== lastZoom;

      if (!needsInitialDraw && !physicsMoved && !cameraMoved && draggedNodeRef.current === null) {
        animId = requestAnimationFrame(renderLoop);
        return;
      }

      needsInitialDraw = false;
      lastPanX = panRef.current.x;
      lastPanY = panRef.current.y;
      lastZoom = zoomRef.current;

      ctx.save();
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

      ctx.fillStyle = theme.themeBg;
      ctx.fillRect(0, 0, width, height);

      // Subtle ambient constellation vignette (theme-aware)
      const bgGrad = ctx.createRadialGradient(width * 0.5, height * 0.48, 20, width * 0.5, height * 0.48, Math.max(width, height) * 0.65);
      if (theme.isLight) {
        bgGrad.addColorStop(0, theme.isSepia ? 'rgba(148, 93, 37, 0.06)' : 'rgba(99, 102, 241, 0.05)');
        bgGrad.addColorStop(0.55, 'rgba(99, 102, 241, 0.02)');
        bgGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        bgGrad.addColorStop(0, 'rgba(56, 189, 248, 0.045)');
        bgGrad.addColorStop(0.5, 'rgba(99, 102, 241, 0.02)');
        bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(panRef.current.x, panRef.current.y);
      ctx.scale(zoomRef.current, zoomRef.current);

      const invZoom = 1 / zoomRef.current;
      const padWorld = 70 * invZoom;
      const viewMinX = -panRef.current.x * invZoom - padWorld;
      const viewMaxX = (width - panRef.current.x) * invZoom + padWorld;
      const viewMinY = -panRef.current.y * invZoom - padWorld;
      const viewMaxY = (height - panRef.current.y) * invZoom + padWorld;

      // Subtle spatial dot grid in world coordinates
      if (zoomRef.current >= 0.45) {
        const gridStep = 44;
        const startX = Math.floor(viewMinX / gridStep) * gridStep;
        const startY = Math.floor(viewMinY / gridStep) * gridStep;
        ctx.fillStyle = theme.isLight
          ? (theme.isSepia ? 'rgba(92, 75, 46, 0.14)' : 'rgba(15, 23, 42, 0.11)')
          : OBSIDIAN_COLORS.dotGrid;
        const dotR = 1.0 * invZoom;
        ctx.beginPath();
        for (let gx = startX; gx <= viewMaxX; gx += gridStep) {
          for (let gy = startY; gy <= viewMaxY; gy += gridStep) {
            ctx.moveTo(gx + dotR, gy);
            ctx.arc(gx, gy, dotR, 0, Math.PI * 2);
          }
        }
        ctx.fill();
      }

      const activeFocusNode = hoveredNode || selectedNode;
      const activeConnectedSet = getConnectedNodeIds(activeFocusNode?.id);
      const isSearching = Boolean(dashSearch.trim());

      // 3. Draw Connecting Edges (cluster-tinted constellation lines + viewport culling)
      const hasFocusOrSearch = Boolean(activeFocusNode || isSearching);
      if (!hasFocusOrSearch) {
        const edgeBatches = new Map<string, GraphLink[]>();
        for (const link of links) {
          if (!link.sourceNode || !link.targetNode || link.isHighlight) continue;
          const s = link.sourceNode;
          const t = link.targetNode;
          if (
            (s.x < viewMinX && t.x < viewMinX) ||
            (s.x > viewMaxX && t.x > viewMaxX) ||
            (s.y < viewMinY && t.y < viewMinY) ||
            (s.y > viewMaxY && t.y > viewMaxY)
          ) {
            continue;
          }
          const batchColor = theme.isLight
            ? 'rgba(15, 23, 42, 0.34)'
            : (link.color || OBSIDIAN_COLORS.linkNormal);
          let arr = edgeBatches.get(batchColor);
          if (!arr) {
            arr = [];
            edgeBatches.set(batchColor, arr);
          }
          arr.push(link);
        }

        ctx.lineWidth = (theme.isLight ? 1.0 : 0.9) * invZoom;
        ctx.globalAlpha = theme.isLight ? 0.45 : 0.36;
        for (const [edgeColor, batch] of edgeBatches.entries()) {
          ctx.beginPath();
          ctx.strokeStyle = edgeColor;
          for (const link of batch) {
            ctx.moveTo(link.sourceNode!.x, link.sourceNode!.y);
            ctx.lineTo(link.targetNode!.x, link.targetNode!.y);
          }
          ctx.stroke();
        }

        // Draw highlighted wiki-link edges
        ctx.beginPath();
        ctx.strokeStyle = theme.isLight ? theme.themePrimary : 'rgba(226, 232, 240, 0.42)';
        ctx.lineWidth = 1.0 * invZoom;
        ctx.globalAlpha = theme.isLight ? 0.5 : 0.45;
        for (const link of links) {
          if (!link.isHighlight || !link.sourceNode || !link.targetNode) continue;
          const s = link.sourceNode;
          const t = link.targetNode;
          if (
            (s.x < viewMinX && t.x < viewMinX) ||
            (s.x > viewMaxX && t.x > viewMaxX) ||
            (s.y < viewMinY && t.y < viewMinY) ||
            (s.y > viewMaxY && t.y > viewMaxY)
          ) {
            continue;
          }
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(t.x, t.y);
        }
        ctx.stroke();
      } else {
        // Batched dimmed edges
        ctx.beginPath();
        ctx.strokeStyle = theme.isLight ? 'rgba(15, 23, 42, 0.14)' : OBSIDIAN_COLORS.linkDim;
        ctx.lineWidth = 0.8 * invZoom;
        ctx.globalAlpha = fadeUnconnected ? (theme.isLight ? 0.08 : 0.04) : (theme.isLight ? 0.22 : 0.15);
        for (const link of links) {
          if (!link.sourceNode || !link.targetNode) continue;
          const s = link.sourceNode;
          const t = link.targetNode;
          if (
            (s.x < viewMinX && t.x < viewMinX) ||
            (s.x > viewMaxX && t.x > viewMaxX) ||
            (s.y < viewMinY && t.y < viewMinY) ||
            (s.y > viewMaxY && t.y > viewMaxY)
          ) {
            continue;
          }
          const isEdgeHighlighted = activeFocusNode
            ? (s.id === activeFocusNode.id || t.id === activeFocusNode.id)
            : ((isNodeMatchingSearch(s) && isNodeMatchingFilter(s)) || (isNodeMatchingSearch(t) && isNodeMatchingFilter(t)));
          if (isEdgeHighlighted) continue;
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(t.x, t.y);
        }
        ctx.stroke();

        // Batched highlighted edges (soft outer glow + crisp inner core)
        const highlightEdgeColor = theme.isLight ? theme.themePrimary : OBSIDIAN_COLORS.linkHighlight;
        ctx.beginPath();
        ctx.strokeStyle = highlightEdgeColor;
        ctx.lineWidth = 4.5 * invZoom;
        ctx.globalAlpha = 0.22;
        for (const link of links) {
          if (!link.sourceNode || !link.targetNode) continue;
          const s = link.sourceNode;
          const t = link.targetNode;
          const isEdgeHighlighted = activeFocusNode
            ? (s.id === activeFocusNode.id || t.id === activeFocusNode.id)
            : ((isNodeMatchingSearch(s) && isNodeMatchingFilter(s)) || (isNodeMatchingSearch(t) && isNodeMatchingFilter(t)));
          if (!isEdgeHighlighted) continue;
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(t.x, t.y);
        }
        ctx.stroke();

        ctx.beginPath();
        ctx.strokeStyle = highlightEdgeColor;
        ctx.lineWidth = 1.9 * invZoom;
        ctx.globalAlpha = 0.94;
        for (const link of links) {
          if (!link.sourceNode || !link.targetNode) continue;
          const s = link.sourceNode;
          const t = link.targetNode;
          const isEdgeHighlighted = activeFocusNode
            ? (s.id === activeFocusNode.id || t.id === activeFocusNode.id)
            : ((isNodeMatchingSearch(s) && isNodeMatchingFilter(s)) || (isNodeMatchingSearch(t) && isNodeMatchingFilter(t)));
          if (!isEdgeHighlighted) continue;
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(t.x, t.y);
        }
        ctx.stroke();
      }

      ctx.globalAlpha = 1.0;

      // 4. Draw Graph Nodes (viewport culled)
      for (const node of nodes) {
        const drawRadius = node.radius * nodeSizeMultiplier;
        if (
          node.x + drawRadius < viewMinX ||
          node.x - drawRadius > viewMaxX ||
          node.y + drawRadius < viewMinY ||
          node.y - drawRadius > viewMaxY
        ) {
          continue;
        }
        const matchesSearch = isNodeMatchingSearch(node);
        const matchesFilter = isNodeMatchingFilter(node);
        const isHovered = hoveredNode?.id === node.id;
        const isSelected = selectedNode?.id === node.id;
        const isConnected = activeConnectedSet.has(node.id);

        let effectiveOpacity = 1.0;
        if (activeFocusNode) {
          effectiveOpacity = (isHovered || isSelected || isConnected) ? 1.0 : (fadeUnconnected ? 0.18 : 0.45);
        } else if (isSearching) {
          effectiveOpacity = matchesSearch ? 1.0 : (fadeUnconnected ? 0.12 : 0.35);
        } else if (!matchesFilter) {
          effectiveOpacity = 0.2;
        }

        const nodeColor = getThemeNodeColor(node, theme.isLight);

        ctx.globalAlpha = effectiveOpacity;

        // Compact Neon Radial Glow for Hub / Root / High-Degree Nodes
        if (node.id === 'root-nucleus' || node.type === 'folder' || node.connectionsCount >= 5) {
          const glowR = drawRadius * (node.id === 'root-nucleus' ? 1.9 : 1.65);
          const grad = ctx.createRadialGradient(node.x, node.y, drawRadius * 0.3, node.x, node.y, glowR);
          grad.addColorStop(0, nodeColor);
          grad.addColorStop(0.5, `${nodeColor}44`);
          grad.addColorStop(1, `${nodeColor}00`);
          ctx.beginPath();
          ctx.arc(node.x, node.y, glowR, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.globalAlpha = effectiveOpacity * (node.id === 'root-nucleus' ? (theme.isLight ? 0.28 : 0.42) : (theme.isLight ? 0.22 : 0.34));
          ctx.fill();
          ctx.globalAlpha = effectiveOpacity;
        }

        if (isHovered || isSelected || (isSearching && matchesSearch)) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, drawRadius + 2.6, 0, Math.PI * 2);
          ctx.fillStyle = nodeColor;
          ctx.globalAlpha = 0.2;
          ctx.fill();
          ctx.globalAlpha = effectiveOpacity;

          ctx.beginPath();
          ctx.arc(node.x, node.y, drawRadius + 1.6, 0, Math.PI * 2);
          ctx.strokeStyle = isHovered ? (theme.isLight ? theme.themeText : '#ffffff') : (isSelected ? theme.themePrimary : nodeColor);
          ctx.lineWidth = 1.3 / zoomRef.current;
          ctx.stroke();
        }

        // Solid Node Circle (cluster dashed ring, orbital root nucleus, rimmed folder hub, or crisp file node)
        if (node.type === 'cluster') {
          ctx.save();
          ctx.beginPath();
          ctx.arc(node.x, node.y, drawRadius, 0, Math.PI * 2);
          ctx.fillStyle = nodeColor;
          ctx.globalAlpha = effectiveOpacity * 0.28;
          ctx.fill();
          ctx.globalAlpha = effectiveOpacity * 0.85;
          ctx.setLineDash([2.5 * invZoom, 2 * invZoom]);
          ctx.strokeStyle = nodeColor;
          ctx.lineWidth = 1.15 * invZoom;
          ctx.stroke();
          ctx.restore();
        } else if (node.id === 'root-nucleus') {
          // Orbital halo ring around Vault Core
          ctx.save();
          ctx.beginPath();
          ctx.arc(node.x, node.y, drawRadius + 4.5 * invZoom, 0, Math.PI * 2);
          ctx.setLineDash([3 * invZoom, 3 * invZoom]);
          ctx.strokeStyle = nodeColor;
          ctx.globalAlpha = effectiveOpacity * 0.55;
          ctx.lineWidth = 1.1 * invZoom;
          ctx.stroke();
          ctx.restore();

          ctx.beginPath();
          ctx.arc(node.x, node.y, drawRadius, 0, Math.PI * 2);
          ctx.fillStyle = nodeColor;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(node.x, node.y, drawRadius * 0.42, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = effectiveOpacity * 0.78;
          ctx.fill();
          ctx.globalAlpha = effectiveOpacity;
        } else {
          ctx.beginPath();
          ctx.arc(node.x, node.y, drawRadius, 0, Math.PI * 2);
          ctx.fillStyle = nodeColor;
          ctx.fill();

          if (node.type === 'folder' || isHovered || isSelected) {
            ctx.beginPath();
            ctx.arc(node.x, node.y, drawRadius, 0, Math.PI * 2);
            ctx.strokeStyle = theme.isLight ? 'rgba(15, 23, 42, 0.38)' : 'rgba(255, 255, 255, 0.42)';
            ctx.lineWidth = 1.05 * invZoom;
            ctx.stroke();
          }
        }

        // 5. Draw Clean Side-Aligned Constellation Labels
        const isPriorityNode =
          isHovered ||
          isSelected ||
          (isSearching && matchesSearch) ||
          node.id === 'root-nucleus' ||
          (node.type === 'folder' && node.parentId === 'root-nucleus') ||
          node.type === 'cluster';
        const shouldShowLabel =
          (showLabels && (zoomRef.current >= 1.15 || isPriorityNode || (node.type === 'folder' && zoomRef.current >= 0.65))) ||
          isHovered ||
          isSelected ||
          (isSearching && matchesSearch) ||
          node.id === 'root-nucleus';

        if (shouldShowLabel && effectiveOpacity > 0.3) {
          const fontSize = (isHovered || isSelected || node.id === 'root-nucleus' ? 12 : (node.type === 'folder' ? 11.5 : 10)) / Math.sqrt(zoomRef.current);
          ctx.font = `${isHovered || isSelected || node.type === 'folder' ? '600' : '500'} ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';

          const textX = node.x + drawRadius + 6 * invZoom;
          const textY = node.y;
          const labelText = node.name;

          if (isHovered || isSelected) {
            const metrics = ctx.measureText(labelText);
            const padX = 6 * invZoom;
            const padY = 3.5 * invZoom;
            const pillX = textX - padX;
            const pillY = textY - fontSize / 2 - padY;
            const pillW = metrics.width + padX * 2;
            const pillH = fontSize + padY * 2;
            ctx.fillStyle = theme.themeSurface;
            ctx.globalAlpha = 0.92;
            ctx.beginPath();
            ctx.roundRect(pillX, pillY, pillW, pillH, 5 * invZoom);
            ctx.fill();
            ctx.strokeStyle = nodeColor;
            ctx.globalAlpha = 0.55;
            ctx.lineWidth = 1 * invZoom;
            ctx.stroke();
            ctx.globalAlpha = effectiveOpacity;
            ctx.fillStyle = theme.themeText;
            ctx.fillText(labelText, textX, textY);
          } else {
            ctx.fillStyle = theme.themeText;
            ctx.globalAlpha = isPriorityNode ? effectiveOpacity : effectiveOpacity * 0.88;
            ctx.fillText(labelText, textX, textY);
          }
        }
      }

      ctx.restore();
      ctx.restore();

      animId = requestAnimationFrame(renderLoop);
    };

    renderLoop();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      themeObserver.disconnect();
    };
  }, [isActive, viewMode, isPhysicsRunning, nodeSizeMultiplier, linkDistance, repulsionStrength, showLabels, fadeUnconnected, dashSearch, hoveredNode, selectedNode, isNodeMatchingFilter, isNodeMatchingSearch]);

  // Canvas Mouse & Gesture Handlers
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !containerRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const worldX = (mx - panRef.current.x) / zoomRef.current;
    const worldY = (my - panRef.current.y) / zoomRef.current;

    const clicked = nodesRef.current.find(n => {
      const dx = n.x - worldX;
      const dy = n.y - worldY;
      return Math.sqrt(dx * dx + dy * dy) <= (n.radius * nodeSizeMultiplier + 6);
    });

    if (clicked) {
      mouseDownNodeRef.current = { node: clicked, x: e.clientX, y: e.clientY };
      draggedNodeRef.current = clicked;
      setSelectedNode(clicked);
    } else {
      mouseDownNodeRef.current = null;
      isPanningRef.current = true;
      startPanRef.current = { x: e.clientX - panRef.current.x, y: e.clientY - panRef.current.y };
      setSelectedNode(null);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;

    if (draggedNodeRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      draggedNodeRef.current.x = (mx - panRef.current.x) / zoomRef.current;
      draggedNodeRef.current.y = (my - panRef.current.y) / zoomRef.current;
      draggedNodeRef.current.vx = 0;
      draggedNodeRef.current.vy = 0;
      return;
    }

    if (isPanningRef.current) {
      panRef.current = {
        x: e.clientX - startPanRef.current.x,
        y: e.clientY - startPanRef.current.y
      };
      return;
    }

    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const worldX = (mx - panRef.current.x) / zoomRef.current;
    const worldY = (my - panRef.current.y) / zoomRef.current;

    const hovered = nodesRef.current.find(n => {
      const dx = n.x - worldX;
      const dy = n.y - worldY;
      return Math.sqrt(dx * dx + dy * dy) <= (n.radius * nodeSizeMultiplier + 6);
    });

    setHoveredNode(hovered || null);
  };

  const handleCanvasMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const downInfo = mouseDownNodeRef.current;
    mouseDownNodeRef.current = null;
    draggedNodeRef.current = null;
    isPanningRef.current = false;

    if (downInfo && downInfo.node.type === 'cluster') {
      const movedDist = Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y);
      if (movedDist < 6) {
        const targetParentId = downInfo.node.parentId || 'root-nucleus';
        setExpandedClusterIds((prev) => {
          const next = new Set(prev);
          next.add(targetParentId);
          return next;
        });
        setSelectedNode(null);
        setHoveredNode(null);
      }
    }
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!containerRef.current) return;

    const zoomFactor = e.deltaY < 0 ? 1.12 : 0.88;
    const newZoom = Math.min(Math.max(zoomRef.current * zoomFactor, 0.25), 4.5);

    const rect = canvasRef.current!.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    panRef.current = {
      x: mouseX - (mouseX - panRef.current.x) * (newZoom / zoomRef.current),
      y: mouseY - (mouseY - panRef.current.y) * (newZoom / zoomRef.current)
    };

    zoomRef.current = newZoom;
    setZoomPercent(Math.round(newZoom * 100));
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const worldX = (mx - panRef.current.x) / zoomRef.current;
    const worldY = (my - panRef.current.y) / zoomRef.current;

    const target = nodesRef.current.find(n => {
      const dx = n.x - worldX;
      const dy = n.y - worldY;
      return Math.sqrt(dx * dx + dy * dy) <= (n.radius * nodeSizeMultiplier + 8);
    });

    if (target) {
      openGraphNode(target);
    }
  };

  const activeFocus = hoveredNode || selectedNode;

  return (
    <div className="dashboard-overview-container" style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg-main)', color: 'var(--text-main)', overflow: 'hidden', position: 'relative' }}>
      
      {/* ────────────────── MINIMAL FLOATING HUD TOP BAR ────────────────── */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 16,
          right: 16,
          background: 'var(--bg-surface-elevated)',
          border: '1px solid var(--border-color)',
          borderRadius: 999,
          padding: '5px 8px 5px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.35)',
          zIndex: 100
        }}
      >
        {/* Left: Minimal Vault Name & Counts */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flexShrink: 1 }}>
          <span
            style={{
              fontSize: '0.8rem',
              fontWeight: 700,
              color: 'var(--text-main)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: 140
            }}
            title={mainDir?.name || 'Vault'}
          >
            {mainDir?.name || 'Vault'}
          </span>
          <span
            style={{
              fontSize: '0.7rem',
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-dim)',
              whiteSpace: 'nowrap'
            }}
          >
            {analytics.totalFiles} notes · {analytics.totalFolders} folders
          </span>
        </div>

        {/* Center: Responsive Minimal Pill Search */}
        <div style={{ position: 'relative', flex: 1, minWidth: 120, maxWidth: 280 }}>
          <Search
            size={13}
            style={{
              position: 'absolute',
              left: 11,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-dim)',
              pointerEvents: 'none'
            }}
          />
          <input
            ref={searchInputRef}
            type="text"
            value={dashSearch}
            onChange={(e) => setDashSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setDashSearch('');
                e.currentTarget.blur();
              }
            }}
            placeholder={viewMode === '2d' ? 'Search graph...' : 'Search vault...'}
            style={{
              width: '100%',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: 999,
              padding: '5px 38px 5px 30px',
              fontSize: '0.76rem',
              color: 'var(--text-main)',
              outline: 'none'
            }}
          />
          {dashSearch ? (
            <button
              type="button"
              onClick={() => setDashSearch('')}
              style={{
                position: 'absolute',
                right: 9,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: 0,
                display: 'flex'
              }}
            >
              <X size={12} />
            </button>
          ) : (
            <span
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 2,
                fontSize: '0.62rem',
                fontFamily: 'var(--font-mono)',
                color: 'var(--text-dim)',
                opacity: 0.75,
                pointerEvents: 'none'
              }}
            >
              <Command size={9} />F
            </span>
          )}

          {viewMode === '2d' && trimmedDashSearch.length > 0 && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                left: 0,
                width: 340,
                maxWidth: '85vw',
                maxHeight: 300,
                overflowY: 'auto',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-color)',
                borderRadius: 10,
                boxShadow: 'var(--shadow-lg)',
                zIndex: 50,
                padding: 6,
                display: 'flex',
                flexDirection: 'column',
                gap: 2
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '4px 8px 6px',
                  fontSize: '0.68rem',
                  color: 'var(--text-dim)',
                  borderBottom: '1px solid var(--border-color)',
                  marginBottom: 4
                }}
              >
                <span>
                  {graphSearchMatches.total === 0
                    ? 'No matching files or folders'
                    : `${graphSearchMatches.total} ${graphSearchMatches.total === 1 ? 'match' : 'matches'} · paths opened`}
                </span>
                {graphSearchMatches.total > 60 && <span>Showing top 60</span>}
              </div>

              {graphSearchMatches.items.map((item) => {
                const isFolder = item.type === 'folder';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => {
                      const matchNode = nodesRef.current.find((n) => n.id === item.id);
                      if (matchNode) setHoveredNode(matchNode);
                    }}
                    onMouseLeave={() => setHoveredNode(null)}
                    onClick={() => {
                      if (isFolder) {
                        const matchNode = nodesRef.current.find((n) => n.id === item.id);
                        if (matchNode) {
                          handleFocusNode(matchNode);
                        } else {
                          setGraphFolderBreadcrumb([item]);
                        }
                      } else {
                        handleOpen(item);
                      }
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 7,
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--text-main)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontSize: '0.76rem'
                    }}
                    className="minimal-menu-item"
                  >
                    {isFolder ? (
                      <Folder size={13} style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
                    ) : (
                      <FileText size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                    )}
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontWeight: 500,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                      >
                        {item.name}
                      </div>
                      {item.path && (
                        <div
                          style={{
                            fontSize: '0.66rem',
                            color: 'var(--text-dim)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {item.path}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Segmented View Switcher & Compact Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
          <div
            style={{
              display: 'flex',
              background: 'var(--bg-surface)',
              padding: 2,
              borderRadius: 999,
              border: '1px solid var(--border-color)'
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('terminal')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '4px 10px',
                borderRadius: 999,
                background: viewMode === 'terminal' ? 'color-mix(in srgb, var(--text-main) 14%, var(--bg-surface-elevated))' : 'transparent',
                border: 'none',
                boxShadow: viewMode === 'terminal' ? 'inset 0 0 0 1px color-mix(in srgb, var(--text-main) 18%, transparent)' : 'none',
                color: viewMode === 'terminal' ? 'var(--text-main)' : 'var(--text-muted)',
                fontSize: '0.73rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              <Terminal size={12} />
              <span>Terminal</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('2d')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '4px 10px',
                borderRadius: 999,
                background: viewMode === '2d' ? 'color-mix(in srgb, var(--text-main) 14%, var(--bg-surface-elevated))' : 'transparent',
                border: 'none',
                boxShadow: viewMode === '2d' ? 'inset 0 0 0 1px color-mix(in srgb, var(--text-main) 18%, transparent)' : 'none',
                color: viewMode === '2d' ? 'var(--text-main)' : 'var(--text-muted)',
                fontSize: '0.73rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              <Globe size={12} />
              <span>Graph</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('grid')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '4px 10px',
                borderRadius: 999,
                background: (viewMode as string) === 'grid' ? 'color-mix(in srgb, var(--text-main) 14%, var(--bg-surface-elevated))' : 'transparent',
                border: 'none',
                boxShadow: (viewMode as string) === 'grid' ? 'inset 0 0 0 1px color-mix(in srgb, var(--text-main) 18%, transparent)' : 'none',
                color: (viewMode as string) === 'grid' ? 'var(--text-main)' : 'var(--text-muted)',
                fontSize: '0.73rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              <Layers size={12} />
              <span>Summary</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onCreateNewNote()}
            title="New File (Ctrl+N)"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              background: 'color-mix(in srgb, var(--text-main) 14%, var(--bg-surface-elevated))',
              border: '1px solid color-mix(in srgb, var(--text-main) 18%, transparent)',
              color: 'var(--text-main)',
              padding: '5px 11px',
              borderRadius: 999,
              fontSize: '0.73rem',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
          >
            <FilePlus size={13} />
            <span>New</span>
          </button>

          <button
            type="button"
            onClick={() => onCreateFolder()}
            title="New Folder"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 28,
              height: 28,
              borderRadius: '50%',
              background: 'transparent',
              border: '1px solid var(--border-color)',
              color: 'var(--text-muted)',
              cursor: 'pointer'
            }}
          >
            <FolderPlus size={13} />
          </button>

          <button
            type="button"
            onClick={() => {
              if (viewMode !== '2d') setViewMode('2d');
              setShowControlPanel(!showControlPanel);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 28,
              height: 28,
              borderRadius: '50%',
              background: showControlPanel ? 'var(--primary)' : 'transparent',
              border: '1px solid var(--border-color)',
              color: showControlPanel ? '#ffffff' : 'var(--text-muted)',
              cursor: 'pointer'
            }}
            title={viewMode === '2d' ? 'Graph Settings' : 'Switch to Graph to adjust settings'}
          >
            <Sliders size={13} />
          </button>
        </div>
      </div>

      {/* ────────────────── PRO FLOATING GRAPH SETTINGS PANEL ────────────────── */}
      {showControlPanel && (
        <div
          style={{
            position: 'absolute',
            top: 64,
            right: 16,
            width: 264,
            background: 'var(--bg-surface-elevated)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid var(--border-color)',
            borderRadius: 14,
            boxShadow: '0 18px 38px rgba(0, 0, 0, 0.38)',
            overflow: 'hidden',
            zIndex: 105,
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <div style={{ padding: '9px 13px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.78rem', color: 'var(--text-main)' }}>
              <Sliders size={13} style={{ color: 'var(--primary)' }} />
              <span>Graph Settings</span>
            </div>
            <button onClick={() => setShowControlPanel(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 2, display: 'flex' }}>
              <X size={14} />
            </button>
          </div>

          <div style={{ padding: 13, display: 'flex', flexDirection: 'column', gap: 13, fontSize: '0.76rem' }}>
            
            {/* Category Chips */}
            <div>
              <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-dim)', marginBottom: 6, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>File Types</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {(['all', 'notes', 'code', 'pdf', 'media'] as FilterCategory[]).map(cat => (
                  <button
                    key={cat}
                    onClick={() => setFilterCategory(cat)}
                    style={{
                      padding: '3px 9px',
                      borderRadius: 999,
                      border: `1px solid ${filterCategory === cat ? 'var(--primary)' : 'var(--border-color)'}`,
                      background: filterCategory === cat ? 'rgba(99, 102, 241, 0.16)' : 'var(--bg-surface)',
                      color: filterCategory === cat ? 'var(--primary)' : 'var(--text-muted)',
                      fontSize: '0.71rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      textTransform: 'capitalize'
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Physics Sliders */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-main)', fontWeight: 600, fontSize: '0.72rem' }}>
                  <span>Node Scale</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>{nodeSizeMultiplier.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.5"
                  step="0.1"
                  value={nodeSizeMultiplier}
                  onChange={(e) => setNodeSizeMultiplier(parseFloat(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--primary)' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-main)', fontWeight: 600, fontSize: '0.72rem' }}>
                  <span>Link Length</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>{linkDistance}px</span>
                </div>
                <input
                  type="range"
                  min="40"
                  max="180"
                  step="5"
                  value={linkDistance}
                  onChange={(e) => setLinkDistance(parseInt(e.target.value, 10))}
                  style={{ width: '100%', accentColor: 'var(--primary)' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-main)', fontWeight: 600, fontSize: '0.72rem' }}>
                  <span>Repulsion</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>{repulsionStrength}</span>
                </div>
                <input
                  type="range"
                  min="200"
                  max="2000"
                  step="100"
                  value={repulsionStrength}
                  onChange={(e) => setRepulsionStrength(parseInt(e.target.value, 10))}
                  style={{ width: '100%', accentColor: 'var(--primary)' }}
                />
              </div>
            </div>

            {/* Display Toggles */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid var(--border-color)', paddingTop: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', color: 'var(--text-main)' }}>
                <span>Show Node Labels</span>
                <input
                  type="checkbox"
                  checked={showLabels}
                  onChange={(e) => setShowLabels(e.target.checked)}
                  style={{ accentColor: 'var(--primary)' }}
                />
              </label>

              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', color: 'var(--text-main)' }}>
                <span>Dim Unconnected Links</span>
                <input
                  type="checkbox"
                  checked={fadeUnconnected}
                  onChange={(e) => setFadeUnconnected(e.target.checked)}
                  style={{ accentColor: 'var(--primary)' }}
                />
              </label>
            </div>

            {/* Reset Actions */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, borderTop: '1px solid var(--border-color)', paddingTop: 10 }}>
              <button
                onClick={handleCenterView}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, background: 'var(--bg-surface)', border: '1px solid var(--border-color)', color: 'var(--text-main)', padding: '6px', borderRadius: 8, cursor: 'pointer', fontSize: '0.72rem', fontWeight: 600 }}
              >
                <Maximize2 size={12} /> Center
              </button>

              <button
                onClick={handleResetPositions}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, background: 'var(--bg-surface)', border: '1px solid var(--border-color)', color: 'var(--text-main)', padding: '6px', borderRadius: 8, cursor: 'pointer', fontSize: '0.72rem', fontWeight: 600 }}
              >
                <RotateCcw size={12} /> Reset
              </button>
            </div>

            <button
              onClick={() => setIsPhysicsRunning(!isPhysicsRunning)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                background: isPhysicsRunning ? 'rgba(239, 68, 68, 0.15)' : 'rgba(52, 211, 153, 0.15)',
                border: `1px solid ${isPhysicsRunning ? '#ef4444' : '#34d399'}`,
                color: isPhysicsRunning ? '#fca5a5' : '#6ee7b7',
                padding: '6px',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: '0.74rem',
                fontWeight: 700
              }}
            >
              {isPhysicsRunning ? <Pause size={12} /> : <Play size={12} />}
              <span>{isPhysicsRunning ? 'Pause Physics' : 'Resume Physics'}</span>
            </button>

          </div>
        </div>
      )}

      {/* ────────────────── MAIN CONTENT WORKSPACE (GRAPH vs SUMMARY) ────────────────── */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden', width: '100%', height: '100%' }} ref={containerRef}>
        
        {/* Keep VaultTerminal mounted across view/tab switches so PTY sessions & output persist until cleared */}
        <div
          aria-hidden={viewMode !== 'terminal'}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            paddingTop: 52,
            display: 'flex',
            flexDirection: 'column',
            background: 'var(--bg-main)',
            pointerEvents: viewMode === 'terminal' ? 'auto' : 'none',
            zIndex: viewMode === 'terminal' ? 2 : 0,
          }}
        >
          <VaultTerminal
            key={mainDir?.path || 'no-vault'}
            vaultPath={mainDir?.path}
            vaultName={mainDir?.name}
            isActive={isActive && viewMode === 'terminal'}
          />
        </div>

        {viewMode === '2d' ? (
          <div style={{ position: 'relative', width: '100%', height: '100%', zIndex: 2, background: 'var(--bg-main)' }}>
            {/* Fullscreen 2D Vector Graph Canvas */}
            <canvas
              ref={canvasRef}
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              onWheel={handleCanvasWheel}
              onDoubleClick={handleCanvasDoubleClick}
              style={{ width: '100%', height: '100%', display: 'block', cursor: hoveredNode ? 'pointer' : 'grab' }}
            />

            {/* ────────────────── PRO FLOATING NODE INSPECTOR ────────────────── */}
            {activeFocus && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 16,
                  left: 16,
                  width: 296,
                  background: 'var(--bg-surface-elevated)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 14,
                  padding: 14,
                  boxShadow: '0 16px 36px rgba(0, 0, 0, 0.35)',
                  zIndex: 45,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden', minWidth: 0 }}>
                    <h3 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {activeFocus.name}
                    </h3>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                    <span style={{ fontSize: '0.64rem', fontWeight: 700, padding: '2px 6px', borderRadius: 999, background: 'var(--bg-surface)', border: '1px solid var(--border-color)', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      {activeFocus.type}
                    </span>
                    {selectedNode && (
                      <button
                        type="button"
                        onClick={() => setSelectedNode(null)}
                        style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: 2, display: 'flex' }}
                        title="Close"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }} title={activeFocus.path}>
                      {activeFocus.path}
                    </span>
                    <button
                      onClick={() => copyPath(activeFocus.path)}
                      style={{ background: 'transparent', border: 'none', color: copiedPath ? '#34d399' : 'var(--text-dim)', cursor: 'pointer', padding: 2, flexShrink: 0 }}
                      title="Copy path"
                    >
                      {copiedPath ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                  <div style={{ fontSize: '0.71rem', color: 'var(--text-dim)' }}>
                    Connections: <strong style={{ color: 'var(--primary)' }}>{activeFocus.connectionsCount}</strong>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: activeFocus.item ? '1fr 1fr' : '1fr', gap: 6, marginTop: 2 }}>
                  <button
                    onClick={() => handleFocusNode(activeFocus)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                      padding: '6px 8px',
                      borderRadius: 8,
                      fontWeight: 600,
                      fontSize: '0.73rem',
                      cursor: 'pointer'
                    }}
                  >
                    <Maximize2 size={12} />
                    <span>Focus</span>
                  </button>

                  {(activeFocus.item || activeFocus.id === 'root-nucleus') && (
                    <button
                      onClick={() => openGraphNode(activeFocus)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        background: 'color-mix(in srgb, var(--text-main) 14%, var(--bg-surface-elevated))',
                        border: '1px solid color-mix(in srgb, var(--text-main) 18%, transparent)',
                        color: 'var(--text-main)',
                        padding: '6px 8px',
                        borderRadius: 8,
                        fontWeight: 600,
                        fontSize: '0.73rem',
                        cursor: 'pointer'
                      }}
                    >
                      <ExternalLink size={12} />
                      <span>Open</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ────────────────── MINIMAL BOTTOM-RIGHT GRAPH HUD ────────────────── */}
            <div
              style={{
                position: 'absolute',
                bottom: 16,
                right: 16,
                background: 'var(--bg-surface-elevated)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                border: '1px solid var(--border-color)',
                borderRadius: 999,
                padding: '4px 6px',
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
                zIndex: 40
              }}
            >
              <button
                type="button"
                className="btn-icon"
                onClick={() => handleZoomStep(0.85)}
                title="Zoom Out"
                style={{ width: 26, height: 26 }}
              >
                <ZoomOut size={13} />
              </button>
              <button
                type="button"
                onClick={handleCenterView}
                title="Center & Reset Zoom (100%)"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  fontSize: '0.69rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                  padding: '0 6px',
                  cursor: 'pointer'
                }}
              >
                {zoomPercent}%
              </button>
              <button
                type="button"
                className="btn-icon"
                onClick={() => handleZoomStep(1.18)}
                title="Zoom In"
                style={{ width: 26, height: 26 }}
              >
                <ZoomIn size={13} />
              </button>
              <div style={{ width: 1, height: 14, background: 'var(--border-color)', margin: '0 3px' }} />
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowLabels((p) => !p)}
                title={showLabels ? 'Hide Labels' : 'Show Labels'}
                style={{ width: 26, height: 26, color: showLabels ? 'var(--primary)' : 'var(--text-dim)' }}
              >
                <Tag size={13} />
              </button>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setIsPhysicsRunning((p) => !p)}
                title={isPhysicsRunning ? 'Pause Physics' : 'Resume Physics'}
                style={{ width: 26, height: 26, color: isPhysicsRunning ? 'var(--text-muted)' : '#34d399' }}
              >
                {isPhysicsRunning ? <Pause size={13} /> : <Play size={13} />}
              </button>
              <button
                type="button"
                className="btn-icon"
                onClick={handleResetPositions}
                title="Reset Layout"
                style={{ width: 26, height: 26 }}
              >
                <RotateCcw size={13} />
              </button>
            </div>

            {/* ────────────────── GRAPH FOLDER LARGE-ICON EXPLORER OVERLAY ────────────────── */}
            {activeGraphBrowseFolder && (
              <div
                onClick={() => setGraphFolderBreadcrumb([])}
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(0, 0, 0, 0.55)',
                  backdropFilter: 'blur(6px)',
                  WebkitBackdropFilter: 'blur(6px)',
                  zIndex: 60,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 28
                }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    width: '100%',
                    maxWidth: 920,
                    maxHeight: '82vh',
                    overflowY: 'auto',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 16,
                    padding: 20,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)'
                  }}
                >
                  {renderLargeIconFolderView(
                    activeGraphBrowseFolder,
                    graphFolderBreadcrumb,
                    setGraphFolderBreadcrumb,
                    '2D Graph',
                    () => setGraphFolderBreadcrumb([])
                  )}
                </div>
              </div>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          /* ───────────── EXECUTIVE SUMMARY & ANALYTICS WORKSPACE ───────────── */
          <div style={{ position: 'relative', zIndex: 2, width: '100%', height: '100%', overflowY: 'auto', padding: '74px 16px 32px', display: 'flex', flexDirection: 'column', gap: 20, background: 'var(--bg-main)', color: 'var(--text-main)' }}>
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 18 }}>

              {/* Executive Vault Header Banner */}
              <div style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 14,
                padding: '20px 24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 16
              }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                      color: 'var(--primary)',
                      background: 'var(--primary-light)',
                      padding: '3px 9px',
                      borderRadius: 999
                    }}>
                      Vault Summary
                    </span>
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {analytics.totalFiles} files · {analytics.totalFolders} folders · {formatBytes(analytics.totalBytes)}
                    </span>
                  </div>
                  <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
                    {mainDir.name || 'DocLinker Workspace'}
                  </h2>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => onCreateNewNote()}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '8px 14px',
                      borderRadius: 9,
                      border: '1px solid var(--border-highlight)',
                      background: 'var(--primary-light)',
                      color: 'var(--primary)',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <FilePlus size={15} /> New Note
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreateFolder()}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '8px 14px',
                      borderRadius: 9,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-surface-elevated)',
                      color: 'var(--text-main)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <FolderPlus size={15} /> New Folder
                  </button>
                </div>
              </div>

              {/* Top KPI Metric Strip */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 12 }}>
                {[
                  { label: 'Markdown Notes', value: analytics.mdCount, sub: `${analytics.totalFiles ? Math.round((analytics.mdCount / analytics.totalFiles) * 100) : 0}% of vault`, color: 'var(--primary)', bg: 'var(--primary-light)', icon: <FileText size={19} />, targetTab: 'fileTypes' as const },
                  { label: 'PDFs & Office', value: analytics.pdfCount + analytics.officeCount, sub: `${analytics.pdfCount} PDF · ${analytics.officeCount} Office`, color: 'var(--accent-amber)', bg: 'color-mix(in srgb, var(--accent-amber) 14%, transparent)', icon: <FileSpreadsheet size={19} />, targetTab: 'fileTypes' as const },
                  { label: 'Code & Notebooks', value: analytics.codeCount, sub: `${formatBytes(analytics.codeBytes)} total`, color: 'var(--accent-emerald)', bg: 'color-mix(in srgb, var(--accent-emerald) 14%, transparent)', icon: <Code size={19} />, targetTab: 'fileTypes' as const },
                  { label: 'Media & Video', value: analytics.mediaCount, sub: `${analytics.imageCount} images`, color: 'var(--accent-rose)', bg: 'color-mix(in srgb, var(--accent-rose) 14%, transparent)', icon: <Layers size={19} />, targetTab: 'fileTypes' as const },
                  { label: 'Total Storage', value: formatBytes(analytics.totalBytes), sub: `${analytics.totalFolders} folders`, color: 'var(--accent-cyan)', bg: 'color-mix(in srgb, var(--accent-cyan) 14%, transparent)', icon: <HardDrive size={19} />, targetTab: 'storage' as const }
                ].map((kpi) => (
                  <button
                    key={kpi.label}
                    type="button"
                    onClick={() => setSummaryChartType(kpi.targetTab)}
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 12,
                      padding: '15px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 13,
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'border-color 0.15s ease, transform 0.15s ease'
                    }}
                  >
                    <div style={{ background: kpi.bg, padding: 10, borderRadius: 10, color: kpi.color, flexShrink: 0, display: 'flex' }}>
                      {kpi.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{kpi.label}</div>
                      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1.2, marginTop: 2 }}>{kpi.value}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: 2 }}>{kpi.sub}</div>
                    </div>
                  </button>
                ))}
              </div>

              {/* ────────────────── INTERACTIVE SUMMARY GRAPH CHANGER MODULE ────────────────── */}
              <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 14, padding: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>
                
                {/* Graph Switcher Header Selector */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, borderBottom: '1px solid var(--border-color)', paddingBottom: 14 }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <BarChart3 size={17} style={{ color: 'var(--primary)' }} />
                      <span>Summary Analytics</span>
                    </h3>
                    <p style={{ margin: '2px 0 0', fontSize: '0.74rem', color: 'var(--text-muted)' }}>Visualize file distribution, wiki-link hubs, folder density, and storage</p>
                  </div>

                  {/* Graph Type Changer Buttons */}
                  <div style={{ display: 'flex', background: 'var(--bg-surface-elevated)', padding: 3, borderRadius: 10, border: '1px solid var(--border-color)', gap: 2, flexWrap: 'wrap' }}>
                    {[
                      { id: 'fileTypes' as const, label: 'File Types', icon: <PieChart size={13} /> },
                      { id: 'hubNotes' as const, label: 'Hub Notes', icon: <GitFork size={13} /> },
                      { id: 'folders' as const, label: 'Folders', icon: <Folder size={13} /> },
                      { id: 'storage' as const, label: 'Storage', icon: <HardDrive size={13} /> },
                    ].map((tab) => {
                      const active = summaryChartType === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setSummaryChartType(tab.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '6px 12px',
                            borderRadius: 7,
                            background: active ? 'var(--bg-surface)' : 'transparent',
                            border: 'none',
                            boxShadow: active ? 'inset 0 0 0 1px var(--border-color)' : 'none',
                            color: active ? 'var(--text-main)' : 'var(--text-muted)',
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          {tab.icon}
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 📊 GRAPH VIEW 1: FILE TYPES PROPORTIONAL STACKED BAR CHART */}
                {summaryChartType === 'fileTypes' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ width: '100%', height: 22, borderRadius: 8, background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', display: 'flex', overflow: 'hidden', padding: 2, gap: 2 }}>
                      {analytics.totalFiles > 0 ? (
                        <>
                          {analytics.mdCount > 0 && <div style={{ width: `${(analytics.mdCount / analytics.totalFiles) * 100}%`, background: OBSIDIAN_COLORS.md, height: '100%', borderRadius: 4 }} title={`Notes: ${analytics.mdCount}`} />}
                          {analytics.codeCount > 0 && <div style={{ width: `${(analytics.codeCount / analytics.totalFiles) * 100}%`, background: OBSIDIAN_COLORS.code, height: '100%', borderRadius: 4 }} title={`Code & Notebooks: ${analytics.codeCount}`} />}
                          {analytics.pdfCount > 0 && <div style={{ width: `${(analytics.pdfCount / analytics.totalFiles) * 100}%`, background: OBSIDIAN_COLORS.pdf, height: '100%', borderRadius: 4 }} title={`PDFs: ${analytics.pdfCount}`} />}
                          {analytics.officeCount > 0 && <div style={{ width: `${(analytics.officeCount / analytics.totalFiles) * 100}%`, background: OBSIDIAN_COLORS.pptx, height: '100%', borderRadius: 4 }} title={`Office & Sheets: ${analytics.officeCount}`} />}
                          {(analytics.totalFiles - analytics.mdCount - analytics.codeCount - analytics.pdfCount - analytics.officeCount) > 0 && (
                            <div style={{ width: `${((analytics.totalFiles - analytics.mdCount - analytics.codeCount - analytics.pdfCount - analytics.officeCount) / analytics.totalFiles) * 100}%`, background: OBSIDIAN_COLORS.image, height: '100%', borderRadius: 4 }} title="Media & Other" />
                          )}
                        </>
                      ) : (
                        <div style={{ width: '100%', background: 'var(--bg-surface-hover)', borderRadius: 6 }} />
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                      {[
                        { label: 'Markdown Notes', count: analytics.mdCount, dot: OBSIDIAN_COLORS.md, showPct: true },
                        { label: 'Code & Notebooks', count: analytics.codeCount, dot: OBSIDIAN_COLORS.code, showPct: true },
                        { label: 'PDF Documents', count: analytics.pdfCount, dot: OBSIDIAN_COLORS.pdf, showPct: true },
                        { label: 'Office & Sheets', count: analytics.officeCount, dot: OBSIDIAN_COLORS.pptx, showPct: true },
                        { label: 'Folders', count: analytics.totalFolders, dot: OBSIDIAN_COLORS.folder, showPct: false },
                      ].map((card) => (
                        <div key={card.label} style={{ background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', padding: 12, borderRadius: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                            <div style={{ width: 8, height: 8, borderRadius: '50%', background: card.dot, flexShrink: 0 }} />
                            <span>{card.label}</span>
                          </div>
                          <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)', marginTop: 4 }}>
                            {card.count}{' '}
                            {card.showPct && (
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontWeight: 600 }}>
                                ({analytics.totalFiles ? Math.round((card.count / analytics.totalFiles) * 100) : 0}%)
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 🔗 GRAPH VIEW 2: KNOWLEDGE HUB NOTES RANKED BAR CHART */}
                {summaryChartType === 'hubNotes' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {topConnectedHubNotes.length === 0 ? (
                      <div style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '24px', fontSize: '0.84rem' }}>
                        No wiki-links or backlink connections detected in vault notes yet. Use <code>[[Note Title]]</code> in Markdown notes to build knowledge connections.
                      </div>
                    ) : (
                      topConnectedHubNotes.map((node, idx) => {
                        const maxConn = topConnectedHubNotes[0]?.connectionsCount || 1;
                        const percent = (node.connectionsCount / maxConn) * 100;

                        return (
                          <div key={node.id} style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'var(--bg-surface-elevated)', padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border-color)' }}>
                            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: idx === 0 ? 'var(--accent-amber)' : 'var(--text-muted)', width: 24 }}>
                              #{idx + 1}
                            </span>
                            <div style={{ flex: 1, overflow: 'hidden' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 5 }}>
                                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{node.name}</span>
                                <span style={{ color: 'var(--primary)', fontSize: '0.74rem', flexShrink: 0, marginLeft: 8 }}>{node.connectionsCount} connections</span>
                              </div>
                              <div style={{ width: '100%', height: 6, background: 'var(--bg-surface)', borderRadius: 999, overflow: 'hidden' }}>
                                <div style={{ width: `${percent}%`, height: '100%', background: 'linear-gradient(90deg, var(--primary), var(--accent-cyan))', borderRadius: 999 }} />
                              </div>
                            </div>
                            {node.item && (
                              <button
                                type="button"
                                onClick={() => handleOpen(node.item!)}
                                style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', color: 'var(--text-main)', padding: '5px 10px', borderRadius: 7, fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}
                              >
                                Open
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* 📁 GRAPH VIEW 3: SUBFOLDER ITEM DENSITY BAR CHART */}
                {summaryChartType === 'folders' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {folderDensities.length === 0 ? (
                      <div style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '24px', fontSize: '0.84rem' }}>No subfolders created in vault.</div>
                    ) : (
                      folderDensities.slice(0, 6).map(folder => {
                        const maxItems = folderDensities[0]?.count || 1;
                        const percent = (folder.count / maxItems) * 100;

                        return (
                          <button
                            key={folder.id}
                            type="button"
                            onClick={() => setFolderBreadcrumb([folder])}
                            style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'var(--bg-surface-elevated)', padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border-color)', cursor: 'pointer', width: '100%', textAlign: 'left' }}
                          >
                            <Folder size={16} style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
                            <div style={{ flex: 1, overflow: 'hidden' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 5 }}>
                                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{folder.name}</span>
                                <span style={{ color: 'var(--accent-amber)', fontSize: '0.74rem', flexShrink: 0, marginLeft: 8 }}>{folder.count} items</span>
                              </div>
                              <div style={{ width: '100%', height: 6, background: 'var(--bg-surface)', borderRadius: 999, overflow: 'hidden' }}>
                                <div style={{ width: `${percent}%`, height: '100%', background: 'var(--accent-amber)', borderRadius: 999 }} />
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}

                {/* 💾 GRAPH VIEW 4: VAULT STORAGE FOOTPRINT */}
                {summaryChartType === 'storage' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
                      <div style={{ background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', padding: 15, borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Total Storage Footprint</div>
                        <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--accent-cyan)' }}>{formatBytes(analytics.totalBytes)}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Across {analytics.totalFiles} files in vault</div>
                      </div>

                      <div style={{ background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', padding: 15, borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Average File Size</div>
                        <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--accent-emerald)' }}>
                          {formatBytes(analytics.totalFiles ? Math.round(analytics.totalBytes / analytics.totalFiles) : 0)}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Mean size per file</div>
                      </div>

                      <div style={{ background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', padding: 15, borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>PDFs & Office Docs</div>
                        <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--accent-amber)' }}>{formatBytes(analytics.pdfBytes + analytics.officeBytes)}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Notes: {formatBytes(analytics.mdBytes)} · Media: {formatBytes(analytics.mediaBytes)}</div>
                      </div>
                    </div>

                    {analytics.largestFiles.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Largest Files</div>
                        {analytics.largestFiles.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => handleOpen(f)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '9px 12px',
                              borderRadius: 9,
                              background: 'var(--bg-surface-elevated)',
                              border: '1px solid var(--border-color)',
                              cursor: 'pointer',
                              width: '100%',
                              textAlign: 'left'
                            }}
                          >
                            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', flexShrink: 0, marginLeft: 12 }}>{formatBytes(f.size || 0)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Quick Access Row: Recently Modified & Starred Files */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
                {/* Recently Modified */}
                <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 14, padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Clock size={15} style={{ color: 'var(--primary)' }} />
                      <span>Recently Modified</span>
                    </h4>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>{analytics.recentNotes.length} items</span>
                  </div>
                  {analytics.recentNotes.length === 0 ? (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', padding: '12px 0' }}>No files in this vault yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {analytics.recentNotes.slice(0, 5).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => handleOpen(f)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '8px 11px',
                            borderRadius: 8,
                            background: 'var(--bg-surface-elevated)',
                            border: '1px solid var(--border-color)',
                            cursor: 'pointer',
                            textAlign: 'left',
                            width: '100%'
                          }}
                        >
                          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {f.name}
                          </span>
                          <span style={{ fontSize: '0.71rem', color: 'var(--text-dim)', flexShrink: 0 }}>
                            {f.lastModified ? new Date(f.lastModified).toLocaleDateString() : formatBytes(f.size || 0)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Starred Files */}
                <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 14, padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Star size={15} style={{ color: 'var(--accent-amber)' }} />
                      <span>Starred Files</span>
                    </h4>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>{analytics.favoriteFiles.length} starred</span>
                  </div>
                  {analytics.favoriteFiles.length === 0 ? (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', padding: '12px 0' }}>
                      Right-click any file in the sidebar and choose Star to pin it here for quick access.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {analytics.favoriteFiles.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => handleOpen(f)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '8px 11px',
                            borderRadius: 8,
                            background: 'var(--bg-surface-elevated)',
                            border: '1px solid var(--border-color)',
                            cursor: 'pointer',
                            textAlign: 'left',
                            width: '100%'
                          }}
                        >
                          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {f.name}
                          </span>
                          <span style={{ fontSize: '0.71rem', color: 'var(--accent-amber)', fontWeight: 600, flexShrink: 0 }}>
                            {formatBytes(f.size || 0)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {(analytics.allFolders.length > 0 || activeBrowseFolder) && (
                <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 14, padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {activeBrowseFolder ? (
                    renderLargeIconFolderView(
                      activeBrowseFolder,
                      folderBreadcrumb,
                      setFolderBreadcrumb,
                      'Vault Folders'
                    )
                  ) : (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Folder size={15} style={{ color: 'var(--accent-amber)' }} />
                          <span>Vault Folders</span>
                        </h4>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>Click any folder to browse · {analytics.allFolders.length} folders</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8 }}>
                        {analytics.allFolders.map(folder => (
                          <button
                            key={folder.id}
                            type="button"
                            onClick={() => setFolderBreadcrumb([folder])}
                            style={{
                              background: 'var(--bg-surface-elevated)',
                              border: '1px solid var(--border-color)',
                              borderRadius: 9,
                              padding: '9px 12px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              cursor: 'pointer',
                              textAlign: 'left',
                              width: '100%'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
                              <Folder size={14} style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
                              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {folder.name}
                              </span>
                            </div>
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 700, flexShrink: 0 }}>
                              {folder.children?.length || 0}
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

            </div>
          </div>
        ) : null}

      </div>
    </div>
  );
});

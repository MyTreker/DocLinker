export type FileType = 'folder' | 'md' | 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'image' | 'video' | 'audio' | 'code' | 'csv' | 'yt' | 'ipynb' | 'html' | 'other';

export interface JupyterCellOutput {
  output_type: 'stream' | 'display_data' | 'execute_result' | 'error';
  name?: string; // 'stdout' | 'stderr' for stream
  text?: string | string[]; // for stream
  data?: {
    'text/plain'?: string | string[];
    'text/html'?: string | string[];
    'image/png'?: string;
    'image/jpeg'?: string;
    'image/svg+xml'?: string | string[];
    'application/json'?: any;
    'text/latex'?: string | string[];
    [mimeType: string]: any;
  };
  metadata?: Record<string, any>;
  execution_count?: number | null;
  ename?: string; // for error
  evalue?: string; // for error
  traceback?: string[]; // for error
}

export interface JupyterCell {
  id?: string;
  cell_type: 'code' | 'markdown' | 'raw';
  metadata?: {
    collapsed?: boolean;
    scrolled?: boolean;
    deletable?: boolean;
    editable?: boolean;
    name?: string;
    tags?: string[];
    [key: string]: any;
  };
  source: string | string[];
  execution_count?: number | null;
  outputs?: JupyterCellOutput[];
}

export interface JupyterNotebookData {
  cells: JupyterCell[];
  metadata?: {
    kernelspec?: {
      name?: string;
      display_name?: string;
      language?: string;
    };
    language_info?: {
      name?: string;
      version?: string;
      codemirror_mode?: any;
      pygments_lexer?: string;
      [key: string]: any;
    };
    authors?: Array<{ name: string }>;
    title?: string;
    description?: string;
    [key: string]: any;
  };
  nbformat?: number;
  nbformat_minor?: number;
}

export interface FileItem {
  id: string;
  tabId?: string;
  name: string;
  path: string;
  fullPath?: string;
  type: FileType;
  extension: string;
  size?: number;
  lastModified?: number;
  content?: string;
  arrayBuffer?: ArrayBuffer;
  url?: string;
  moduleName?: string;
  children?: FileItem[];
  handle?: any;
  isFavorite?: boolean;
  isDuplicate?: boolean;
  isPinned?: boolean;
  isDirty?: boolean;
  tags?: string[];
}

export interface MainDirectorySummary {
  name: string;
  path: string;
  fileCount: number;
}

export interface MainDirectory {
  name: string;
  path: string;
  handle?: any;
  subDirectories: string[];
  files: FileItem[];
  allVaults?: MainDirectorySummary[];
}

export interface ReadingSettings {
  theme: 'dark' | 'light' | 'sepia' | 'nord' | 'full-black';
  fontSize: number;
  lineHeight: number;
  fontFamily: string;
  bionicReading: boolean;
  showToc: boolean;
  speedReadingActive: boolean;
  speedReadingWpm: number;
  hideDotFolders?: boolean;
  uiScale?: number;
}

export interface Flashcard {
  id: string;
  question: string;
  answer: string;
  moduleName?: string;
  sourceNote?: string;
}

export interface TableOfContentsItem {
  id: string;
  text: string;
  level: number;
  line?: number;
}

export type ViewMode = 'dashboard' | 'split' | 'preview' | 'focus';
export type SplitLayoutMode = 'single' | 'split';

export interface PdfAnnotation {
  id: string;
  pdfFileName: string;
  pageNumber: number;
  x: number;
  y: number;
  text: string;
  color: string;
  type: 'sticky' | 'highlight';
  createdAt: number;
}

export interface PdfBookmark {
  id: string;
  pdfFileName: string;
  pageNumber: number;
  title: string;
}

declare global {
  interface Window {
    fileAPI?: {
      isDesktop?: boolean;
      openDirectoryDialog: () => Promise<any>;
      scanDirectory: (path: string) => Promise<any>;
      getSavedDirectory: () => Promise<any>;
      saveVaultList: (vaults: any[]) => Promise<any>;
      removeSavedVault: (vaultPath: string) => Promise<any>;
      readFileText: (path: string) => Promise<string | null>;
      readFileBuffer: (path: string) => Promise<ArrayBuffer | null>;
      writeFileText: (path: string, content: string) => Promise<boolean>;
      writeFileBuffer?: (path: string, buffer: ArrayBuffer | Uint8Array | string) => Promise<boolean>;
      createNewFile: (parentPath: string, fileName: string, content: string) => Promise<any>;
      createNewFolder: (parentPath: string, folderName: string) => Promise<any>;
      openExternalFile: (filePath: string) => Promise<string>;
      getPreviewPort?: () => Promise<number>;
      openExternalUrl: (url: string) => Promise<boolean>;
      deleteItem: (itemPath: string) => Promise<boolean>;
      renameItem: (oldPath: string, newName: string) => Promise<{ success: boolean; newPath?: string; newName?: string; error?: string }>;
      copyItem?: (sourcePath: string, targetDir: string) => Promise<boolean>;
      copyItemWithPath?: (sourcePath: string, targetDir: string) => Promise<string | null>;
      moveItem?: (sourcePath: string, targetDir: string) => Promise<boolean>;
      moveItemWithPath?: (sourcePath: string, targetDir: string) => Promise<string | null>;
      moveExactPath?: (sourcePath: string, destPath: string) => Promise<boolean>;
      trashItemUndoable?: (itemPath: string) => Promise<string | null>;
      setClipboardFiles?: (paths: string[], mode: 'copy' | 'cut') => Promise<boolean>;
      getClipboardFiles?: () => Promise<{ paths: string[]; mode: 'copy' | 'cut' }>;
      clearClipboardFiles?: () => Promise<boolean>;
      getServerStatus?: () => Promise<{ active: boolean; port: number; localUrl: string; networkUrl: string | null }>;
      onVaultUpdated?: (callback: (data: any) => void) => () => void;
      onFileChanged?: (callback: (data: { fullPath: string; content: string }) => void) => () => void;
      onFileDeleted?: (callback: (data: { fullPath: string }) => void) => () => void;
    };
  }
}

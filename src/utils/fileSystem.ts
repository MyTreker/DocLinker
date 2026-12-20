import type { FileItem, FileType, MainDirectory, MainDirectorySummary } from '../types';
import { EMPTY_MAIN_DIRECTORY } from './sampleData';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { CODE_EXTENSIONS, isSpecialCodeFileName } from './codeFileMeta';

const IDB_VAULTS_KEY = 'notestack_saved_vault_handles';
const IDB_ACTIVE_PATH_KEY = 'notestack_active_vault_path';

export function getFileType(fileName: string): { type: FileType; extension: string } {
  // Defensive: strip a trailing ":line" suffix (VS Code style file:line links)
  // so "Program.cs:478" is still recognized as a C# file rather than an
  // unsupported "cs:478" extension.
  fileName = fileName.replace(/:\d+$/, '');
  if (isSpecialCodeFileName(fileName)) {
    const lower = fileName.toLowerCase();
    const ext = lower.includes('.') ? lower.split('.').pop()! : lower;
    return { type: 'code', extension: ext };
  }
  const parts = fileName.split('.');
  if (parts.length === 1) return { type: 'other', extension: '' };
  const ext = parts.pop()!.toLowerCase();
  
  if (ext === 'md' || ext === 'markdown') {
    return { type: 'md', extension: ext };
  } else if (ext === 'pdf') {
    return { type: 'pdf', extension: ext };
  } else if (ext === 'docx' || ext === 'doc') {
    return { type: 'docx', extension: ext };
  } else if (['xlsx', 'xlsm', 'xlsb', 'xls', 'ods'].includes(ext)) {
    return { type: 'xlsx', extension: ext };
  } else if (['pptx', 'ppt', 'ppsx', 'pps', 'pptm', 'potx', 'pot', 'potm', 'odp'].includes(ext)) {
    return { type: 'pptx', extension: ext };
  } else if (ext === 'csv' || ext === 'tsv') {
    return { type: 'csv', extension: ext };
  } else if (ext === 'ipynb') {
    return { type: 'ipynb', extension: ext };
  } else if (['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp', 'ico'].includes(ext)) {
    return { type: 'image', extension: ext };
  } else if (['mp4', 'webm', 'ogv', 'mov', 'mkv', 'avi'].includes(ext)) {
    return { type: 'video', extension: ext };
  } else if (['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'wma', 'weba'].includes(ext)) {
    return { type: 'audio', extension: ext };
  } else if (['yt', 'ytvd', 'ytpy'].includes(ext)) {
    return { type: 'yt', extension: ext };
  } else if (ext === 'html' || ext === 'htm') {
    return { type: 'html', extension: ext };
  } else if (CODE_EXTENSIONS.has(ext)) {
    return { type: 'code', extension: ext };
  }
  return { type: 'other', extension: ext };
}

/**
 * Resolves relative markdown/file links against the current note file's fullPath.
 * Handles encoded URIs (%20), Windows/Unix slashes, relative dot components (./, ../),
 * and hash fragments (#heading).
 */
export function resolveRelativeFilePath(basePath: string, relativeLink: string): { cleanPath: string; hashFragment: string } {
  const [rawLink, hashFragment = ''] = relativeLink.split('#');
  let decodedLink = decodeURIComponent(rawLink).replace(/\\/g, '/');

  // Strip VS Code style "file.cs:478" line suffix so the link resolves to the
  // actual file instead of a bogus extension "cs:478" (which rendered as
  // "Unsupported file type (cs:478)"). Windows drive letters (C:/) are safe:
  // we only match a trailing colon followed by digits at the very end.
  decodedLink = decodedLink.replace(/:\d+$/, '');

  // Markdown links often write an absolute Windows path as "/D:/path" (a leading
  // slash before the drive letter). Windows rejects that form as a file path,
  // so read_file_text returns None and the code editor renders blank.
  // Normalize "/X:/..." -> "X:/..." while leaving real Unix paths alone.
  decodedLink = decodedLink.replace(/^\/[a-zA-Z]:\//, (match) => match.slice(1));

  // If path is absolute (e.g. C:/... or /...) return cleaned target
  if (/^([a-zA-Z]:[\\/]|^\/)/.test(decodedLink) || !basePath) {
    return { cleanPath: decodedLink, hashFragment };
  }

  const baseParts = basePath.replace(/\\/g, '/').split('/');
  baseParts.pop(); // Remove current file name to get base directory

  const targetParts = decodedLink.split('/');
  for (const part of targetParts) {
    if (part === '.' || part === '') continue;
    if (part === '..') {
      if (baseParts.length > 0) baseParts.pop();
    } else {
      baseParts.push(part);
    }
  }

  return {
    cleanPath: baseParts.join('/'),
    hashFragment
  };
}

export async function getSavedMainDirectoryOnLaunch(): Promise<MainDirectory | null> {
  if (window.fileAPI?.getSavedDirectory) {
    try {
      const res = await window.fileAPI.getSavedDirectory();
      if (res && res.current) {
        return {
          ...res.current,
          allVaults: res.allVaults || []
        };
      }
    } catch (err) {
      console.error("Error retrieving Electron saved dir:", err);
    }
  }

  try {
    const savedHandles = await idbGet<Array<{ name: string; path: string; handle: FileSystemDirectoryHandle }>>(IDB_VAULTS_KEY) || [];
    const activePath = await idbGet<string>(IDB_ACTIVE_PATH_KEY);

    if (savedHandles.length > 0) {
      const target = savedHandles.find(h => h.path === activePath) || savedHandles[0];
      const status = await (target.handle as any).queryPermission({ mode: 'readwrite' });
      if (status === 'granted' || status === 'prompt') {
        const subDirs: string[] = [];
        const files: FileItem[] = [];
        await scanDirectoryHandle(target.handle, target.name, '', subDirs, files);
        
        const vaultSummaries: MainDirectorySummary[] = savedHandles.map(h => ({
          name: h.name,
          path: h.path,
          fileCount: 0
        }));

        return {
          name: target.name,
          path: target.path,
          handle: target.handle,
          subDirectories: subDirs,
          files,
          allVaults: vaultSummaries
        };
      }
    }
  } catch (err) {
    console.error("Error retrieving IndexedDB directory handles:", err);
  }

  return null;
}

export async function openMainDirectoryFromDisk(switchPath?: string): Promise<MainDirectory | null> {
  if (window.fileAPI?.openDirectoryDialog && !switchPath) {
    return await window.fileAPI.openDirectoryDialog();
  } else if (window.fileAPI?.scanDirectory && switchPath) {
    return await window.fileAPI.scanDirectory(switchPath);
  }

  if (!('showDirectoryPicker' in window) && !switchPath) {
    alert("Your browser doesn't support direct local directory picker.");
    return EMPTY_MAIN_DIRECTORY;
  }

  try {
    let dirHandle: FileSystemDirectoryHandle;
    const existingHandles = await idbGet<Array<{ name: string; path: string; handle: FileSystemDirectoryHandle }>>(IDB_VAULTS_KEY) || [];

    if (switchPath) {
      const found = existingHandles.find(h => h.path === switchPath);
      if (found) {
        dirHandle = found.handle;
      } else {
        dirHandle = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
      }
    } else {
      dirHandle = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
    }

    const dirPath = `/${dirHandle.name}`;
    const updatedHandles = existingHandles.filter(h => h.path !== dirPath);
    updatedHandles.push({ name: dirHandle.name, path: dirPath, handle: dirHandle });

    await idbSet(IDB_VAULTS_KEY, updatedHandles);
    await idbSet(IDB_ACTIVE_PATH_KEY, dirPath);

    const subDirs: string[] = [];
    const files: FileItem[] = [];

    await scanDirectoryHandle(dirHandle, dirHandle.name, '', subDirs, files);

    const vaultSummaries: MainDirectorySummary[] = updatedHandles.map(h => ({
      name: h.name,
      path: h.path,
      fileCount: 0
    }));

    return {
      name: dirHandle.name,
      path: dirPath,
      handle: dirHandle,
      subDirectories: subDirs,
      files,
      allVaults: vaultSummaries
    };
  } catch (err: any) {
    if (err.name === 'AbortError') return null;
    console.error("Error selecting directory:", err);
    throw err;
  }
}

async function scanDirectoryHandle(
  dirHandle: any,
  moduleName: string,
  currentPath: string,
  subDirs: string[],
  fileList: FileItem[]
) {
  for await (const entry of dirHandle.values()) {
    const entryPath = `${currentPath}/${entry.name}`;

    if (entry.kind === 'directory') {
      subDirs.push(entry.name);
      const childFiles: FileItem[] = [];
      await scanDirectoryHandle(entry, entry.name, entryPath, subDirs, childFiles);
      
      fileList.push({
        id: `dir-${entryPath}`,
        name: entry.name,
        path: entryPath,
        type: 'folder',
        extension: '',
        moduleName: entry.name,
        handle: entry,
        children: childFiles
      });
    } else if (entry.kind === 'file') {
      const file = await entry.getFile();
      const { type, extension } = getFileType(entry.name);
      
      let content: string | undefined;
      let arrayBuffer: ArrayBuffer | undefined;
      let blobUrl: string | undefined;

      if (['md', 'code', 'csv', 'ipynb', 'yt', 'ytvd', 'ytpy', 'html', 'other'].includes(type)) {
        content = await file.text();
      } else if (type === 'pdf' || type === 'docx' || type === 'xlsx' || type === 'pptx' || type === 'image' || type === 'video' || type === 'audio') {
        arrayBuffer = await file.arrayBuffer();
        blobUrl = URL.createObjectURL(file);
      }

      fileList.push({
        id: `file-${entryPath}`,
        name: entry.name,
        path: entryPath,
        type,
        extension,
        size: file.size,
        lastModified: file.lastModified,
        content,
        arrayBuffer,
        url: blobUrl,
        handle: entry,
        moduleName,
        tags: [extension, moduleName.toLowerCase()]
      });
    }
  }
}

export async function ensureFileContentLoaded(fileItem: FileItem): Promise<FileItem> {
  const detected = getFileType(fileItem.name);
  if (detected.type !== 'other' && (fileItem.type === 'other' || !fileItem.type)) {
    fileItem.type = detected.type;
    fileItem.extension = detected.extension;
  }

  if (fileItem.content || fileItem.arrayBuffer || fileItem.url) return fileItem;

  if (window.fileAPI && fileItem.fullPath) {
    if (['md', 'code', 'csv', 'ipynb', 'yt', 'ytvd', 'ytpy', 'html', 'other'].includes(fileItem.type)) {
      const text = await window.fileAPI.readFileText(fileItem.fullPath);
      if (text !== null) fileItem.content = text;
    } else if (fileItem.type === 'video' || fileItem.type === 'audio' || (!('__TAURI_INTERNALS__' in window) && (fileItem.type === 'pdf' || fileItem.type === 'docx' || fileItem.type === 'xlsx' || fileItem.type === 'pptx' || fileItem.type === 'image'))) {
      const buffer = await window.fileAPI.readFileBuffer(fileItem.fullPath);
      if (buffer) {
        fileItem.arrayBuffer = buffer;
        const audioMimeMap: Record<string, string> = {
          mp3: 'audio/mpeg',
          wav: 'audio/wav',
          ogg: 'audio/ogg',
          flac: 'audio/flac',
          m4a: 'audio/mp4',
          aac: 'audio/aac',
          opus: 'audio/opus',
          weba: 'audio/webm',
          wma: 'audio/x-ms-wma'
        };
        const extLower = (fileItem.extension || '').toLowerCase();
        const mime =
          fileItem.type === 'image'
            ? `image/${extLower}`
            : fileItem.type === 'video'
              ? `video/${extLower}`
              : fileItem.type === 'audio'
                ? audioMimeMap[extLower] || `audio/${extLower || 'mpeg'}`
                : 'application/octet-stream';
        const blob = new Blob([buffer], { type: mime });
        fileItem.url = URL.createObjectURL(blob);
      }
    }
  } else if (fileItem.handle && 'getFile' in fileItem.handle) {
    try {
      const fileData = await (fileItem.handle as any).getFile();
      if (['md', 'code', 'csv', 'ipynb', 'yt', 'ytvd', 'ytpy', 'html', 'other'].includes(fileItem.type)) {
        fileItem.content = await fileData.text();
      } else {
        const buffer = await fileData.arrayBuffer();
        fileItem.arrayBuffer = buffer;
        fileItem.url = URL.createObjectURL(fileData);
      }
    } catch (err) {
      console.error("Error reading file handle in ensureFileContentLoaded:", err);
    }
  }

  return fileItem;
}

export async function saveFileToDisk(fileItem: FileItem, newContent: string, mainDirPath?: string): Promise<boolean> {
  let targetPath = fileItem.fullPath;
  if (!targetPath && mainDirPath && fileItem.path) {
    const cleanMain = mainDirPath.replace(/\\/g, '/').replace(/\/$/, '');
    const cleanSub = fileItem.path.startsWith('/') ? fileItem.path : `/${fileItem.path}`;
    targetPath = `${cleanMain}${cleanSub}`;
  }

  if (window.fileAPI?.writeFileText && targetPath) {
    const success = await window.fileAPI.writeFileText(targetPath, newContent);
    if (success) {
      fileItem.content = newContent;
      fileItem.fullPath = targetPath;
    }
    return success;
  }

  try {
    if (fileItem.handle && 'createWritable' in fileItem.handle) {
      const writable = await (fileItem.handle as any).createWritable();
      await writable.write(newContent);
      await writable.close();
      fileItem.content = newContent;
      return true;
    } else {
      fileItem.content = newContent;
      return true;
    }
  } catch (err) {
    console.error("Failed to save file to disk:", err);
    fileItem.content = newContent;
    return false;
  }
}

export async function createNewMarkdownFile(
  parentDirectory: MainDirectory,
  fileName: string,
  targetFolderPath?: string
): Promise<FileItem> {
  let normalizedName = fileName.replace(/\\/g, '/').trim();
  let folderFromTitle = '';
  if (normalizedName.includes('/')) {
    const parts = normalizedName.split('/');
    normalizedName = parts.pop()!;
    folderFromTitle = parts.join('/');
  }

  const cleanName = normalizedName;
  const isCode = !cleanName.endsWith('.md') && cleanName.includes('.');
  const initialContent = isCode 
    ? (cleanName.endsWith('.csv') ? 'Column1,Column2,Column3\nValue1,Value2,Value3\n' : `// ${cleanName}\n// Created on ${new Date().toLocaleDateString()}\n\n`)
    : `# ${cleanName.replace('.md', '')}\n\n*Created on ${new Date().toLocaleDateString()}*\n\nType your lecture notes or reference summary here...\n`;

  const cleanTargetFolder = targetFolderPath ? targetFolderPath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') : '';
  const cleanTitleFolder = folderFromTitle ? folderFromTitle.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') : '';

  let effectiveFolderPath = cleanTargetFolder;
  if (cleanTitleFolder) {
    if (!cleanTargetFolder) {
      effectiveFolderPath = cleanTitleFolder;
    } else if (!cleanTargetFolder.endsWith(cleanTitleFolder)) {
      effectiveFolderPath = `${cleanTargetFolder}/${cleanTitleFolder}`;
    }
  }

  if (window.fileAPI?.createNewFile) {
    const cleanVaultPath = parentDirectory.path.replace(/\\/g, '/');
    const parentPath = effectiveFolderPath 
      ? `${cleanVaultPath}/${effectiveFolderPath}`
      : cleanVaultPath;
    const created = await window.fileAPI.createNewFile(parentPath, cleanName, initialContent);
    if (created) return created;
  }

  const path = effectiveFolderPath ? `/${effectiveFolderPath}/${cleanName}` : `/${cleanName}`;
  const { type, extension } = getFileType(cleanName);

  if (parentDirectory.handle) {
    try {
      let targetDirHandle = parentDirectory.handle;
      if (effectiveFolderPath) {
        const parts = effectiveFolderPath.split('/');
        for (const p of parts) {
          if (p) targetDirHandle = await targetDirHandle.getDirectoryHandle(p, { create: true });
        }
      }
      const fileHandle = await targetDirHandle.getFileHandle(cleanName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(initialContent);
      await writable.close();

      return {
        id: `file-${path}-${Date.now()}`,
        name: cleanName,
        path,
        type,
        extension,
        content: initialContent,
        handle: fileHandle,
        moduleName: effectiveFolderPath || parentDirectory.name,
        lastModified: Date.now(),
        tags: [extension, (effectiveFolderPath || parentDirectory.name).toLowerCase()]
      };
    } catch (err) {
      console.error("Error creating file on disk:", err);
    }
  }

  return {
    id: `file-${path}-${Date.now()}`,
    name: cleanName,
    path,
    type,
    extension,
    content: initialContent,
    moduleName: effectiveFolderPath || parentDirectory.name,
    lastModified: Date.now(),
    tags: [extension]
  };
}

export async function createNewFolder(
  parentDirectory: MainDirectory,
  folderName: string,
  parentFolderPath?: string
): Promise<FileItem> {
  const cleanName = folderName.trim();
  const cleanFolderPath = parentFolderPath ? parentFolderPath.replace(/^\//, '') : '';
  const relPath = cleanFolderPath ? `${cleanFolderPath}/${cleanName}` : cleanName;

  if (window.fileAPI?.createNewFolder) {
    const parentPath = cleanFolderPath 
      ? `${parentDirectory.path}/${cleanFolderPath}`
      : parentDirectory.path;
    const created = await window.fileAPI.createNewFolder(parentPath, cleanName);
    if (created) return created;
  }

  if (parentDirectory.handle) {
    try {
      let targetDirHandle = parentDirectory.handle;
      if (cleanFolderPath) {
        const parts = cleanFolderPath.split('/');
        for (const p of parts) {
          if (p) targetDirHandle = await targetDirHandle.getDirectoryHandle(p, { create: true });
        }
      }
      const subHandle = await targetDirHandle.getDirectoryHandle(cleanName, { create: true });
      return {
        id: `dir-/${relPath}-${Date.now()}`,
        name: cleanName,
        path: `/${relPath}`,
        type: 'folder',
        extension: '',
        handle: subHandle,
        moduleName: cleanName,
        children: []
      };
    } catch (err) {
      console.error("Error creating folder on disk:", err);
    }
  }

  return {
    id: `dir-/${relPath}-${Date.now()}`,
    name: cleanName,
    path: `/${relPath}`,
    type: 'folder',
    extension: '',
    moduleName: cleanName,
    children: []
  };
}

export async function deleteItemFromDisk(item: FileItem): Promise<boolean> {
  try {
    if (item.fullPath && window.fileAPI?.deleteItem) {
      return await window.fileAPI.deleteItem(item.fullPath);
    }
    if (item.handle?.remove) {
      await item.handle.remove({ recursive: true });
      return true;
    }
    return true;
  } catch (err) {
    console.error("Failed to delete item from disk:", err);
    return false;
  }
}

export async function renameItemOnDisk(item: FileItem, newName: string): Promise<{ success: boolean; newPath?: string; newName?: string }> {
  try {
    if (item.fullPath && window.fileAPI?.renameItem) {
      return await window.fileAPI.renameItem(item.fullPath, newName);
    }
    return { success: true, newName };
  } catch (err) {
    console.error("Failed to rename item on disk:", err);
    return { success: false };
  }
}

export async function removeVaultFromSavedList(vaultPath: string): Promise<{ allVaults: MainDirectorySummary[]; activePath: string | null }> {
  if (window.fileAPI?.removeSavedVault) {
    try {
      const res = await window.fileAPI.removeSavedVault(vaultPath);
      if (res && res.updatedVaults) {
        return { allVaults: res.updatedVaults, activePath: res.activePath };
      } else if (Array.isArray(res)) {
        return { allVaults: res, activePath: res.length > 0 ? res[0].path : null };
      }
    } catch (err) {
      console.error("Error removing saved vault in Electron:", err);
    }
  }

  try {
    const savedHandles = await idbGet<Array<{ name: string; path: string; handle: FileSystemDirectoryHandle }>>(IDB_VAULTS_KEY) || [];
    const updated = savedHandles.filter(h => h.path !== vaultPath);
    await idbSet(IDB_VAULTS_KEY, updated);
    const activePath = updated.length > 0 ? updated[0].path : null;
    await idbSet(IDB_ACTIVE_PATH_KEY, activePath);
    return {
      allVaults: updated.map(h => ({ name: h.name, path: h.path, fileCount: 0 })),
      activePath
    };
  } catch (err) {
    console.error("Error removing saved vault in IDB:", err);
    return { allVaults: [], activePath: null };
  }
}

export function collectFolderMediaFiles(
  allFiles: FileItem[],
  current: FileItem,
  targetType: 'image' | 'audio' | 'video',
  includeSubfolders: boolean
): FileItem[] {
  const normPath = (p?: string) => (p || '').replace(/\\/g, '/').toLowerCase();
  const folderOf = (item: FileItem) => {
    const raw = normPath(item.fullPath || item.path);
    const idx = raw.lastIndexOf('/');
    return idx >= 0 ? raw.slice(0, idx) : '';
  };

  const targetFolder = folderOf(current);
  const collected: FileItem[] = [];
  const seen = new Set<string>();

  const walk = (items: FileItem[]) => {
    for (const item of items) {
      if (item.type === 'folder' && item.children) {
        walk(item.children);
        continue;
      }
      if (item.type === 'folder') continue;
      const detected = getFileType(item.name).type;
      if (detected !== targetType && item.type !== targetType) continue;
      if (!includeSubfolders && folderOf(item) !== targetFolder) continue;

      const key = normPath(item.fullPath || item.path) || item.id;
      if (!seen.has(key)) {
        seen.add(key);
        collected.push(item);
      }
    }
  };

  walk(allFiles);
  collected.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

  const currentKey = normPath(current.fullPath || current.path) || current.id;
  if (!seen.has(currentKey)) {
    return [current, ...collected];
  }
  return collected;
}



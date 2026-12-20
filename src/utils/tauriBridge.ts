import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

function createEventSubscriber<T>(eventName: string) {
  return (callback: (data: T) => void) => {
    let active = true;
    let unlistenFn: (() => void) | null = null;

    listen<T>(eventName, (event) => {
      if (active) {
        callback(event.payload);
      }
    }).then((fn) => {
      if (active) {
        unlistenFn = fn;
      } else {
        fn();
      }
    });

    return () => {
      active = false;
      if (unlistenFn) {
        unlistenFn();
      }
    };
  };
}

export function initTauriBridge(): void {
  if (typeof window === 'undefined') return;
  if (!('__TAURI_INTERNALS__' in window)) return;
  if (window.fileAPI) return;

  window.fileAPI = {
    isDesktop: true,
    openDirectoryDialog: () => invoke('open_directory_dialog'),
    scanDirectory: (dirPath: string) => invoke('scan_directory', { dirPath }),
    readFileText: (filePath: string) => invoke<string | null>('read_file_text', { filePath }),
    readFileBuffer: async (filePath: string): Promise<ArrayBuffer | null> => {
      try {
        const res = await invoke<ArrayBuffer | Uint8Array | null>('read_file_buffer', { filePath });
        if (!res) return null;
        if (res instanceof ArrayBuffer) return res;
        if (res instanceof Uint8Array) {
          const copy = new Uint8Array(res.byteLength);
          copy.set(res);
          return copy.buffer;
        }
        return null;
      } catch {
        return null;
      }
    },
    writeFileText: (filePath: string, content: string) =>
      invoke<boolean>('write_file_text', { filePath, content }),
    writeFileBuffer: (filePath: string, buffer: ArrayBuffer | Uint8Array | string) => {
      let payload: number[] | string;
      if (typeof buffer === 'string') {
        payload = buffer;
      } else if (buffer instanceof ArrayBuffer) {
        payload = Array.from(new Uint8Array(buffer));
      } else {
        payload = Array.from(buffer);
      }
      return invoke<boolean>('write_file_buffer', { filePath, buffer: payload });
    },
    createNewFile: (parentPath: string, fileName: string, content: string) =>
      invoke('create_new_file', { parentPath, fileName, content }),
    createNewFolder: (parentPath: string, folderName: string) =>
      invoke('create_new_folder', { parentPath, folderName }),
    openExternalFile: (filePath: string) => invoke<string>('open_external_file', { filePath }),
    getPreviewPort: () => invoke<number>('get_preview_port'),
    deleteItem: (itemPath: string) => invoke<boolean>('delete_item', { itemPath }),
    renameItem: (oldPath: string, newName: string) =>
      invoke('rename_item', { oldPath, newName }),
    copyItem: (sourcePath: string, targetDir: string) =>
      invoke<boolean>('copy_item', { sourcePath, targetDir }),
    copyItemWithPath: (sourcePath: string, targetDir: string) =>
      invoke<string | null>('copy_item_with_path', { sourcePath, targetDir }),
    moveItem: (sourcePath: string, targetDir: string) =>
      invoke<boolean>('move_item', { sourcePath, targetDir }),
    moveItemWithPath: (sourcePath: string, targetDir: string) =>
      invoke<string | null>('move_item_with_path', { sourcePath, targetDir }),
    moveExactPath: (sourcePath: string, destPath: string) =>
      invoke<boolean>('move_exact_path', { sourcePath, destPath }),
    trashItemUndoable: (itemPath: string) =>
      invoke<string | null>('trash_item_undoable', { itemPath }),
    setClipboardFiles: (paths: string[], mode: 'copy' | 'cut') =>
      invoke<boolean>('set_clipboard_files', { paths, mode }),
    getClipboardFiles: () =>
      invoke<{ paths: string[]; mode: 'copy' | 'cut' }>('get_clipboard_files'),
    clearClipboardFiles: () =>
      invoke<boolean>('clear_clipboard_files'),
    openExternalUrl: (url: string) => invoke<boolean>('open_external_url', { url }),
    getSavedDirectory: () => invoke('get_saved_directory'),
    saveVaultList: (vaults: any[]) => invoke('save_vault_list', { vaults }),
    removeSavedVault: (vaultPath: string) => invoke('remove_saved_vault', { vaultPath }),
    getServerStatus: () => invoke('get_server_status'),
    onVaultUpdated: createEventSubscriber<any>('fs:vault-updated'),
    onFileChanged: createEventSubscriber<{ fullPath: string; content: string }>('fs:file-changed'),
    onFileDeleted: createEventSubscriber<{ fullPath: string }>('fs:file-deleted'),
  };
}

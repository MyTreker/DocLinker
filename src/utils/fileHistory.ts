export type FileHistoryOp =
  | { kind: 'copy'; items: { sourcePath: string; destPath: string; trashPath?: string }[] }
  | { kind: 'move'; items: { sourcePath: string; destPath: string }[] }
  | { kind: 'rename'; oldPath: string; newPath: string; oldName: string; newName: string }
  | { kind: 'create'; items: { path: string; trashPath?: string }[] }
  | { kind: 'delete'; items: { originalPath: string; trashPath: string }[] };

const MAX_HISTORY = 50;
const undoStack: FileHistoryOp[] = [];
const redoStack: FileHistoryOp[] = [];

export function pushFileHistoryOp(op: FileHistoryOp): void {
  undoStack.push(op);
  if (undoStack.length > MAX_HISTORY) {
    undoStack.shift();
  }
  redoStack.length = 0;
}

export function clearFileHistory(): void {
  undoStack.length = 0;
  redoStack.length = 0;
}

export function canUndoFileOp(): boolean {
  return undoStack.length > 0;
}

export function canRedoFileOp(): boolean {
  return redoStack.length > 0;
}

function getParentDir(filePath: string): string {
  const lastSep = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  return lastSep > 0 ? filePath.substring(0, lastSep) : '';
}

export async function undoFileOp(): Promise<boolean> {
  const op = undoStack.pop();
  if (!op) return false;

  const api = window.electronAPI;
  if (!api) return false;

  let anyChanged = false;

  if (op.kind === 'copy') {
    for (let i = op.items.length - 1; i >= 0; i--) {
      const entry = op.items[i];
      if (api.trashItemUndoable) {
        const trashPath = await api.trashItemUndoable(entry.destPath);
        if (trashPath) {
          entry.trashPath = trashPath;
          anyChanged = true;
          continue;
        }
      }
      if (api.deleteItem) {
        const ok = await api.deleteItem(entry.destPath);
        if (ok) anyChanged = true;
      }
    }
  } else if (op.kind === 'move') {
    for (let i = op.items.length - 1; i >= 0; i--) {
      const entry = op.items[i];
      if (api.moveExactPath) {
        const ok = await api.moveExactPath(entry.destPath, entry.sourcePath);
        if (ok) anyChanged = true;
      } else if (api.moveItem) {
        const parent = getParentDir(entry.sourcePath);
        if (parent && (await api.moveItem(entry.destPath, parent))) {
          anyChanged = true;
        }
      }
    }
  } else if (op.kind === 'rename') {
    if (api.renameItem) {
      const res = await api.renameItem(op.newPath, op.oldName);
      if (res?.success) anyChanged = true;
    }
  } else if (op.kind === 'create') {
    for (let i = op.items.length - 1; i >= 0; i--) {
      const entry = op.items[i];
      if (api.trashItemUndoable) {
        const trashPath = await api.trashItemUndoable(entry.path);
        if (trashPath) {
          entry.trashPath = trashPath;
          anyChanged = true;
        }
      } else if (api.deleteItem) {
        const ok = await api.deleteItem(entry.path);
        if (ok) anyChanged = true;
      }
    }
  } else if (op.kind === 'delete') {
    for (let i = op.items.length - 1; i >= 0; i--) {
      const entry = op.items[i];
      if (api.moveExactPath && entry.trashPath) {
        const ok = await api.moveExactPath(entry.trashPath, entry.originalPath);
        if (ok) anyChanged = true;
      }
    }
  }

  redoStack.push(op);
  return anyChanged;
}

export async function redoFileOp(): Promise<boolean> {
  const op = redoStack.pop();
  if (!op) return false;

  const api = window.electronAPI;
  if (!api) return false;

  let anyChanged = false;

  if (op.kind === 'copy') {
    for (const entry of op.items) {
      if (entry.trashPath && api.moveExactPath) {
        const ok = await api.moveExactPath(entry.trashPath, entry.destPath);
        if (ok) {
          entry.trashPath = undefined;
          anyChanged = true;
        }
      } else if (api.copyItemWithPath) {
        const parent = getParentDir(entry.destPath);
        const newDest = parent ? await api.copyItemWithPath(entry.sourcePath, parent) : null;
        if (newDest) {
          entry.destPath = newDest;
          anyChanged = true;
        }
      }
    }
  } else if (op.kind === 'move') {
    for (const entry of op.items) {
      if (api.moveExactPath) {
        const ok = await api.moveExactPath(entry.sourcePath, entry.destPath);
        if (ok) anyChanged = true;
      } else if (api.moveItem) {
        const parent = getParentDir(entry.destPath);
        if (parent && (await api.moveItem(entry.sourcePath, parent))) {
          anyChanged = true;
        }
      }
    }
  } else if (op.kind === 'rename') {
    if (api.renameItem) {
      const res = await api.renameItem(op.oldPath, op.newName);
      if (res?.success) anyChanged = true;
    }
  } else if (op.kind === 'create') {
    for (const entry of op.items) {
      if (entry.trashPath && api.moveExactPath) {
        const ok = await api.moveExactPath(entry.trashPath, entry.path);
        if (ok) {
          entry.trashPath = undefined;
          anyChanged = true;
        }
      }
    }
  } else if (op.kind === 'delete') {
    for (const entry of op.items) {
      if (api.moveExactPath && entry.trashPath) {
        const ok = await api.moveExactPath(entry.originalPath, entry.trashPath);
        if (ok) anyChanged = true;
      }
    }
  }

  undoStack.push(op);
  return anyChanged;
}

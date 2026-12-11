import { invoke } from '@tauri-apps/api/core';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import type { FileItem, ViewMode } from '../types';
import { isTauriRuntime } from './craftViewers';

export interface WindowBoundsInfo {
  label: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isFocused: boolean;
}

export interface RegisteredWindowEntry {
  instanceId: string;
  label: string;
  title: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
  updatedAt: number;
}

export interface TabTransferPayload {
  transferId: string;
  targetInstanceId?: string;
  targetLabel?: string;
  sourceInstanceId: string;
  file: FileItem;
  viewMode?: ViewMode;
}

const REGISTRY_KEY = 'nodir_window_registry_v1';
const CROSS_PROCESS_TRANSFER_KEY = 'nodir_cross_window_tab_v1';
const DETACH_PREFIX = 'nodir_detach_tab_';
const CHANNEL_NAME = 'nodir-tab-sync';

let cachedInstanceId: string | null = null;
export function getWindowInstanceId(): string {
  if (!cachedInstanceId) {
    cachedInstanceId = `win_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
  return cachedInstanceId;
}

export function getCurrentWindowLabelSafe(): string {
  if (!isTauriRuntime()) return 'web';
  try {
    return getCurrentWebviewWindow().label || 'main';
  } catch {
    return 'main';
  }
}

function readRegistry(): RegisteredWindowEntry[] {
  try {
    const raw = localStorage.getItem(REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RegisteredWindowEntry[];
    const cutoff = Date.now() - 10000;
    return Array.isArray(parsed) ? parsed.filter((w) => w.updatedAt > cutoff) : [];
  } catch {
    return [];
  }
}

function writeRegistry(entries: RegisteredWindowEntry[]): void {
  try {
    localStorage.setItem(REGISTRY_KEY, JSON.stringify(entries));
  } catch {}
}

export function registerCurrentWindowHeartbeat(): () => void {
  const instanceId = getWindowInstanceId();
  const label = getCurrentWindowLabelSafe();

  const update = () => {
    const left = window.screenX ?? window.screenLeft ?? 0;
    const top = window.screenY ?? window.screenTop ?? 0;
    const width = window.outerWidth || window.innerWidth || 1200;
    const height = window.outerHeight || window.innerHeight || 800;
    const entry: RegisteredWindowEntry = {
      instanceId,
      label,
      title: document.title || 'noDir',
      left,
      top,
      right: left + width,
      bottom: top + height,
      updatedAt: Date.now()
    };
    const others = readRegistry().filter((w) => w.instanceId !== instanceId);
    writeRegistry([...others, entry]);
  };

  update();
  const timer = setInterval(update, 2000);
  window.addEventListener('focus', update);
  window.addEventListener('resize', update);

  const cleanup = () => {
    clearInterval(timer);
    window.removeEventListener('focus', update);
    window.removeEventListener('resize', update);
    const remaining = readRegistry().filter((w) => w.instanceId !== instanceId);
    writeRegistry(remaining);
  };

  window.addEventListener('beforeunload', cleanup);
  return () => {
    window.removeEventListener('beforeunload', cleanup);
    cleanup();
  };
}

export function getOtherRegisteredWindows(): RegisteredWindowEntry[] {
  const selfId = getWindowInstanceId();
  return readRegistry().filter((w) => w.instanceId !== selfId);
}

export async function findTargetWindowAtPoint(
  screenX: number,
  screenY: number
): Promise<{ label?: string; instanceId?: string; title: string } | null> {
  const selfLabel = getCurrentWindowLabelSafe();
  const selfId = getWindowInstanceId();

  // 1. Prefer exact native Tauri window bounds when in Tauri runtime
  if (isTauriRuntime()) {
    try {
      const windows = await invoke<WindowBoundsInfo[]>('get_open_windows');
      const dpr = window.devicePixelRatio || 1;
      const physX = screenX * dpr;
      const physY = screenY * dpr;
      for (const win of windows) {
        if (win.label === selfLabel) continue;
        if (
          physX >= win.x &&
          physX <= win.x + win.width &&
          physY >= win.y &&
          physY <= win.y + win.height
        ) {
          return { label: win.label, title: win.title || 'noDir' };
        }
      }
    } catch {}
  }

  // 2. Fallback to localStorage window registry (works across separate OS processes too)
  const others = readRegistry().filter((w) => w.instanceId !== selfId);
  for (const w of others) {
    if (screenX >= w.left && screenX <= w.right && screenY >= w.top && screenY <= w.bottom) {
      return { instanceId: w.instanceId, label: w.label, title: w.title || 'noDir' };
    }
  }

  return null;
}

export async function sendTabToTargetWindow(
  target: { label?: string; instanceId?: string },
  file: FileItem,
  viewMode?: ViewMode
): Promise<boolean> {
  const payload: TabTransferPayload = {
    transferId: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    targetLabel: target.label,
    targetInstanceId: target.instanceId,
    sourceInstanceId: getWindowInstanceId(),
    file,
    viewMode
  };

  let sentViaTauri = false;
  if (isTauriRuntime() && target.label) {
    try {
      await invoke('transfer_tab_to_window', {
        targetLabel: target.label,
        payloadJson: JSON.stringify(payload)
      });
      sentViaTauri = true;
    } catch {}
  }

  // Also broadcast via BroadcastChannel + localStorage for cross-process / web windows
  if (!sentViaTauri || target.instanceId) {
    try {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage(payload);
      ch.close();
    } catch {}
    try {
      localStorage.setItem(CROSS_PROCESS_TRANSFER_KEY, JSON.stringify(payload));
    } catch {}
  }

  return true;
}

export async function detachTabToNewWindow(
  file: FileItem,
  viewMode?: ViewMode,
  screenX?: number,
  screenY?: number
): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  const key = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    localStorage.setItem(
      `${DETACH_PREFIX}${key}`,
      JSON.stringify({ file, viewMode })
    );
  } catch {
    return false;
  }

  try {
    await invoke('create_new_window', {
      x: typeof screenX === 'number' ? Math.max(0, screenX - 200) : null,
      y: typeof screenY === 'number' ? Math.max(0, screenY - 24) : null,
      transferKey: key
    });
    return true;
  } catch {
    try {
      localStorage.removeItem(`${DETACH_PREFIX}${key}`);
    } catch {}
    return false;
  }
}

export function consumeDetachedTabOnMount(): { file: FileItem; viewMode?: ViewMode } | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const key = params.get('transferKey');
    if (!key) return null;
    const storageKey = `${DETACH_PREFIX}${key}`;
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    localStorage.removeItem(storageKey);
    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, document.title, cleanUrl);
    return JSON.parse(raw) as { file: FileItem; viewMode?: ViewMode };
  } catch {
    return null;
  }
}

export function subscribeToIncomingTabTransfers(
  onReceiveTab: (file: FileItem, viewMode?: ViewMode) => void
): () => void {
  const selfId = getWindowInstanceId();
  const selfLabel = getCurrentWindowLabelSafe();
  const seenIds = new Set<string>();

  const handlePayload = (raw: TabTransferPayload | string | null) => {
    if (!raw) return;
    let payload: TabTransferPayload;
    try {
      payload = typeof raw === 'string' ? (JSON.parse(raw) as TabTransferPayload) : raw;
    } catch {
      return;
    }
    if (!payload || !payload.file || !payload.transferId) return;
    if (payload.sourceInstanceId === selfId) return;
    if (seenIds.has(payload.transferId)) return;

    // Match by instanceId if specified, otherwise by Tauri label
    if (payload.targetInstanceId && payload.targetInstanceId !== selfId) return;
    if (!payload.targetInstanceId && payload.targetLabel && payload.targetLabel !== selfLabel) return;

    seenIds.add(payload.transferId);
    onReceiveTab(payload.file, payload.viewMode);
  };

  let unlistenTauri: (() => void) | null = null;
  let cancelled = false;
  if (isTauriRuntime()) {
    getCurrentWebviewWindow()
      .listen<string>('nodir:tab-transfer', (event) => {
        handlePayload(event.payload);
      })
      .then((fn) => {
        if (cancelled) fn();
        else unlistenTauri = fn;
      })
      .catch(() => {});
  }

  let channel: BroadcastChannel | null = null;
  try {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (ev) => handlePayload(ev.data);
  } catch {}

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === CROSS_PROCESS_TRANSFER_KEY && ev.newValue) {
      handlePayload(ev.newValue);
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    cancelled = true;
    if (unlistenTauri) unlistenTauri();
    if (channel) channel.close();
    window.removeEventListener('storage', onStorage);
  };
}

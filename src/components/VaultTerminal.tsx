import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { Check, ChevronDown, Copy, Play, Plus, Square, Terminal as TerminalIcon, X } from 'lucide-react';

const isTauriRuntime = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export interface VaultTerminalProps {
  vaultPath?: string;
  vaultName?: string;
  isActive?: boolean;
}

function readCssVar(name: string, fallback: string): string {
  try {
    const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return val || fallback;
  } catch {
    return fallback;
  }
}

type TerminalStatus = 'idle' | 'starting' | 'running' | 'stopped' | 'exited' | 'error';
type ShellMode = 'bash' | 'powershell';

interface VaultTerminalSessionHandle {
  startSession: () => void;
  stopSession: (announce?: boolean) => void;
  copyOutput: () => boolean;
}

interface VaultTerminalSessionProps extends VaultTerminalProps {
  shellMode: ShellMode;
  autoStart?: boolean;
  onStatusChange?: (status: TerminalStatus) => void;
}

const VaultTerminalSession = React.memo(React.forwardRef<VaultTerminalSessionHandle, VaultTerminalSessionProps>(({
  vaultPath,
  isActive = true,
  shellMode,
  autoStart = false,
  onStatusChange,
}, ref) => {
  const [status, setStatus] = useState<TerminalStatus>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const hostRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<XTerm | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const sessionIdRef = useRef<string>('');
  const unlistenDataRef = useRef<(() => void) | null>(null);
  const unlistenExitRef = useRef<(() => void) | null>(null);
  const writeQueueRef = useRef<string[]>([]);
  const flushRafRef = useRef<number | null>(null);
  const lastSizeRef = useRef<{ cols: number; rows: number }>({ cols: 0, rows: 0 });
  const isActiveRef = useRef<boolean>(isActive);
  isActiveRef.current = isActive;
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  const flushWrites = useCallback(() => {
    flushRafRef.current = null;
    const term = termRef.current;
    if (!mountedRef.current || !term || writeQueueRef.current.length === 0) return;
    const batch =
      writeQueueRef.current.length === 1
        ? writeQueueRef.current[0]
        : writeQueueRef.current.join('');
    writeQueueRef.current = [];
    term.write(batch);
  }, []);

  const stopSession = useCallback((announce = true) => {
    if (flushRafRef.current !== null) {
      cancelAnimationFrame(flushRafRef.current);
      flushWrites();
    }
    if (unlistenDataRef.current) {
      unlistenDataRef.current();
      unlistenDataRef.current = null;
    }
    if (unlistenExitRef.current) {
      unlistenExitRef.current();
      unlistenExitRef.current = null;
    }
    const sid = sessionIdRef.current;
    sessionIdRef.current = '';
    if (sid && isTauriRuntime()) {
      invoke('pty_kill', { sessionId: sid }).catch(() => {});
    }
    if (mountedRef.current) {
      setStatus('stopped');
      if (announce && termRef.current) {
        termRef.current.writeln('\r\n\x1b[90m[Terminal stopped — click Start to launch a new shell]\x1b[0m');
      }
    }
  }, [flushWrites]);

  const startSession = useCallback(async () => {
    const term = termRef.current;
    const fitAddon = fitRef.current;
    const host = hostRef.current;
    if (!term || !fitAddon || !host) return;

    if (!isTauriRuntime()) {
      setStatus('error');
      setErrorMsg('Interactive PTY terminal requires the desktop Tauri runtime.');
      return;
    }

    stopSession(false);

    const sessionId = `vault_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    sessionIdRef.current = sessionId;

    try {
      setStatus('starting');
      setErrorMsg('');

      const [uData, uExit] = await Promise.all([
        listen<string>(`pty-data-${sessionId}`, (event) => {
          if (mountedRef.current && sessionIdRef.current === sessionId && event.payload) {
            writeQueueRef.current.push(event.payload);
            if (flushRafRef.current === null) {
              flushRafRef.current = requestAnimationFrame(flushWrites);
            }
          }
        }),
        listen<number>(`pty-exit-${sessionId}`, () => {
          if (mountedRef.current && sessionIdRef.current === sessionId) {
            if (flushRafRef.current !== null) {
              cancelAnimationFrame(flushRafRef.current);
              flushWrites();
            }
            sessionIdRef.current = '';
            setStatus('stopped');
            term.writeln('\r\n\x1b[90m[Session stopped — click Start to launch a new shell]\x1b[0m');
          }
        }),
      ]);

      if (!mountedRef.current || sessionIdRef.current !== sessionId) {
        uData();
        uExit();
        return;
      }

      unlistenDataRef.current = uData;
      unlistenExitRef.current = uExit;

      if (host.clientWidth > 0 && host.clientHeight > 0) {
        try {
          fitAddon.fit();
        } catch {}
      }

      const cols = term.cols || 110;
      const rows = term.rows || 28;
      lastSizeRef.current = { cols, rows };

      await invoke('pty_spawn', {
        sessionId,
        cwd: vaultPath || null,
        shell: shellMode,
        cols,
        rows,
      });

      if (mountedRef.current && sessionIdRef.current === sessionId) {
        setStatus('running');
        requestAnimationFrame(() => {
          if (host.clientWidth > 0 && host.clientHeight > 0) {
            try {
              fitAddon.fit();
            } catch {}
          }
          if (isActiveRef.current) term.focus();
        });
      }
    } catch (err) {
      if (mountedRef.current && sessionIdRef.current === sessionId) {
        sessionIdRef.current = '';
        setStatus('error');
        setErrorMsg(String(err));
        term.writeln(`\r\n\x1b[31mFailed to start terminal: ${String(err)}\x1b[0m`);
      }
    }
  }, [vaultPath, shellMode, stopSession, flushWrites]);

  // Mount XTerm once so Stop / Start / Restart retains terminal content until Clear
  useEffect(() => {
    mountedRef.current = true;
    const host = hostRef.current;
    if (!host) return;

    const bg = readCssVar('--bg-surface', '#18181b');
    const fg = readCssVar('--text-main', '#e4e4e7');
    const primary = readCssVar('--primary', '#3574f0');
    const muted = readCssVar('--text-muted', '#a1a1aa');

    const term = new XTerm({
      cursorBlink: true,
      cursorStyle: 'bar',
      fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
      fontSize: 13,
      lineHeight: 1.35,
      scrollback: 3000,
      scrollOnUserInput: true,
      theme: {
        background: bg,
        foreground: fg,
        cursor: primary,
        cursorAccent: bg,
        selectionBackground: 'rgba(53, 116, 240, 0.32)',
        black: '#27272a',
        red: '#f75464',
        green: '#4ade80',
        yellow: '#facc15',
        blue: '#60a5fa',
        magenta: '#c084fc',
        cyan: '#22d3ee',
        white: fg,
        brightBlack: muted,
        brightRed: '#fb7185',
        brightGreen: '#86efac',
        brightYellow: '#fde047',
        brightBlue: '#93c5fd',
        brightMagenta: '#d8b4fe',
        brightCyan: '#67e8f9',
        brightWhite: '#ffffff',
      },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(host);
    termRef.current = term;
    fitRef.current = fitAddon;

    term.attachCustomKeyEventHandler((e) => {
      if (
        e.type === 'keydown' &&
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'c' &&
        term.hasSelection()
      ) {
        navigator.clipboard?.writeText(term.getSelection()).catch(() => {});
        return false;
      }
      return true;
    });

    const onDataDisposable = term.onData((data) => {
      const sid = sessionIdRef.current;
      if (sid) {
        invoke('pty_write', { sessionId: sid, data }).catch(() => {});
      }
    });

    const onResizeDisposable = term.onResize(({ cols, rows }) => {
      const sid = sessionIdRef.current;
      if (!sid) return;
      if (cols === lastSizeRef.current.cols && rows === lastSizeRef.current.rows) return;
      lastSizeRef.current = { cols, rows };
      invoke('pty_resize', { sessionId: sid, cols, rows }).catch(() => {});
    });

    let resizeTimer: number | null = null;
    const resizeObserver = new ResizeObserver(() => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = null;
        if (mountedRef.current && host.clientWidth > 0 && host.clientHeight > 0) {
          try {
            fitAddon.fit();
          } catch {}
        }
      }, 60);
    });
    resizeObserver.observe(host);

    return () => {
      mountedRef.current = false;
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeObserver.disconnect();
      onDataDisposable.dispose();
      onResizeDisposable.dispose();
      stopSession(false);
      writeQueueRef.current = [];
      term.dispose();
      termRef.current = null;
      fitRef.current = null;
    };
  }, [stopSession]);

  // Only respawn if a session is already active when vaultPath or shellMode changes
  useEffect(() => {
    if (sessionIdRef.current) {
      startSession();
    }
  }, [vaultPath, shellMode, startSession]);

  const didAutoStartRef = useRef<boolean>(false);
  useEffect(() => {
    if (autoStart && !didAutoStartRef.current && isActive) {
      didAutoStartRef.current = true;
      const timer = window.setTimeout(() => {
        if (mountedRef.current && !sessionIdRef.current) {
          startSession();
        }
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [autoStart, isActive, startSession]);

  useEffect(() => {
    if (isActive && termRef.current && fitRef.current && hostRef.current) {
      requestAnimationFrame(() => {
        if (hostRef.current && hostRef.current.clientWidth > 0 && hostRef.current.clientHeight > 0) {
          try {
            fitRef.current?.fit();
          } catch {}
        }
        termRef.current?.focus();
      });
    }
  }, [isActive]);

  const handleCopy = useCallback((): boolean => {
    const term = termRef.current;
    if (!term) return false;
    let text = term.getSelection();
    if (!text) {
      const buf = term.buffer.active;
      const lines: string[] = [];
      for (let i = 0; i < buf.length; i++) {
        const line = buf.getLine(i)?.translateToString(true);
        if (line !== undefined) lines.push(line);
      }
      while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
      text = lines.join('\n');
    }
    if (text) {
      navigator.clipboard?.writeText(text).catch(() => {});
      return true;
    }
    return false;
  }, []);

  useImperativeHandle(ref, () => ({
    startSession,
    stopSession,
    copyOutput: handleCopy,
  }), [startSession, stopSession, handleCopy]);

  return (
    <div
      onClick={() => termRef.current?.focus()}
      style={{
        flex: 1,
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Interactive PTY Terminal Host */}
      <div
        style={{
          flex: 1,
          position: 'relative',
          overflow: 'hidden',
          padding: '10px 12px',
          background: 'var(--bg-surface)',
        }}
      >
        {status === 'error' && errorMsg && !isTauriRuntime() ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', padding: 12 }}>
            {errorMsg}
          </div>
        ) : (
          <div
            ref={hostRef}
            style={{
              width: '100%',
              height: '100%',
            }}
          />
        )}
      </div>
    </div>
  );
}));

interface TerminalTab {
  id: string;
  title: string;
  shellMode: ShellMode;
  status: TerminalStatus;
  autoStart?: boolean;
}

export const VaultTerminal: React.FC<VaultTerminalProps> = React.memo(({
  vaultPath,
  vaultName,
  isActive = true,
}) => {
  const nextTabIndexRef = useRef<number>(2);
  const [tabs, setTabs] = useState<TerminalTab[]>([
    { id: 'term-1', title: 'Terminal 1', shellMode: 'bash', status: 'idle', autoStart: false },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('term-1');
  const [menuPos, setMenuPos] = useState<{ left: number; top: number } | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const sessionRefs = useRef<Record<string, VaultTerminalSessionHandle | null>>({});
  const newMenuBtnRef = useRef<HTMLButtonElement>(null);
  const newMenuPopupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuPos) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        newMenuPopupRef.current?.contains(target) ||
        newMenuBtnRef.current?.contains(target)
      ) {
        return;
      }
      setMenuPos(null);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuPos(null);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuPos]);

  const handleAddTab = useCallback((mode: ShellMode) => {
    const idx = nextTabIndexRef.current++;
    const newId = `term-${idx}-${Date.now().toString(36)}`;
    setTabs((prev) => [...prev, { id: newId, title: `Terminal ${idx}`, shellMode: mode, status: 'idle', autoStart: true }]);
    setActiveTabId(newId);
    setMenuPos(null);
  }, []);

  const handleCloseTab = useCallback((tabId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setTabs((prev) => {
      if (prev.length <= 1) return prev;
      const idx = prev.findIndex((t) => t.id === tabId);
      const nextTabs = prev.filter((t) => t.id !== tabId);
      if (tabId === activeTabId && nextTabs.length > 0) {
        const fallback = nextTabs[Math.min(idx, nextTabs.length - 1)];
        setActiveTabId(fallback.id);
      }
      return nextTabs;
    });
  }, [activeTabId]);

  const handleStatusChange = useCallback((tabId: string, nextStatus: TerminalStatus) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId && t.status !== nextStatus ? { ...t, status: nextStatus } : t))
    );
  }, []);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const isRunningOrStarting = activeTab?.status === 'running' || activeTab?.status === 'starting';

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
        padding: '10px 14px 14px',
        background: 'var(--bg-main)',
      }}
    >
      <div
        style={{
          flex: 1,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 14,
          border: '1px solid var(--border-color)',
          background: 'var(--bg-surface)',
          overflow: 'hidden',
          boxShadow: '0 14px 36px -14px rgba(0, 0, 0, 0.45)',
        }}
      >
        {/* Unified Minimal Terminal Header (Tabs Left + Shell & Controls Right) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '7px 12px',
            borderBottom: '1px solid var(--border-color)',
            background: 'var(--bg-surface-elevated)',
            flexShrink: 0,
            position: 'relative',
          }}
        >
          {/* Left: Terminal Tabs + New Tab Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0, overflowX: 'auto', flex: 1 }}>
            {tabs.map((tab) => {
              const isTabActive = tab.id === activeTabId;
              const dotColor =
                tab.status === 'running'
                  ? '#4ade80'
                  : tab.status === 'error'
                    ? '#f75464'
                    : tab.status === 'stopped' || tab.status === 'exited'
                      ? '#f59e0b'
                      : 'var(--primary)';
              return (
                <div
                  key={tab.id}
                  onClick={() => setActiveTabId(tab.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 9px',
                    borderRadius: 8,
                    cursor: 'pointer',
                    fontSize: '0.73rem',
                    fontWeight: isTabActive ? 600 : 500,
                    color: isTabActive ? 'var(--text-main)' : 'var(--text-muted)',
                    background: isTabActive ? 'var(--bg-main)' : 'transparent',
                    border: isTabActive
                      ? '1px solid var(--border-highlight)'
                      : '1px solid transparent',
                    transition: 'all 0.14s ease',
                    userSelect: 'none',
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: dotColor,
                      flexShrink: 0,
                    }}
                  />
                  <TerminalIcon size={12} style={{ color: isTabActive ? 'var(--primary)' : 'var(--text-muted)', flexShrink: 0 }} />
                  <span>{tab.title}</span>
                  <span style={{ fontSize: '0.64rem', opacity: 0.65 }}>
                    {tab.shellMode === 'bash' ? 'bash' : 'pwsh'}
                  </span>
                  {tabs.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => handleCloseTab(tab.id, e)}
                      title={`Close ${tab.title}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 15,
                        height: 15,
                        borderRadius: 4,
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: 0,
                        marginLeft: 1,
                      }}
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
              );
            })}

            <div style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0, borderRadius: 7, border: '1px solid var(--border-color)', overflow: 'hidden' }}>
              <button
                type="button"
                onClick={() => handleAddTab(activeTab?.shellMode || 'bash')}
                title={`New ${activeTab?.shellMode === 'powershell' ? 'pwsh' : 'bash'} terminal`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 24,
                  height: 22,
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <Plus size={13} />
              </button>
              <button
                ref={newMenuBtnRef}
                type="button"
                onClick={() => {
                  if (menuPos) {
                    setMenuPos(null);
                    return;
                  }
                  const rect = newMenuBtnRef.current?.getBoundingClientRect();
                  if (rect) {
                    setMenuPos({ left: rect.left, top: rect.bottom + 6 });
                  }
                }}
                title="Choose shell for new terminal (bash or pwsh)"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 18,
                  height: 22,
                  border: 'none',
                  borderLeft: '1px solid var(--border-color)',
                  background: menuPos ? 'var(--bg-main)' : 'transparent',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <ChevronDown size={11} />
              </button>
            </div>

            {menuPos && createPortal(
              <div
                ref={newMenuPopupRef}
                style={{
                  position: 'fixed',
                  top: menuPos.top,
                  left: menuPos.left,
                  zIndex: 99999,
                  minWidth: 126,
                  padding: 4,
                  borderRadius: 10,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-surface-elevated)',
                  boxShadow: '0 12px 28px rgba(0, 0, 0, 0.45)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <button
                  type="button"
                  onClick={() => handleAddTab('bash')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 7,
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-main)',
                    fontSize: '0.73rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <TerminalIcon size={12} style={{ color: 'var(--primary)' }} />
                  <span>New bash</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddTab('powershell')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 7,
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-main)',
                    fontSize: '0.73rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <TerminalIcon size={12} style={{ color: '#38bdf8' }} />
                  <span>New pwsh</span>
                </button>
              </div>,
              document.body
            )}
          </div>

          {/* Right: Copy + Start/Stop */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className="tool-btn"
              onClick={() => {
                if (activeTab && sessionRefs.current[activeTab.id]?.copyOutput()) {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1200);
                }
              }}
              title="Copy selection or terminal output"
              style={{
                fontSize: '0.7rem',
                fontWeight: 500,
                padding: '3px 10px',
                borderRadius: 999,
                gap: 5,
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                color: copied ? '#4ade80' : 'var(--text-muted)',
              }}
            >
              {copied ? <Check size={11} /> : <Copy size={11} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              type="button"
              className="tool-btn"
              onClick={() => {
                if (!activeTab) return;
                const handle = sessionRefs.current[activeTab.id];
                if (!handle) return;
                if (isRunningOrStarting) {
                  handle.stopSession(true);
                } else {
                  handle.startSession();
                }
              }}
              title={isRunningOrStarting ? 'Stop terminal session' : 'Start terminal session'}
              style={{
                fontSize: '0.7rem',
                fontWeight: 600,
                padding: '3px 11px',
                borderRadius: 999,
                gap: 6,
                background: isRunningOrStarting
                  ? 'rgba(247, 84, 100, 0.1)'
                  : 'rgba(74, 222, 128, 0.12)',
                border: isRunningOrStarting
                  ? '1px solid rgba(247, 84, 100, 0.28)'
                  : '1px solid rgba(74, 222, 128, 0.3)',
                color: isRunningOrStarting ? '#f75464' : '#4ade80',
              }}
            >
              {isRunningOrStarting ? (
                <>
                  <Square size={9} fill="currentColor" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Play size={9} fill="currentColor" />
                  <span>Start</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mounted Terminal Sessions */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden', display: 'flex' }}>
          {tabs.map((tab) => {
            const isTabActive = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                style={{
                  display: isTabActive ? 'flex' : 'none',
                  flex: 1,
                  width: '100%',
                  height: '100%',
                  flexDirection: 'column',
                }}
              >
                <VaultTerminalSession
                  ref={(el) => {
                    sessionRefs.current[tab.id] = el;
                  }}
                  vaultPath={vaultPath}
                  vaultName={vaultName}
                  isActive={isActive && isTabActive}
                  shellMode={tab.shellMode}
                  autoStart={tab.autoStart}
                  onStatusChange={(nextStatus) => handleStatusChange(tab.id, nextStatus)}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

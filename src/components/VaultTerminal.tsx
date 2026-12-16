import React, { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { Check, Copy, Play, Square, Terminal as TerminalIcon } from 'lucide-react';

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

export const VaultTerminal: React.FC<VaultTerminalProps> = React.memo(({
  vaultPath,
  vaultName,
  isActive = true,
}) => {
  const [shellMode, setShellMode] = useState<'bash' | 'powershell'>('bash');
  const [status, setStatus] = useState<'idle' | 'starting' | 'running' | 'stopped' | 'exited' | 'error'>('idle');
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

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

  const shortDir =
    (vaultPath || '').split(/[\\/]/).filter(Boolean).pop() || vaultName || 'workspace';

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
    setHasStarted(true);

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

  const handleCopy = useCallback(() => {
    const term = termRef.current;
    if (!term) return;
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
      navigator.clipboard?.writeText(text).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }).catch(() => {});
    }
  }, []);

  const isRunningOrStarting = status === 'running' || status === 'starting';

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
        onClick={() => termRef.current?.focus()}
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
        {/* Minimal IDE Terminal Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '9px 14px',
            borderBottom: '1px solid var(--border-color)',
            background: 'var(--bg-surface-elevated)',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background:
                    status === 'running'
                      ? '#4ade80'
                      : status === 'error'
                        ? '#f75464'
                        : status === 'stopped' || status === 'exited'
                          ? '#f59e0b'
                          : 'var(--primary)',
                  flexShrink: 0,
                }}
              />
              <TerminalIcon size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)' }}>
                Terminal
              </span>
            </div>

            <span
              title={vaultPath || 'workspace'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 9px',
                borderRadius: 999,
                border: '1px solid var(--border-color)',
                background: 'var(--bg-main)',
                color: 'var(--text-muted)',
                fontSize: '0.72rem',
                fontFamily: "'JetBrains Mono', Consolas, monospace",
                maxWidth: 420,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {shortDir}
            </span>

            {/* Shell Switcher */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: 2,
                borderRadius: 999,
                border: '1px solid var(--border-color)',
                background: 'var(--bg-main)',
                gap: 2,
              }}
            >
              {(['bash', 'powershell'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShellMode(mode);
                  }}
                  style={{
                    padding: '2px 9px',
                    borderRadius: 999,
                    border: 'none',
                    background:
                      shellMode === mode
                        ? 'color-mix(in srgb, var(--primary) 18%, var(--bg-surface))'
                        : 'transparent',
                    color: shellMode === mode ? 'var(--primary)' : 'var(--text-muted)',
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {mode === 'bash' ? 'bash' : 'pwsh'}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginLeft: 'auto' }}>
            <button
              type="button"
              className="tool-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleCopy();
              }}
              title="Copy selection or terminal output"
              style={{
                fontSize: '0.71rem',
                fontWeight: 500,
                padding: '4px 10px',
                borderRadius: 8,
                gap: 5,
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-muted)',
              }}
            >
              {copied ? <Check size={11} style={{ color: '#4ade80' }} /> : <Copy size={11} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            {isRunningOrStarting ? (
              <button
                type="button"
                className="tool-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  stopSession(true);
                }}
                title="Stop terminal session"
                style={{
                  fontSize: '0.71rem',
                  fontWeight: 600,
                  padding: '4px 10px',
                  borderRadius: 8,
                  gap: 5,
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                }}
              >
                <Square size={10} fill="#f75464" style={{ color: '#f75464' }} />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                className="tool-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  startSession();
                }}
                title="Start terminal session"
                style={{
                  fontSize: '0.71rem',
                  fontWeight: 600,
                  padding: '4px 10px',
                  borderRadius: 8,
                  gap: 5,
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                }}
              >
                <Play size={10} fill="#4ade80" style={{ color: '#4ade80' }} />
                <span>Start</span>
              </button>
            )}
          </div>
        </div>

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
            <>
              <div
                ref={hostRef}
                style={{
                  width: '100%',
                  height: '100%',
                }}
              />
              {!hasStarted && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 14,
                    background: 'var(--bg-surface)',
                    zIndex: 5,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => startSession()}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '14px 28px',
                      borderRadius: 14,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-surface-elevated)',
                      color: 'var(--text-main)',
                      fontSize: '0.96rem',
                      fontWeight: 600,
                      letterSpacing: '-0.01em',
                      cursor: 'pointer',
                      boxShadow: '0 10px 28px -10px rgba(0, 0, 0, 0.45)',
                    }}
                  >
                    <span
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 9,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'color-mix(in srgb, var(--primary) 16%, transparent)',
                        color: 'var(--primary)',
                      }}
                    >
                      <Play size={14} fill="currentColor" />
                    </span>
                    <span>Start Terminal</span>
                  </button>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      color: 'var(--text-dim)',
                      fontFamily: "'JetBrains Mono', Consolas, monospace",
                    }}
                  >
                    {shortDir} · {shellMode === 'bash' ? 'bash' : 'pwsh'}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
});

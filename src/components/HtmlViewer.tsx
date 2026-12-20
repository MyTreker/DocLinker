import React, { useState, useEffect, useMemo } from 'react';
import { Globe, RefreshCw, ShieldAlert, ExternalLink, Loader2 } from 'lucide-react';
import { isTauriRuntime } from '../utils/craftViewers';
import type { FileItem } from '../types';

interface HtmlViewerProps {
  file: FileItem;
}

type ProbeState = 'idle' | 'probing' | 'ok' | 'fail';

/**
 * HtmlViewer — renders a local .html/.htm file like a real browser.
 *
 * Tauri runtime: loads the file through the built-in loopback preview
 * HTTP server (http://127.0.0.1:<port>/<absolute path>). The document has
 * a real base URL, so relative assets (css/js/images/fonts) resolve
 * against the file's own directory exactly like opening it in a browser.
 *
 * (asset:// custom protocol is NOT usable here: on Windows, WebView2
 * refuses subresource requests from custom-protocol iframes — tauri#11505.)
 *
 * Browser/dev fallback: reads the text and renders via srcDoc
 * (relative assets won't resolve there — no file system access).
 */
export const HtmlViewer: React.FC<HtmlViewerProps> = ({ file }) => {
  const [reloadKey, setReloadKey] = useState(0);
  const [fallbackHtml, setFallbackHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [probe, setProbe] = useState<ProbeState>('idle');
  const [serverPort, setServerPort] = useState<number | null>(null);

  const fullPath = file.fullPath || file.path || '';
  const isTauri = useMemo(() => isTauriRuntime(), []);

  useEffect(() => {
    if (!isTauri) return;
    let cancelled = false;
    const api = (window as any).fileAPI;
    api?.getPreviewPort?.()
      .then((p: number) => { if (!cancelled && p) setServerPort(p); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isTauri, reloadKey]);

  const previewUrl = useMemo(() => {
    if (isTauri && serverPort && fullPath) {
      const posix = fullPath.replace(/\\/g, '/');
      return `http://127.0.0.1:${serverPort}/${posix.split('/').map(encodeURIComponent).join('/')}`;
    }
    return null;
  }, [isTauri, serverPort, fullPath]);

  // Diagnostic probe: verify the preview server can actually serve this file.
  useEffect(() => {
    if (!previewUrl) {
      setProbe('idle');
      return;
    }
    let cancelled = false;
    setProbe('probing');
    (async () => {
      try {
        const res = await fetch(previewUrl, { method: 'GET' });
        if (!cancelled) setProbe(res.ok ? 'ok' : 'fail');
      } catch {
        if (!cancelled) setProbe('fail');
      }
    })();
    return () => { cancelled = true; };
  }, [previewUrl, reloadKey]);

  // Browser fallback: read file text for srcDoc rendering
  useEffect(() => {
    if (isTauri) return;
    let cancelled = false;
    const load = async () => {
      try {
        const api = (window as any).fileAPI;
        if (!api?.readFileText) {
          setError('File system bridge is not available.');
          return;
        }
        const text = await api.readFileText(fullPath);
        if (cancelled) return;
        if (text === null || text === undefined) {
          setError('Unable to read this HTML file.');
          return;
        }
        setFallbackHtml(text);
        setError(null);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    };
    load();
    return () => { cancelled = true; };
  }, [isTauri, fullPath, reloadKey]);

  // Subscribe to external edits (Rust watcher pushes fs:file-changed).
  useEffect(() => {
    if (!isTauri) return;
    const api = (window as any).fileAPI;
    if (!api?.onFileChanged) return;
    const target = fullPath.toLowerCase();
    const unSub = api.onFileChanged((evt: { fullPath: string }) => {
      if (evt.fullPath && evt.fullPath.toLowerCase() === target) {
        setReloadKey((k) => k + 1);
      }
    });
    return unSub;
  }, [isTauri, fullPath]);

  const openInSystemBrowser = async () => {
    const api = (window as any).fileAPI;
    if (api?.openExternalFile && fullPath) {
      try { await api.openExternalFile(fullPath); } catch { /* noop */ }
    }
  };

  if (error) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
        <ShieldAlert size={32} style={{ marginBottom: 12, opacity: 0.6 }} />
        <div>{error}</div>
      </div>
    );
  }

  if (!isTauri && fallbackHtml === null) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading HTML preview...
      </div>
    );
  }

  const chipColor = probe === 'ok' ? '#16a34a' : probe === 'fail' ? '#dc2626' : 'var(--text-muted)';
  const chipText =
    probe === 'idle'
      ? (previewUrl ? 'preview...' : 'inline')
      : probe === 'probing'
        ? 'checking preview...'
        : probe === 'ok'
          ? `preview:${serverPort} OK`
          : 'preview FAILED';

  const btnStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    background: 'transparent',
    border: '1px solid var(--border)',
    borderRadius: 6,
    color: 'inherit',
    padding: '3px 8px',
    cursor: 'pointer',
    fontSize: 11,
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%', overflow: 'hidden' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 12px',
          borderBottom: '1px solid var(--border)',
          flexShrink: 0,
        }}
      >
        <Globe size={14} style={{ opacity: 0.7 }} />
        <span style={{ fontSize: 12, opacity: 0.75, fontWeight: 500 }}>HTML Preview</span>
        <span
          title={previewUrl || 'inline srcDoc (no base URL)'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 10,
            padding: '1px 7px',
            borderRadius: 999,
            border: `1px solid ${chipColor}`,
            color: chipColor,
            opacity: 0.9,
          }}
        >
          {probe === 'probing' && <Loader2 size={9} />}
          {chipText}
        </span>
        <div style={{ flex: 1 }} />
        <button onClick={openInSystemBrowser} title="Open this file in your default browser" style={btnStyle}>
          <ExternalLink size={12} />
          Browser
        </button>
        <button onClick={() => setReloadKey((k) => k + 1)} title="Reload preview" style={btnStyle}>
          <RefreshCw size={12} />
          Reload
        </button>
      </div>
      <iframe
        key={reloadKey}
        title={file.name || 'HTML Preview'}
        src={previewUrl || undefined}
        srcDoc={previewUrl ? undefined : (fallbackHtml || '')}
        sandbox={previewUrl ? 'allow-scripts allow-same-origin allow-forms allow-popups' : 'allow-scripts allow-forms allow-popups'}
        referrerPolicy="no-referrer"
        style={{
          flex: 1,
          width: '100%',
          border: 'none',
          backgroundColor: '#ffffff',
        }}
      />
    </div>
  );
};

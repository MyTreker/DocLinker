import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import DOMPurify from 'dompurify';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Copy,
  Check,
  Code,
  Eye,
  Sun,
  Moon,
  Grid,
  RefreshCw,
} from 'lucide-react';
import type { FileItem } from '../types';

interface SvgViewerProps {
  file: FileItem;
}

export const SvgViewer: React.FC<SvgViewerProps> = ({ file }) => {
  const [svgText, setSvgText] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [zoom, setZoom] = useState<number>(100);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [mode, setMode] = useState<'preview' | 'code'>('preview');
  const [bgMode, setBgMode] = useState<'checkerboard' | 'dark' | 'light'>('checkerboard');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);
    setZoom(100);
    setPan({ x: 0, y: 0 });

    const loadSvg = async () => {
      try {
        if (file.content !== undefined) {
          if (isMounted) {
            setSvgText(file.content);
            setLoading(false);
          }
          return;
        }

        const filePath = file.fullPath || file.path;
        if (filePath && window.electronAPI?.readFileText) {
          const rawText = await window.electronAPI.readFileText(filePath);
          if (isMounted) {
            setSvgText(rawText || '');
            setLoading(false);
          }
        } else {
          const targetUrl = file.url || file.fullPath || '';
          if (targetUrl) {
            const res = await fetch(targetUrl);
            const rawText = await res.text();
            if (isMounted) {
              setSvgText(rawText);
              setLoading(false);
            }
          } else if (isMounted) {
            setError('Unable to load SVG file.');
            setLoading(false);
          }
        }
      } catch {
        if (isMounted) {
          setError('Failed to load SVG file.');
          setLoading(false);
        }
      }
    };

    loadSvg();
    return () => {
      isMounted = false;
    };
  }, [file.id, file.fullPath, file.content]);

  const sizeLabel = useMemo(() => {
    if (!svgText) return '0 KB';
    return `${(new Blob([svgText]).size / 1024).toFixed(1)} KB`;
  }, [svgText]);

  const normalizedVectorHtml = useMemo(() => {
    if (!svgText) return '';
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(svgText, 'image/svg+xml');
      const svgEl = doc.querySelector('svg');
      if (svgEl) {
        if (!svgEl.getAttribute('viewBox')) {
          const w = svgEl.getAttribute('width') ? parseFloat(svgEl.getAttribute('width')!) : 300;
          const h = svgEl.getAttribute('height') ? parseFloat(svgEl.getAttribute('height')!) : 150;
          if (Number.isFinite(w) && Number.isFinite(h)) {
            svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
          }
        }
        svgEl.setAttribute('width', '100%');
        svgEl.setAttribute('height', '100%');
        svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      }
      const serialized = new XMLSerializer().serializeToString(doc);
      return DOMPurify.sanitize(serialized, { USE_PROFILES: { svg: true, svgFilters: true } });
    } catch {
      return DOMPurify.sanitize(svgText, { USE_PROFILES: { svg: true, svgFilters: true } });
    }
  }, [svgText]);

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (mode !== 'preview') return;
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
        e.preventDefault();
        const step = e.deltaY < 0 ? 15 : -15;
        setZoom((z) => Math.max(20, Math.min(600, z + step)));
      }
    },
    [mode],
  );

  const handleMouseDown = (e: React.MouseEvent) => {
    if (mode !== 'preview') return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const cycleBgMode = () => {
    setBgMode((prev) => (prev === 'checkerboard' ? 'dark' : prev === 'dark' ? 'light' : 'checkerboard'));
  };

  const handleCopy = () => {
    if (!svgText) return;
    navigator.clipboard?.writeText(svgText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    }).catch(() => {});
  };

  if (loading) {
    return (
      <div className="svg-viewer-loading">
        <RefreshCw className="spin-animation" size={22} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="svg-viewer-error">
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="svg-viewer-root">
      <header
        className="svg-toolbar"
        style={{
          padding: '7px 14px',
          minHeight: 42,
          gap: 10,
        }}
      >
        <div className="svg-toolbar-left" style={{ gap: 10 }}>
          <span style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text-main)' }}>
            {file.name}
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>{sizeLabel}</span>

          <div className="svg-mode-pills">
            <button
              type="button"
              className={`mode-pill ${mode === 'preview' ? 'active' : ''}`}
              onClick={() => setMode('preview')}
            >
              <Eye size={12} />
              <span>Preview</span>
            </button>
            <button
              type="button"
              className={`mode-pill ${mode === 'code' ? 'active' : ''}`}
              onClick={() => setMode('code')}
            >
              <Code size={12} />
              <span>Code</span>
            </button>
          </div>
        </div>

        <div className="svg-toolbar-right" style={{ gap: 6 }}>
          {mode === 'preview' && (
            <>
              <div className="zoom-controls">
                <button
                  type="button"
                  className="tool-btn"
                  onClick={() => setZoom((z) => Math.max(20, z - 20))}
                  title="Zoom Out"
                >
                  <ZoomOut size={13} />
                </button>
                <span className="zoom-val">{zoom}%</span>
                <button
                  type="button"
                  className="tool-btn"
                  onClick={() => setZoom((z) => Math.min(600, z + 20))}
                  title="Zoom In"
                >
                  <ZoomIn size={13} />
                </button>
                {(zoom !== 100 || pan.x !== 0 || pan.y !== 0) && (
                  <button
                    type="button"
                    className="tool-btn"
                    onClick={() => {
                      setZoom(100);
                      setPan({ x: 0, y: 0 });
                    }}
                    title="Reset View"
                  >
                    <RotateCcw size={12} />
                  </button>
                )}
              </div>

              <button
                type="button"
                className="tool-btn"
                onClick={cycleBgMode}
                title={`Backdrop: ${bgMode}`}
              >
                {bgMode === 'checkerboard' ? (
                  <Grid size={13} />
                ) : bgMode === 'dark' ? (
                  <Moon size={13} />
                ) : (
                  <Sun size={13} />
                )}
              </button>
            </>
          )}

          <button type="button" className="tool-btn" onClick={handleCopy} title="Copy SVG Source">
            {copied ? <Check size={12} style={{ color: '#4ade80' }} /> : <Copy size={12} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </header>

      <main
        className={`svg-canvas-stage ${mode === 'preview' ? `bg-${bgMode}` : ''} ${isDragging ? 'is-dragging' : ''}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {mode === 'code' ? (
          <pre
            style={{
              width: '100%',
              height: '100%',
              margin: 0,
              padding: '18px 22px',
              overflow: 'auto',
              background: 'var(--bg-main)',
              color: 'var(--text-main)',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.84rem',
              lineHeight: 1.6,
              userSelect: 'text',
              WebkitUserSelect: 'text',
            }}
          >
            <code>{svgText}</code>
          </pre>
        ) : (
          <div
            className="svg-viewport-wrapper"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})`,
              transition: isDragging ? 'none' : 'transform 0.12s ease-out',
            }}
          >
            <div
              className="svg-inline-container"
              dangerouslySetInnerHTML={{ __html: normalizedVectorHtml }}
            />
          </div>
        )}
      </main>
    </div>
  );
};

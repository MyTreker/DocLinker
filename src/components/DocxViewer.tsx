import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import mammoth from 'mammoth';
import {
  FileText,
  Printer,
  ZoomIn,
  ZoomOut,
  Sun,
  Moon,
  BookOpen,
  ExternalLink,
} from 'lucide-react';
import type { FileItem } from '../types';
import { getFileState, saveFileState, type FileState } from '../utils/stateMemory';
import {
  isTauriRuntime,
  inspectDocxPagesCraft,
  renderDocxPageCraft,
  type PdfPageInfo,
} from '../utils/craftViewers';
import { printHtmlDocument, printPngPages } from '../utils/printDocument';

interface DocxViewerProps {
  file: FileItem;
}

interface WordCraftPageImageProps {
  filePath: string;
  page: PdfPageInfo;
  zoom: number;
  paperTheme: 'light' | 'dark' | 'sepia';
}

const WordCraftPageImage: React.FC<WordCraftPageImageProps> = ({
  filePath,
  page,
  zoom,
  paperTheme,
}) => {
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [renderErr, setRenderErr] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState<boolean>(page.index < 2);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
        }
      },
      { rootMargin: '600px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    let createdUrl: string | null = null;
    setRenderErr(null);

    const pixelRatio = Math.min(2, window.devicePixelRatio || 1.25);
    const renderScale = Math.min(4.5, Math.max(1.5, 1.3333 * (zoom / 100) * pixelRatio));

    const timer = setTimeout(() => {
      renderDocxPageCraft(filePath, page.index, renderScale, paperTheme)
        .then((pngBytes) => {
          if (cancelled) return;
          const blob = new Blob([pngBytes.slice().buffer], { type: 'image/png' });
          createdUrl = URL.createObjectURL(blob);
          setImgUrl((prevUrl) => {
            if (prevUrl) URL.revokeObjectURL(prevUrl);
            return createdUrl;
          });
        })
        .catch((err) => {
          if (!cancelled) setRenderErr(String(err));
        });
    }, 100);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [filePath, page.index, paperTheme, isVisible, zoom]);

  useEffect(() => {
    return () => {
      setImgUrl((prevUrl) => {
        if (prevUrl) URL.revokeObjectURL(prevUrl);
        return null;
      });
    };
  }, []);

  const widthPx = Math.round((page.width || 612) * 1.3333 * (zoom / 100));
  const aspectRatio = (page.height || 792) / (page.width || 612);

  return (
    <div
      ref={containerRef}
      style={{
        width: `${widthPx}px`,
        maxWidth: zoom <= 100 ? '100%' : 'none',
        flexShrink: 0,
        margin: '0 auto',
        aspectRatio: `${1 / aspectRatio}`,
        background: paperTheme === 'dark' ? '#1e293b' : paperTheme === 'sepia' ? '#e2d9d0' : '#ffffff',
        border: '1px solid var(--border-color)',
        borderRadius: 4,
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {imgUrl ? (
        <img
          src={imgUrl}
          alt={`Page ${page.index + 1}`}
          style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 3 }}
        />
      ) : renderErr ? (
        <span style={{ fontSize: '0.78rem', color: '#ef4444', padding: 16 }}>{renderErr}</span>
      ) : (
        <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
          Rendering Page {page.index + 1}...
        </span>
      )}
    </div>
  );
};

export const DocxViewer: React.FC<DocxViewerProps> = ({ file }) => {
  const isDuplicateTab = Boolean(file.isDuplicate || (file.tabId && file.tabId.includes('_dup_')));
  const fileKey = file.fullPath || file.id;

  const [exactPages, setExactPages] = useState<PdfPageInfo[]>([]);
  const [fallbackHtml, setFallbackHtml] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [zoom, setZoom] = useState<number>(() => {
    if (isDuplicateTab) return 100;
    const saved = getFileState(fileKey);
    return saved.zoom && saved.zoom >= 60 && saved.zoom <= 180 ? saved.zoom : 100;
  });
  const [paperTheme, setPaperTheme] = useState<'light' | 'dark' | 'sepia'>('light');
  const [printing, setPrinting] = useState<boolean>(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isRestoringRef = useRef<boolean>(true);
  const currentScrollTopRef = useRef<number>(0);
  const zoomRef = useRef<number>(zoom);
  zoomRef.current = zoom;
  const fileRef = useRef<FileItem>(file);
  fileRef.current = file;

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);
    setExactPages([]);
    setFallbackHtml('');

    async function loadDocx() {
      const currentFile = fileRef.current;
      try {
        if (isTauriRuntime() && currentFile.fullPath) {
          const info = await inspectDocxPagesCraft(currentFile.fullPath);
          if (isMounted) {
            setExactPages(info.pages);
            setLoading(false);
          }
          return;
        }

        let buffer: ArrayBuffer | null = currentFile.arrayBuffer || null;
        if (!buffer && currentFile.fullPath && window.electronAPI?.readFileBuffer) {
          buffer = await window.electronAPI.readFileBuffer(currentFile.fullPath);
        }
        if (!buffer) {
          if (isMounted) {
            setError('No Word document data available.');
            setLoading(false);
          }
          return;
        }

        const result = await mammoth.convertToHtml(
          { arrayBuffer: buffer },
          {
            convertImage: mammoth.images.imgElement((image) =>
              image.read('base64').then((imageBuffer) => ({
                src: `data:${image.contentType};base64,${imageBuffer}`,
              })),
            ),
          },
        );
        if (isMounted) {
          setFallbackHtml(result.value || '<p>Empty Word document.</p>');
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          console.error('Failed to render Word document:', err);
          setError('Failed to render Word document.');
          setLoading(false);
        }
      }
    }

    loadDocx();
    return () => {
      isMounted = false;
    };
  }, [file.id, file.fullPath, file.url]);

  useLayoutEffect(() => {
    if (loading || !scrollContainerRef.current) return;
    const saved: FileState = isDuplicateTab ? {} : getFileState(fileKey);
    const targetScroll = saved.scrollTop ?? 0;

    if (targetScroll <= 0) {
      isRestoringRef.current = false;
      currentScrollTopRef.current = 0;
      return;
    }

    isRestoringRef.current = true;
    currentScrollTopRef.current = targetScroll;

    const applyScroll = () => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = targetScroll;
      }
    };

    applyScroll();
    const raf = requestAnimationFrame(applyScroll);
    const t = setTimeout(() => {
      applyScroll();
      isRestoringRef.current = false;
    }, 120);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [loading, fileKey, isDuplicateTab]);

  useEffect(() => {
    return () => {
      if (!isDuplicateTab && !isRestoringRef.current) {
        saveFileState(fileKey, {
          scrollTop: currentScrollTopRef.current,
          zoom: zoomRef.current,
        });
      }
    };
  }, [fileKey, isDuplicateTab]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoom((z) => Math.min(180, z + 15));
      } else if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        setZoom((z) => Math.max(60, z - 15));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const cyclePaperTheme = () => {
    setPaperTheme((t) => (t === 'light' ? 'dark' : t === 'dark' ? 'sepia' : 'light'));
  };

  const handleOpenExternal = async () => {
    if (file.fullPath && window.electronAPI?.openExternalFile) {
      await window.electronAPI.openExternalFile(file.fullPath);
    }
  };

  const handlePrint = async () => {
    if (printing) return;
    try {
      if (exactPages.length > 0 && file.fullPath) {
        setPrinting(true);
        await printPngPages(file.name, exactPages.length, (idx) =>
          renderDocxPageCraft(file.fullPath!, idx, 2.0, 'light'),
        );
        return;
      }
      if (fallbackHtml) {
        printHtmlDocument(file.name, fallbackHtml);
      }
    } catch (err) {
      console.error('DOCX print failed:', err);
    } finally {
      setPrinting(false);
    }
  };

  const totalPages = exactPages.length || 1;

  return (
    <div className="content-area" style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg-main)' }}>
      {/* Clean Top Bar */}
      <div className="editor-toolbar" style={{ padding: '7px 14px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <FileText size={17} style={{ color: '#2b579a' }} />
          <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>{file.name}</span>
          {exactPages.length > 0 && (
            <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: 999, background: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa', fontWeight: 700 }}>
              {exactPages.length} {exactPages.length === 1 ? 'Page' : 'Pages'}
            </span>
          )}
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button className="btn-icon" style={{ width: 22, height: 22 }} onClick={() => setZoom((z) => Math.max(60, z - 15))} title="Zoom Out">
              <ZoomOut size={13} />
            </button>
            <span
              onClick={() => setZoom(100)}
              title="Reset Zoom"
              style={{ fontWeight: 700, fontSize: '0.76rem', minWidth: 38, textAlign: 'center', color: 'var(--text-main)', cursor: 'pointer' }}
            >
              {zoom}%
            </span>
            <button className="btn-icon" style={{ width: 22, height: 22 }} onClick={() => setZoom((z) => Math.min(180, z + 15))} title="Zoom In">
              <ZoomIn size={13} />
            </button>
          </div>

          <button className="tool-btn" onClick={cyclePaperTheme} title={`Paper Theme: ${paperTheme}`}>
            {paperTheme === 'dark' ? <Moon size={14} /> : paperTheme === 'sepia' ? <BookOpen size={14} style={{ color: '#d97706' }} /> : <Sun size={14} />}
          </button>

          <button className="tool-btn" onClick={handlePrint} disabled={printing} title={printing ? 'Preparing print...' : 'Print Document'}>
            <Printer size={14} />
          </button>

          {file.fullPath && window.electronAPI?.openExternalFile && (
            <button className="tool-btn" onClick={handleOpenExternal} title="Open in System Word App" style={{ color: '#60a5fa' }}>
              <ExternalLink size={14} />
              <span>Open App</span>
            </button>
          )}
        </div>
      </div>

      {/* Full Document Canvas */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => {
          if (!isDuplicateTab && !isRestoringRef.current) {
            const top = e.currentTarget.scrollTop;
            currentScrollTopRef.current = top;
            saveFileState(fileKey, { scrollTop: top, zoom: zoomRef.current });
          }
        }}
        style={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          padding: '28px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
          background: 'var(--bg-main)',
        }}
      >
        {loading ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 100 }}>
            <FileText size={48} style={{ marginBottom: 16, opacity: 0.4, color: '#3b82f6' }} />
            <h3 style={{ color: 'var(--text-main)', fontWeight: 700 }}>Rendering Word Document...</h3>
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', color: 'var(--accent-rose)', paddingTop: 100 }}>
            <p style={{ fontWeight: 700 }}>{error}</p>
          </div>
        ) : exactPages.length > 0 && file.fullPath ? (
          exactPages.map((pg) => (
            <WordCraftPageImage
              key={`${file.id}-exact-${pg.index}`}
              filePath={file.fullPath!}
              page={pg}
              zoom={zoom}
              paperTheme={paperTheme}
            />
          ))
        ) : (
          <div
            style={{
              width: '100%',
              maxWidth: '816px',
              minHeight: '1056px',
              flexShrink: 0,
              margin: '0 auto',
              background: paperTheme === 'dark' ? 'var(--bg-surface)' : paperTheme === 'sepia' ? '#f4ecd8' : '#ffffff',
              color: paperTheme === 'dark' ? 'var(--text-main)' : paperTheme === 'sepia' ? '#433422' : '#0f172a',
              border: '1px solid var(--border-color)',
              borderRadius: 4,
              padding: '56px 72px',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)',
              transform: `scale(${zoom / 100})`,
              transformOrigin: 'top center',
            }}
            className="rendered-markdown docx-rendered-content"
            dangerouslySetInnerHTML={{ __html: fallbackHtml }}
          />
        )}
      </div>

      {/* Minimal Status Bar */}
      <div style={{ padding: '5px 14px', borderTop: '1px solid var(--border-color)', background: 'var(--bg-surface)', fontSize: '0.73rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span>{exactPages.length > 0 ? `Pages 1–${totalPages} of ${totalPages}` : file.name}</span>
        <span style={{ color: 'var(--text-dim)' }}>{exactPages.length > 0 ? 'WordCraft Rust Renderer' : 'Browser Fallback'}</span>
      </div>
    </div>
  );
};

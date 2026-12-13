import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import {
  Presentation,
  Printer,
  ZoomIn,
  ZoomOut,
  ExternalLink,
  Play,
  ChevronLeft,
  ChevronRight,
  Minimize2,
} from 'lucide-react';
import type { FileItem } from '../types';
import { getFileState, saveFileState, type FileState } from '../utils/stateMemory';
import { renderPPTXjsToHtml, type PPTXjsResult } from '../utils/pptxjsRenderer';
import {
  isTauriRuntime,
  inspectPptxSlidesCraft,
  renderPptxSlideCraft,
  getPptxSlideTextCraft,
  type PdfPageInfo,
  type PageTextSpanDto,
} from '../utils/craftViewers';
import { printHtmlDocument, printPngPages } from '../utils/printDocument';
import { CraftTextOverlay } from './CraftTextOverlay';
import { usePinchZoom } from '../utils/usePinchZoom';

interface PptxViewerProps {
  file: FileItem;
  settings?: unknown;
}

interface DeckCraftSlideImageProps {
  filePath: string;
  slide: PdfPageInfo;
  zoom: number;
}

const DeckCraftSlideImage: React.FC<DeckCraftSlideImageProps> = ({
  filePath,
  slide,
  zoom,
}) => {
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [textSpans, setTextSpans] = useState<PageTextSpanDto[]>([]);
  const [renderErr, setRenderErr] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState<boolean>(slide.index < 2);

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
    getPptxSlideTextCraft(filePath, slide.index)
      .then((spans) => {
        if (!cancelled) setTextSpans(spans);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [filePath, slide.index, isVisible]);

  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    let createdUrl: string | null = null;
    setRenderErr(null);

    const pixelRatio = Math.min(2, window.devicePixelRatio || 1.25);
    const renderScale = Math.min(6.0, Math.max(1.5, 1.3333 * (zoom / 100) * pixelRatio));

    const timer = setTimeout(() => {
      renderPptxSlideCraft(filePath, slide.index, renderScale)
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
  }, [filePath, slide.index, isVisible, zoom]);

  useEffect(() => {
    return () => {
      setImgUrl((prevUrl) => {
        if (prevUrl) URL.revokeObjectURL(prevUrl);
        return null;
      });
    };
  }, []);

  const widthPx = Math.round((slide.width || 720) * 1.3333 * (zoom / 100));
  const aspectRatio = (slide.height || 540) / (slide.width || 720);
  const scaleFactor = widthPx / (slide.width || 720);

  return (
    <div
      ref={containerRef}
      style={{
        width: `${widthPx}px`,
        maxWidth: zoom <= 100 ? '100%' : 'none',
        flexShrink: 0,
        margin: '0 auto',
        aspectRatio: `${1 / aspectRatio}`,
        background: '#ffffff',
        border: '1px solid var(--border-color)',
        borderRadius: 4,
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {imgUrl ? (
        <>
          <img
            src={imgUrl}
            alt={`Slide ${slide.index + 1}`}
            draggable={false}
            style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 3, userSelect: 'none', pointerEvents: 'none' }}
          />
          {textSpans.length > 0 && (
            <CraftTextOverlay
              spans={textSpans}
              pageWidthPx={widthPx}
              scaleFactor={scaleFactor}
            />
          )}
        </>
      ) : renderErr ? (
        <span style={{ fontSize: '0.78rem', color: '#ef4444', padding: 16 }}>{renderErr}</span>
      ) : (
        <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
          Rendering Slide {slide.index + 1}...
        </span>
      )}
    </div>
  );
};

export const PptxViewer: React.FC<PptxViewerProps> = ({ file }) => {
  const isDuplicateTab = Boolean(file.isDuplicate || (file.tabId && file.tabId.includes('_dup_')));
  const fileKey = file.fullPath || file.id;

  const [exactSlides, setExactSlides] = useState<PdfPageInfo[]>([]);
  const [fallbackResult, setFallbackResult] = useState<PPTXjsResult | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(() => {
    if (isDuplicateTab) return 100;
    const saved = getFileState(fileKey);
    return saved.zoom && saved.zoom >= 60 && saved.zoom <= 250 ? saved.zoom : 100;
  });
  const [printing, setPrinting] = useState<boolean>(false);
  const [isSlideshow, setIsSlideshow] = useState<boolean>(false);
  const [slideshowIdx, setSlideshowIdx] = useState<number>(0);
  const [slideshowImgUrl, setSlideshowImgUrl] = useState<string | null>(null);
  const [showSlideshowHud, setShowSlideshowHud] = useState<boolean>(true);

  const slideshowRef = useRef<HTMLDivElement>(null);
  const slideshowHudTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    setExactSlides([]);
    setFallbackResult(null);

    async function loadPptx() {
      const currentFile = fileRef.current;
      try {
        if (isTauriRuntime() && currentFile.fullPath) {
          const info = await inspectPptxSlidesCraft(currentFile.fullPath);
          if (isMounted) {
            setExactSlides(info.pages);
            setLoading(false);
          }
          return;
        }

        let arrayBuf: ArrayBuffer | null = currentFile.arrayBuffer || null;
        if (!arrayBuf && currentFile.fullPath && window.electronAPI?.readFileBuffer) {
          arrayBuf = await window.electronAPI.readFileBuffer(currentFile.fullPath);
        }
        if (!arrayBuf && currentFile.url) {
          const res = await fetch(currentFile.url);
          if (res.ok) arrayBuf = await res.arrayBuffer();
        }
        if (!arrayBuf) {
          if (isMounted) {
            setError('No PowerPoint presentation data available.');
            setLoading(false);
          }
          return;
        }

        const res = await renderPPTXjsToHtml(arrayBuf, {
          containerId: 'pptx-container',
          slideWidth: 960,
          slideHeight: 540,
        });
        if (isMounted) {
          setFallbackResult(res);
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          console.error('Failed to render PowerPoint presentation:', err);
          setError('Failed to render PowerPoint presentation.');
          setLoading(false);
        }
      }
    }

    loadPptx();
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

  usePinchZoom(scrollContainerRef, (factor) => {
    setZoom((z) => Math.min(250, Math.max(60, Math.round(z * factor))));
  }, true);

  const handleOpenExternal = async () => {
    if (file.fullPath && window.electronAPI?.openExternalFile) {
      await window.electronAPI.openExternalFile(file.fullPath);
    }
  };

  const handlePrint = async () => {
    if (printing) return;
    try {
      if (exactSlides.length > 0 && file.fullPath) {
        setPrinting(true);
        await printPngPages(file.name, exactSlides.length, (idx) =>
          renderPptxSlideCraft(file.fullPath!, idx, 2.0),
        );
        return;
      }
      if (fallbackResult && fallbackResult.slidesHtml.length > 0) {
        const slidesBody = fallbackResult.slidesHtml
          .map((html) => `<div class="slide-page">${html}</div>`)
          .join('');
        printHtmlDocument(
          file.name,
          slidesBody,
          `@page { margin: 0; } .slide-page { page-break-after: always; break-after: page; padding: 24px; } .slide-page:last-child { page-break-after: auto; break-after: auto; }`,
        );
      }
    } catch (err) {
      console.error('PPTX print failed:', err);
    } finally {
      setPrinting(false);
    }
  };

  const totalSlides = exactSlides.length || fallbackResult?.slideCount || 0;

  const startSlideshow = useCallback((startIdx = 0) => {
    if (totalSlides === 0) return;
    setSlideshowIdx(Math.max(0, Math.min(totalSlides - 1, startIdx)));
    setIsSlideshow(true);
    setShowSlideshowHud(true);
    requestAnimationFrame(() => {
      slideshowRef.current?.requestFullscreen?.().catch(() => {});
    });
  }, [totalSlides]);

  const exitSlideshow = useCallback(() => {
    setIsSlideshow(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && isSlideshow) {
        setIsSlideshow(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isSlideshow]);

  // Render high-resolution slide image for active slideshow slide (and warm next slide)
  useEffect(() => {
    if (!isSlideshow || exactSlides.length === 0 || !file.fullPath) return;
    let cancelled = false;
    let createdUrl: string | null = null;

    renderPptxSlideCraft(file.fullPath, slideshowIdx, 3.0)
      .then((pngBytes) => {
        if (cancelled) return;
        const blob = new Blob([pngBytes.slice().buffer], { type: 'image/png' });
        createdUrl = URL.createObjectURL(blob);
        setSlideshowImgUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return createdUrl;
        });
      })
      .catch(() => {});

    // Pre-warm next slide
    if (slideshowIdx + 1 < exactSlides.length) {
      renderPptxSlideCraft(file.fullPath, slideshowIdx + 1, 3.0).catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [isSlideshow, slideshowIdx, exactSlides.length, file.fullPath]);

  useEffect(() => {
    if (!isSlideshow) {
      setSlideshowImgUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    }
  }, [isSlideshow]);

  useEffect(() => {
    if (!isSlideshow) return;
    const onSlideKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        exitSlideshow();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown' || e.key === 'Enter') {
        e.preventDefault();
        setSlideshowIdx((i) => Math.min(totalSlides - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'Backspace') {
        e.preventDefault();
        setSlideshowIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setSlideshowIdx(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setSlideshowIdx(Math.max(0, totalSlides - 1));
      }
    };
    window.addEventListener('keydown', onSlideKey);
    return () => window.removeEventListener('keydown', onSlideKey);
  }, [isSlideshow, totalSlides, exitSlideshow]);

  const handleSlideshowMouseMove = () => {
    setShowSlideshowHud(true);
    if (slideshowHudTimerRef.current) clearTimeout(slideshowHudTimerRef.current);
    slideshowHudTimerRef.current = setTimeout(() => {
      setShowSlideshowHud(false);
    }, 2400);
  };

  return (
    <div className="content-area" style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg-main)' }}>
      {/* Clean Top Bar */}
      <div className="editor-toolbar" style={{ padding: '7px 14px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Presentation size={17} style={{ color: '#f97316' }} />
          <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>{file.name}</span>
          {totalSlides > 0 && (
            <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: 999, background: 'rgba(249, 115, 22, 0.14)', color: '#fb923c', fontWeight: 700 }}>
              {totalSlides} {totalSlides === 1 ? 'Slide' : 'Slides'}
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
            <button className="btn-icon" style={{ width: 22, height: 22 }} onClick={() => setZoom((z) => Math.min(250, z + 15))} title="Zoom In">
              <ZoomIn size={13} />
            </button>
          </div>

          {totalSlides > 0 && (
            <button
              className="tool-btn"
              onClick={() => startSlideshow(0)}
              title="Start Fullscreen Slideshow"
              style={{ color: 'var(--text-primary)', fontWeight: 600 }}
            >
              <Play size={13} />
              <span>Slideshow</span>
            </button>
          )}

          <button className="tool-btn" onClick={handlePrint} disabled={printing} title={printing ? 'Preparing print...' : 'Print Presentation'}>
            <Printer size={14} />
          </button>

          {file.fullPath && window.electronAPI?.openExternalFile && (
            <button className="tool-btn" onClick={handleOpenExternal} title="Open in System PowerPoint App" style={{ color: '#fb923c' }}>
              <ExternalLink size={14} />
              <span>Open App</span>
            </button>
          )}
        </div>
      </div>

      {/* Full Presentation Continuous Canvas */}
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
            <Presentation size={48} style={{ marginBottom: 16, opacity: 0.4, color: '#f97316' }} />
            <h3 style={{ color: 'var(--text-main)', fontWeight: 700 }}>Rendering Presentation...</h3>
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', color: 'var(--accent-rose)', paddingTop: 100 }}>
            <p style={{ fontWeight: 700 }}>{error}</p>
          </div>
        ) : exactSlides.length > 0 && file.fullPath ? (
          exactSlides.map((slide) => (
            <DeckCraftSlideImage
              key={`${file.id}-exact-${slide.index}`}
              filePath={file.fullPath!}
              slide={slide}
              zoom={zoom}
            />
          ))
        ) : fallbackResult && fallbackResult.slidesHtml.length > 0 ? (
          fallbackResult.slidesHtml.map((html, idx) => (
            <div
              key={`${file.id}-fallback-${idx}`}
              style={{
                width: `${960 * (zoom / 100)}px`,
                maxWidth: zoom <= 100 ? '100%' : 'none',
                aspectRatio: '16 / 9',
                flexShrink: 0,
                margin: '0 auto',
                background: '#ffffff',
                color: '#0f172a',
                border: '1px solid var(--border-color)',
                borderRadius: 4,
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)',
                overflow: 'hidden',
                padding: 24,
              }}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ))
        ) : (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 100 }}>
            <p>No slides found in this presentation.</p>
          </div>
        )}
      </div>

      {/* Minimal Status Bar */}
      <div style={{ padding: '5px 14px', borderTop: '1px solid var(--border-color)', background: 'var(--bg-surface)', fontSize: '0.73rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span>{totalSlides > 0 ? `Slides 1–${totalSlides} of ${totalSlides}` : file.name}</span>
        <span style={{ color: 'var(--text-dim)' }}>{exactSlides.length > 0 ? 'DeckCraft Rust Renderer' : 'Browser Fallback'}</span>
      </div>

      {/* Fullscreen Slideshow Overlay */}
      {isSlideshow && (
        <div
          ref={slideshowRef}
          onMouseMove={handleSlideshowMouseMove}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / rect.width;
            if (relX < 0.25) {
              setSlideshowIdx((i) => Math.max(0, i - 1));
            } else {
              setSlideshowIdx((i) => Math.min(totalSlides - 1, i + 1));
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            background: '#000000',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            userSelect: 'none',
            cursor: showSlideshowHud ? 'pointer' : 'none',
          }}
        >
          {exactSlides.length > 0 ? (
            slideshowImgUrl ? (
              <img
                src={slideshowImgUrl}
                alt={`Slide ${slideshowIdx + 1}`}
                draggable={false}
                style={{
                  maxWidth: '100vw',
                  maxHeight: '100vh',
                  width: 'auto',
                  height: 'auto',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            ) : (
              <span style={{ color: '#a1a1aa', fontSize: '0.9rem' }}>
                Loading Slide {slideshowIdx + 1}...
              </span>
            )
          ) : fallbackResult?.slidesHtml[slideshowIdx] ? (
            <div
              style={{
                width: 'min(92vw, 1280px)',
                aspectRatio: '16 / 9',
                background: '#ffffff',
                color: '#0f172a',
                borderRadius: 6,
                padding: 32,
                overflow: 'hidden',
              }}
              dangerouslySetInnerHTML={{ __html: fallbackResult.slidesHtml[slideshowIdx] }}
            />
          ) : null}

          {/* Auto-hiding Minimalist Slideshow HUD */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              bottom: 20,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 12px',
              borderRadius: 999,
              background: 'rgba(24, 24, 27, 0.82)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              color: '#fafafa',
              opacity: showSlideshowHud ? 1 : 0,
              pointerEvents: showSlideshowHud ? 'auto' : 'none',
              transition: 'opacity 0.2s ease',
            }}
          >
            <button
              type="button"
              onClick={() => setSlideshowIdx((i) => Math.max(0, i - 1))}
              disabled={slideshowIdx <= 0}
              style={{ background: 'transparent', border: 'none', color: slideshowIdx <= 0 ? '#52525b' : '#fafafa', cursor: slideshowIdx <= 0 ? 'default' : 'pointer', padding: 4, display: 'flex', alignItems: 'center' }}
              title="Previous Slide (Left Arrow)"
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums', minWidth: 46, textAlign: 'center' }}>
              {slideshowIdx + 1} / {totalSlides}
            </span>
            <button
              type="button"
              onClick={() => setSlideshowIdx((i) => Math.min(totalSlides - 1, i + 1))}
              disabled={slideshowIdx >= totalSlides - 1}
              style={{ background: 'transparent', border: 'none', color: slideshowIdx >= totalSlides - 1 ? '#52525b' : '#fafafa', cursor: slideshowIdx >= totalSlides - 1 ? 'default' : 'pointer', padding: 4, display: 'flex', alignItems: 'center' }}
              title="Next Slide (Right Arrow / Space)"
            >
              <ChevronRight size={16} />
            </button>
            <div style={{ width: 1, height: 14, background: 'rgba(255, 255, 255, 0.16)', margin: '0 2px' }} />
            <button
              type="button"
              onClick={exitSlideshow}
              style={{ background: 'transparent', border: 'none', color: '#e4e4e7', cursor: 'pointer', padding: '4px 6px', display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.74rem', fontWeight: 600 }}
              title="Exit Slideshow (Esc)"
            >
              <Minimize2 size={14} />
              <span>Exit</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

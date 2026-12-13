import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { 
  FileText, 
  Printer, 
  ChevronLeft, 
  ChevronRight, 
  ZoomIn, 
  ZoomOut, 
  Search, 
  X, 
  ChevronUp, 
  ChevronDown,
  RotateCw,
  Bookmark,
  PanelLeft,
  Maximize2,
  ExternalLink,
  Sun,
  Moon,
  BookOpen
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { FileItem } from '../types';
import { getFileState, saveFileState, debouncedSaveFileState, getSaveStateSettings, type FileState } from '../utils/stateMemory';
import { isTauriRuntime, inspectPdfCraft, renderPdfPageCraft, getPdfPageTextCraft, searchPdfCraft, type PageTextSpanDto } from '../utils/craftViewers';
import { printPngPages } from '../utils/printDocument';
import { CraftTextOverlay } from './CraftTextOverlay';
import { usePinchZoom } from '../utils/usePinchZoom';

// Configure local bundled pdfjs worker (works 100% offline in Tauri)
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfViewerProps {
  file: FileItem;
}

interface PdfMatch {
  pageNumber: number;
  matchIndex: number;
  xPct?: number;
  yPct?: number;
  wPct?: number;
  hPct?: number;
  rotationDeg?: number;
}

interface PageDimensions {
  width: number;
  height: number;
  aspectRatio: number;
}

interface PdfPageTextLayerProps {
  filePath: string;
  pageNum: number;
  isVisible: boolean;
  pageWidthPx: number;
  scaleFactor: number;
}

const PdfPageTextLayer: React.FC<PdfPageTextLayerProps> = ({
  filePath,
  pageNum,
  isVisible,
  pageWidthPx,
  scaleFactor,
}) => {
  const [spans, setSpans] = useState<PageTextSpanDto[]>([]);

  useEffect(() => {
    if (!isVisible || !filePath) return;
    let cancelled = false;
    getPdfPageTextCraft(filePath, pageNum - 1)
      .then((res) => {
        if (!cancelled) setSpans(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [filePath, pageNum, isVisible]);

  if (spans.length === 0) return null;
  return (
    <CraftTextOverlay
      spans={spans}
      pageWidthPx={pageWidthPx}
      scaleFactor={scaleFactor}
    />
  );
};

export const PdfViewer: React.FC<PdfViewerProps> = ({ file }) => {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const isDuplicateTab = Boolean(file.isDuplicate || (file.tabId && file.tabId.includes('_dup_')));
  const fileKey = file.fullPath || file.id;

  const [pageNumber, setPageNumber] = useState<number>(1);
  const [inputPage, setInputPage] = useState<string>('1');
  const [numPages, setNumPages] = useState<number>(0);
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [readingMode, setReadingMode] = useState<'light' | 'dark' | 'sepia'>('light');
  const [rotation, setRotation] = useState<number>(0);
  const [showSidebar, setShowSidebar] = useState<boolean>(false);
  const [sidebarTab, setSidebarTab] = useState<'pages' | 'bookmarks'>('pages');
  const [bookmarks, setBookmarks] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(`notestack_pdf_bookmarks_${fileKey}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [useCraftPdf, setUseCraftPdf] = useState<boolean>(false);
  const [pdfTextReady, setPdfTextReady] = useState<boolean>(false);
  const [printing, setPrinting] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [pageDimensions, setPageDimensions] = useState<Map<number, PageDimensions>>(new Map());
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Virtual Windowing State: set of visible page numbers currently in/near viewport
  const [visiblePages, setVisiblePages] = useState<Set<number>>(new Set([1]));

  // Search State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<PdfMatch[]>([]);
  const [currentMatchIdx, setCurrentMatchIdx] = useState<number>(0);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const activeRenderTasksRef = useRef<Map<number, any>>(new Map());
  const renderedPagesRef = useRef<Set<number>>(new Set());

  const currentScrollTopRef = useRef<number>(0);
  const currentPageNumberRef = useRef<number>(1);
  const isRestoringRef = useRef<boolean>(true);

  // Load initial saved page state on file change
  useEffect(() => {
    pageRefs.current.clear();
    renderedPagesRef.current.clear();
    activeRenderTasksRef.current.forEach(task => task?.cancel?.());
    activeRenderTasksRef.current.clear();

    isRestoringRef.current = true;
    const saveSet = getSaveStateSettings();
    if (!isDuplicateTab && saveSet.pdfEnabled) {
      const saved = getFileState(fileKey);
      if (saved.pageNumber && saved.pageNumber > 0) {
        setPageNumber(saved.pageNumber);
        setInputPage(String(saved.pageNumber));
      } else {
        setPageNumber(1);
        setInputPage('1');
      }
      if (saved.scrollTop && containerRef.current) {
        containerRef.current.scrollTop = saved.scrollTop;
      }
    } else {
      setPageNumber(1);
      setInputPage('1');
      if (containerRef.current) {
        containerRef.current.scrollTop = 0;
      }
    }
    setSearchQuery('');
    setSearchResults([]);
    setCurrentMatchIdx(0);
  }, [fileKey, isDuplicateTab]);

  useEffect(() => {
    let url: string | null = null;
    if (file.fullPath) {
      const normalized = file.fullPath.replace(/\\/g, '/');
      url = `file:///${normalized}`;
    } else if (file.url) {
      url = file.url;
    } else if (file.arrayBuffer) {
      const blob = new Blob([file.arrayBuffer], { type: 'application/pdf' });
      url = URL.createObjectURL(blob);
    }

    setPdfUrl(url);
    return () => {
      if (url && url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    };
  }, [file]);

  // Load PDF Document & Extract Page Aspect Ratios for lightweight skeletons
  useEffect(() => {
    if (!pdfUrl && !(isTauriRuntime() && file.fullPath)) return;

    let isMounted = true;
    async function loadPdf() {
      try {
        setLoading(true);
        if (isTauriRuntime() && file.fullPath) {
          try {
            const info = await inspectPdfCraft(file.fullPath);
            if (!isMounted) return;
            setUseCraftPdf(true);
            setNumPages(info.pageCount);
            const dims = new Map<number, PageDimensions>();
            info.pages.forEach((p) => {
              const w = p.width || 595;
              const h = p.height || 842;
              dims.set(p.index + 1, { width: w, height: h, aspectRatio: h / w });
            });
            setPageDimensions(dims);
            setLoading(false);

            // Load pdf.js document in background for drag-select text layer & search
            setPdfTextReady(false);
            (async () => {
              try {
                let docTask: any = null;
                if (pdfUrl) {
                  docTask = pdfjsLib.getDocument({ url: pdfUrl });
                } else if (window.electronAPI?.readFileBuffer && file.fullPath) {
                  const buf = await window.electronAPI.readFileBuffer(file.fullPath);
                  if (buf && isMounted) {
                    docTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
                  }
                }
                if (docTask) {
                  const pdf = await docTask.promise;
                  if (isMounted) {
                    pdfDocRef.current = pdf;
                    setPdfTextReady(true);
                  }
                }
              } catch {}
            })();
            return;
          } catch (craftErr) {
            console.warn('PdfCraft hayro inspect failed, falling back to pdf.js:', craftErr);
            setUseCraftPdf(false);
          }
        }

        const loadingTask = pdfjsLib.getDocument({ url: pdfUrl! });
        const pdf = await loadingTask.promise;
        if (!isMounted) return;

        pdfDocRef.current = pdf;
        setPdfTextReady(true);
        setNumPages(pdf.numPages);

        // Pre-fetch aspect ratios for first few pages to set placeholders
        const dims = new Map<number, PageDimensions>();
        for (let i = 1; i <= Math.min(10, pdf.numPages); i++) {
          try {
            const firstPage = await pdf.getPage(i);
            const vp = firstPage.getViewport({ scale: 1.0 });
            dims.set(i, { width: vp.width, height: vp.height, aspectRatio: vp.height / vp.width });
          } catch (e) {
            dims.set(i, { width: 595, height: 842, aspectRatio: 842 / 595 });
          }
        }
        if (isMounted) {
          setPageDimensions(dims);
          setLoading(false);
        }
      } catch (err) {
        console.error('Failed to load PDF:', err);
        if (isMounted) setLoading(false);
      }
    }

    loadPdf();

    return () => {
      isMounted = false;
    };
  }, [pdfUrl]);

  // Virtual Windowing IntersectionObserver
  useEffect(() => {
    if (loading || numPages === 0 || !containerRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        setVisiblePages((prev) => {
          const next = new Set(prev);
          entries.forEach((entry) => {
            const pNum = Number(entry.target.getAttribute('data-page-num'));
            if (!pNum) return;
            if (entry.isIntersecting) {
              // Include active page and 1 neighbor buffer page (pNum - 1, pNum, pNum + 1)
              next.add(pNum);
              if (pNum > 1) next.add(pNum - 1);
              if (pNum < numPages) next.add(pNum + 1);
            }
          });
          return next;
        });
      },
      {
        root: containerRef.current,
        rootMargin: '300px 0px 300px 0px', // Lightweight 300px buffer above & below viewport
        threshold: 0.01,
      }
    );

    pageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
    };
  }, [loading, numPages]);

  const attachPdfTextLayer = useCallback(async (wrapper: HTMLElement, pageNum: number, targetWidth: number) => {
    const pdf = pdfDocRef.current;
    if (!pdf) return;
    try {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.0 });
      const textContent = await page.getTextContent();

      const existing = wrapper.querySelector('.craft-text-layer');
      if (existing) existing.remove();

      const textLayer = document.createElement('div');
      textLayer.className = 'craft-text-layer';
      const scaleRatio = targetWidth / (viewport.width || 595);

      const pendingScale: Array<{ el: HTMLSpanElement; targetPx: number; angle: number }> = [];

      for (const rawItem of textContent.items as any[]) {
        const str: string = rawItem?.str || '';
        if (!str) continue;
        const tx = pdfjsLib.Util.transform(viewport.transform, rawItem.transform);
        const fontHeight = Math.hypot(tx[2], tx[3]) || rawItem.height || 10;
        const x = tx[4];
        const y = tx[5] - fontHeight * 0.85;
        const angle = Math.atan2(tx[1], tx[0]);

        const span = document.createElement('span');
        span.className = 'craft-text-span';
        span.textContent = str;
        span.style.left = `${(x / viewport.width) * 100}%`;
        span.style.top = `${(y / viewport.height) * 100}%`;
        span.style.fontSize = `${Math.max(4, fontHeight * scaleRatio)}px`;
        if (Math.abs(angle) > 0.01) {
          span.style.transform = `rotate(${angle}rad)`;
        }
        textLayer.appendChild(span);
        if (rawItem.width > 0) {
          pendingScale.push({ el: span, targetPx: rawItem.width * scaleRatio, angle });
        }
      }

      wrapper.appendChild(textLayer);

      for (const item of pendingScale) {
        const naturalW = item.el.getBoundingClientRect().width;
        if (naturalW > 1 && item.targetPx > 1) {
          const sx = Math.max(0.3, Math.min(3.0, item.targetPx / naturalW));
          const rot = Math.abs(item.angle) > 0.01 ? `rotate(${item.angle}rad) ` : '';
          item.el.style.transform = `${rot}scaleX(${sx})`;
        }
      }
    } catch {}
  }, []);

  // Render Page Canvas asynchronously only when in visiblePages window
  const renderPageCanvas = useCallback(async (pageNum: number) => {
    const wrapper = pageRefs.current.get(pageNum);
    if (!wrapper) return;
    const host = (wrapper.querySelector('.pdf-canvas-host') as HTMLElement) || wrapper;

    if (useCraftPdf && file.fullPath) {
      wrapper.setAttribute('data-rendered', 'true');
      try {
        const dim = pageDimensions.get(pageNum) || { width: 595, height: 842, aspectRatio: 842 / 595 };
        const pixelRatio = Math.min(2, window.devicePixelRatio || 1.25);
        const targetWidth = 780 * zoomScale * pixelRatio;
        const baseScale = Math.min(6.0, Math.max(1.2, targetWidth / (dim.width || 595)));
        const pngBytes = await renderPdfPageCraft(
          file.fullPath,
          pageNum - 1,
          baseScale,
          readingMode === 'dark',
          readingMode,
        );
        const blob = new Blob([pngBytes.slice().buffer], { type: 'image/png' });
        const imgUrl = URL.createObjectURL(blob);
        const img = document.createElement('img');
        img.src = imgUrl;
        img.alt = `Page ${pageNum}`;
        img.draggable = false;
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'contain';
        img.style.display = 'block';
        img.style.userSelect = 'none';
        img.style.pointerEvents = 'none';
        img.style.borderRadius = 'var(--radius-md)';
        img.style.boxShadow = '0 8px 30px rgba(0,0,0,0.35)';
        img.onload = () => URL.revokeObjectURL(imgUrl);
        host.innerHTML = '';
        host.appendChild(img);
        renderedPagesRef.current.add(pageNum);
      } catch (err) {
        wrapper.removeAttribute('data-rendered');
        console.error(`PdfCraft render error on page ${pageNum}:`, err);
      }
      return;
    }

    if (!pdfDocRef.current) return;

    // Cancel existing render task for this page if any
    if (activeRenderTasksRef.current.has(pageNum)) {
      activeRenderTasksRef.current.get(pageNum)?.cancel?.();
      activeRenderTasksRef.current.delete(pageNum);
    }

    try {
      const page = await pdfDocRef.current.getPage(pageNum);
      const unscaledViewport = page.getViewport({ scale: 1.0 });
      const targetWidth = 780 * zoomScale;
      const calcScale = targetWidth / (unscaledViewport.width || 595);
      const pixelRatio = Math.min(1.5, window.devicePixelRatio || 1.25);
      const viewport = page.getViewport({ scale: calcScale * pixelRatio });

      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) return;

      canvas.height = viewport.height;
      canvas.width = viewport.width;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.objectFit = 'contain';
      canvas.style.display = 'block';
      canvas.style.pointerEvents = 'none';
      canvas.style.borderRadius = 'var(--radius-md)';
      canvas.style.boxShadow = '0 8px 30px rgba(0,0,0,0.35)';

      host.innerHTML = '';
      host.appendChild(canvas);
      wrapper.setAttribute('data-rendered', 'true');
      if (!useCraftPdf) {
        await attachPdfTextLayer(wrapper, pageNum, targetWidth);
      }

      const renderTask = page.render({
        canvasContext: context,
        viewport: viewport,
        canvas: canvas,
      } as any);

      activeRenderTasksRef.current.set(pageNum, renderTask);
      await renderTask.promise;
      activeRenderTasksRef.current.delete(pageNum);
      renderedPagesRef.current.add(pageNum);
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.error(`Error rendering page ${pageNum}:`, err);
      }
    }
  }, [zoomScale, useCraftPdf, readingMode, file.fullPath, pageDimensions, attachPdfTextLayer]);

  // Attach text layer to already-rendered pages once background pdf.js text extraction is ready
  useEffect(() => {
    if (!pdfTextReady) return;
    visiblePages.forEach((pNum) => {
      const wrapper = pageRefs.current.get(pNum);
      if (wrapper && wrapper.getAttribute('data-rendered') === 'true' && !wrapper.querySelector('.craft-text-layer')) {
        attachPdfTextLayer(wrapper, pNum, 780 * zoomScale);
      }
    });
  }, [pdfTextReady, visiblePages, zoomScale, attachPdfTextLayer]);

  // Re-render visible pages cleanly at higher resolution whenever zoomScale changes
  useEffect(() => {
    renderedPagesRef.current.clear();
    pageRefs.current.forEach((w) => w.removeAttribute('data-rendered'));
  }, [zoomScale]);

  // Trigger render when visiblePages or zoomScale changes (debounced 100ms to keep rapid zoom smooth)
  useEffect(() => {
    if (!loading && (pdfDocRef.current || useCraftPdf)) {
      const timer = setTimeout(() => {
        visiblePages.forEach((pNum) => {
          const wrapper = pageRefs.current.get(pNum);
          if (wrapper && wrapper.getAttribute('data-rendered') !== 'true') {
            renderPageCanvas(pNum);
          }
        });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [loading, visiblePages, renderPageCanvas, useCraftPdf, zoomScale]);

  // PDF Text Search Engine (Pure-Rust hayro search in Tauri + pdf.js fallback)
  useEffect(() => {
    if (!searchQuery.trim() || numPages === 0 || (!useCraftPdf && !pdfDocRef.current)) {
      setSearchResults([]);
      setCurrentMatchIdx(0);
      setIsSearching(false);
      return;
    }

    let isCancelled = false;
    setIsSearching(true);

    const searchTimer = setTimeout(async () => {
      const query = searchQuery.trim();
      const matches: PdfMatch[] = [];

      try {
        if (useCraftPdf && file.fullPath) {
          const craftMatches = await searchPdfCraft(file.fullPath, query);
          if (!isCancelled) {
            setSearchResults(craftMatches);
            setCurrentMatchIdx(0);
            setIsSearching(false);
            if (craftMatches.length > 0) {
              handlePageJump(craftMatches[0].pageNumber);
            }
          }
          return;
        }

        const pdf = pdfDocRef.current;
        if (!pdf) return;
        const qLower = query.toLowerCase();

        for (let pNum = 1; pNum <= pdf.numPages; pNum++) {
          if (isCancelled) break;
          const page = await pdf.getPage(pNum);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item: any) => item.str || '').join(' ').toLowerCase();

          let pos = 0;
          let matchIndex = 0;
          while ((pos = pageText.indexOf(qLower, pos)) !== -1) {
            matches.push({ pageNumber: pNum, matchIndex: matchIndex++ });
            pos += qLower.length;
          }
        }

        if (!isCancelled) {
          setSearchResults(matches);
          setCurrentMatchIdx(0);
          setIsSearching(false);

          if (matches.length > 0) {
            handlePageJump(matches[0].pageNumber);
          }
        }
      } catch (err) {
        console.error("PDF search error:", err);
        if (!isCancelled) setIsSearching(false);
      }
    }, 200);

    return () => {
      isCancelled = true;
      clearTimeout(searchTimer);
    };
  }, [searchQuery, numPages, useCraftPdf, file.fullPath]);

  const handleNextMatch = () => {
    if (searchResults.length === 0) return;
    const nextIdx = (currentMatchIdx + 1) % searchResults.length;
    setCurrentMatchIdx(nextIdx);
    handlePageJump(searchResults[nextIdx].pageNumber);
  };

  const handlePrevMatch = () => {
    if (searchResults.length === 0) return;
    const prevIdx = (currentMatchIdx - 1 + searchResults.length) % searchResults.length;
    setCurrentMatchIdx(prevIdx);
    handlePageJump(searchResults[prevIdx].pageNumber);
  };

  // Jump to saved page position
  useLayoutEffect(() => {
    if (!loading && numPages > 0 && containerRef.current) {
      const saved: FileState = isDuplicateTab ? {} : getFileState(fileKey);
      const targetPage = saved.pageNumber || 1;
      const savedScrollTop = saved.scrollTop;

      const performJump = () => {
        if (!containerRef.current) return;
        if (targetPage > 1) {
          const targetEl = pageRefs.current.get(targetPage);
          if (targetEl) {
            const offset = Math.max(0, targetEl.offsetTop - containerRef.current.offsetTop - 10);
            containerRef.current.scrollTop = offset;
          }
        } else if (savedScrollTop && savedScrollTop > 0) {
          containerRef.current.scrollTop = savedScrollTop;
        }

        setTimeout(() => {
          isRestoringRef.current = false;
        }, 300);
      };

      performJump();
      requestAnimationFrame(performJump);
    }
  }, [loading, numPages, fileKey, isDuplicateTab]);

  useEffect(() => {
    return () => {
      if (!isDuplicateTab && !isRestoringRef.current) {
        const finalScroll = containerRef.current ? containerRef.current.scrollTop : currentScrollTopRef.current;
        const finalPage = currentPageNumberRef.current || pageNumber;
        if (finalScroll >= 0) {
          saveFileState(fileKey, { 
            scrollTop: finalScroll, 
            pageNumber: finalPage 
          });
        }
      }
    };
  }, [fileKey, pageNumber, isDuplicateTab]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    if (isRestoringRef.current) return;

    let activePage = pageNumber;
    let minDistance = Infinity;

    pageRefs.current.forEach((el, pNum) => {
      if (el && containerRef.current) {
        const elOffset = el.offsetTop - containerRef.current.offsetTop;
        const dist = Math.abs(elOffset - scrollTop);
        if (dist < minDistance) {
          minDistance = dist;
          activePage = pNum;
        }
      }
    });

    if (activePage !== pageNumber) {
      setPageNumber(activePage);
      setInputPage(String(activePage));
    }

    currentScrollTopRef.current = scrollTop;
    currentPageNumberRef.current = activePage;

    const saveSet = getSaveStateSettings();
    if (saveSet.strategy !== 'on_close_only' && !isDuplicateTab) {
      debouncedSaveFileState(fileKey, { scrollTop, pageNumber: activePage });
    }
  };

  const handlePageJump = (targetPage: number) => {
    const valid = Math.min(Math.max(1, targetPage), numPages || 999);
    setPageNumber(valid);
    setInputPage(String(valid));
    currentPageNumberRef.current = valid;

    // Ensure page is added to visiblePages
    setVisiblePages(prev => new Set([...prev, valid, Math.max(1, valid - 1), Math.min(numPages, valid + 1)]));

    const wrapper = pageRefs.current.get(valid);
    if (wrapper && containerRef.current) {
      const targetScroll = wrapper.offsetTop - containerRef.current.offsetTop - 10;
      containerRef.current.scrollTop = targetScroll;
      currentScrollTopRef.current = targetScroll;
    }
  };

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(inputPage, 10);
    if (!isNaN(parsed)) {
      handlePageJump(parsed);
    }
  };

  const toggleBookmark = useCallback((pNum: number) => {
    setBookmarks((prev) => {
      const next = prev.includes(pNum)
        ? prev.filter((p) => p !== pNum)
        : [...prev, pNum].sort((a, b) => a - b);
      try {
        localStorage.setItem(`notestack_pdf_bookmarks_${fileKey}`, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, [fileKey]);

  const cycleReadingMode = useCallback(() => {
    renderedPagesRef.current.clear();
    pageRefs.current.forEach((w) => w.removeAttribute('data-rendered'));
    setReadingMode((m) => (m === 'light' ? 'dark' : m === 'dark' ? 'sepia' : 'light'));
  }, []);

  const handleRotate = useCallback(() => {
    setRotation((r) => (r + 90) % 360);
  }, []);

  const handleFitWidth = useCallback(() => {
    if (!containerRef.current) {
      setZoomScale(1.0);
      return;
    }
    const availWidth = Math.max(320, containerRef.current.clientWidth - 48);
    const idealScale = parseFloat(Math.min(3.0, Math.max(0.5, availWidth / 780)).toFixed(2));
    setZoomScale(idealScale);
  }, []);

  const handleOpenExternal = async () => {
    if (file.fullPath && window.electronAPI?.openExternalFile) {
      await window.electronAPI.openExternalFile(file.fullPath);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (isInput) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        handlePageJump(pageNumber + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        handlePageJump(pageNumber - 1);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoomScale((z) => Math.min(3.0, parseFloat((z + 0.15).toFixed(2))));
      } else if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        setZoomScale((z) => Math.max(0.5, parseFloat((z - 0.15).toFixed(2))));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pageNumber]);

  usePinchZoom(containerRef, (factor) => {
    setZoomScale((z) => Math.min(3.0, Math.max(0.5, parseFloat((z * factor).toFixed(3)))));
  }, true);

  const handlePrint = async () => {
    if (printing) return;
    try {
      if (useCraftPdf && file.fullPath && numPages > 0) {
        setPrinting(true);
        await printPngPages(file.name, numPages, (idx) =>
          renderPdfPageCraft(file.fullPath!, idx, 2.0, false, 'light'),
        );
        return;
      }

      let printUrl = pdfUrl && pdfUrl.startsWith('blob:') ? pdfUrl : null;
      let createdBlobUrl: string | null = null;
      if (!printUrl && file.arrayBuffer) {
        createdBlobUrl = URL.createObjectURL(new Blob([file.arrayBuffer], { type: 'application/pdf' }));
        printUrl = createdBlobUrl;
      } else if (!printUrl && file.fullPath && window.electronAPI?.readFileBuffer) {
        const buffer = await window.electronAPI.readFileBuffer(file.fullPath);
        if (buffer) {
          createdBlobUrl = URL.createObjectURL(new Blob([buffer], { type: 'application/pdf' }));
          printUrl = createdBlobUrl;
        }
      }

      if (printUrl) {
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        iframe.src = printUrl;
        iframe.onload = () => {
          setTimeout(() => {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
            setTimeout(() => {
              if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
              if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
            }, 60000);
          }, 150);
        };
        document.body.appendChild(iframe);
        return;
      }
    } catch (err) {
      console.error('PDF print failed:', err);
    } finally {
      setPrinting(false);
    }
  };

  const isCurrentBookmarked = bookmarks.includes(pageNumber);

  return (
    <div className="content-area" style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg-main)' }}>
      {/* Toolbar */}
      <div className="editor-toolbar" style={{ padding: '8px 16px', background: 'var(--bg-surface)', gap: 10, flexWrap: 'wrap' }}>
        <button
          className={`tool-btn ${showSidebar ? 'active' : ''}`}
          onClick={() => setShowSidebar((s) => !s)}
          title="Toggle Pages & Bookmarks Sidebar"
          style={{ padding: '4px 8px' }}
        >
          <PanelLeft size={15} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--text-main)' }}>
          <FileText size={16} style={{ color: '#ef4444' }} />
          <span style={{ fontWeight: 700 }}>{file.name}</span>
        </div>

        {/* Page Jump Controls */}
        <form onSubmit={handlePageSubmit} style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 4 }}>
            <button 
              type="button"
              className="tool-btn" 
              onClick={() => handlePageJump(pageNumber - 1)} 
              disabled={pageNumber <= 1}
              title="Previous Page"
              style={{ padding: '4px 6px' }}
            >
              <ChevronLeft size={15} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              <span>Page:</span>
              <input
                type="text"
                className="search-input"
                style={{ width: 44, padding: '2px 6px', textAlign: 'center', fontSize: '0.8rem', fontWeight: 700 }}
                value={inputPage}
                onChange={e => setInputPage(e.target.value)}
                onBlur={handlePageSubmit}
              />
              {numPages > 0 && <span>/ {numPages}</span>}
            </div>

            <button 
              type="button"
              className="tool-btn" 
              onClick={() => handlePageJump(pageNumber + 1)} 
              disabled={numPages > 0 && pageNumber >= numPages}
              title="Next Page"
              style={{ padding: '4px 6px' }}
            >
              <ChevronRight size={15} />
            </button>
          </form>

        {/* Live Search */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', marginLeft: 4 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--text-dim)' }} />
            <input
              ref={searchInputRef}
              type="text"
              className="csv-search-input"
              style={{ paddingLeft: 30, paddingRight: searchQuery ? 80 : 26, width: 190, fontSize: '0.8rem' }}
              placeholder="Search PDF (Ctrl+F)..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (e.shiftKey) handlePrevMatch();
                  else handleNextMatch();
                } else if (e.key === 'Escape') {
                  setSearchQuery('');
                  searchInputRef.current?.blur();
                }
              }}
            />

            {searchQuery && (
              <div style={{ position: 'absolute', right: 6, display: 'flex', alignItems: 'center', gap: 3 }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 800, color: searchResults.length > 0 ? '#ef4444' : 'var(--text-muted)' }}>
                  {isSearching ? '...' : searchResults.length > 0 ? `${currentMatchIdx + 1}/${searchResults.length}` : '0/0'}
                </span>
                <button 
                  type="button" 
                  className="btn-icon" 
                  style={{ width: 18, height: 18 }} 
                  onClick={handlePrevMatch} 
                  disabled={searchResults.length === 0}
                  title="Previous Match"
                >
                  <ChevronUp size={12} />
                </button>
                <button 
                  type="button" 
                  className="btn-icon" 
                  style={{ width: 18, height: 18 }} 
                  onClick={handleNextMatch} 
                  disabled={searchResults.length === 0}
                  title="Next Match"
                >
                  <ChevronDown size={12} />
                </button>
                <X 
                  size={13} 
                  style={{ cursor: 'pointer', color: 'var(--text-dim)', marginLeft: 2 }} 
                  onClick={() => setSearchQuery('')} 
                />
              </div>
            )}
          </div>

        {/* Zoom, Rotation, Reading Colors, Bookmark Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 4 }}>
            <button className="btn-icon" style={{ width: 26, height: 26 }} onClick={() => setZoomScale(z => Math.max(0.5, parseFloat((z - 0.15).toFixed(2))))} title="Zoom Out (Ctrl+-)">
              <ZoomOut size={14} />
            </button>
            <span
              onClick={() => setZoomScale(1.0)}
              title="Click to reset zoom to 100%"
              style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)', minWidth: 44, textAlign: 'center', cursor: 'pointer' }}
            >
              {Math.round(zoomScale * 100)}%
            </span>
            <button className="btn-icon" style={{ width: 26, height: 26 }} onClick={() => setZoomScale(z => Math.min(3.0, parseFloat((z + 0.15).toFixed(2))))} title="Zoom In (Ctrl+=)">
              <ZoomIn size={14} />
            </button>
            <button className="tool-btn" onClick={handleFitWidth} title="Fit Page to Width" style={{ padding: '4px 7px' }}>
              <Maximize2 size={13} />
            </button>
            <button className="tool-btn" onClick={handleRotate} title={`Rotate 90° (Current: ${rotation}°)`} style={{ padding: '4px 7px' }}>
              <RotateCw size={13} />
            </button>
            <button
              className={`tool-btn ${isCurrentBookmarked ? 'active' : ''}`}
              onClick={() => toggleBookmark(pageNumber)}
              title={isCurrentBookmarked ? 'Remove Bookmark' : 'Bookmark Current Page'}
              style={{
                padding: '4px 7px',
                color: isCurrentBookmarked ? '#f59e0b' : undefined,
              }}
            >
              <Bookmark size={13} fill={isCurrentBookmarked ? '#f59e0b' : 'none'} />
            </button>
            {useCraftPdf && (
              <button
                className="tool-btn"
                onClick={cycleReadingMode}
                title="Cycle Reading Colors (Light / Dark / Sepia)"
                style={{
                  marginLeft: 2,
                  background: readingMode === 'dark' ? 'rgba(99, 102, 241, 0.2)' : readingMode === 'sepia' ? 'rgba(217, 119, 6, 0.18)' : undefined,
                  color: readingMode === 'dark' ? '#818cf8' : readingMode === 'sepia' ? '#f59e0b' : undefined,
                }}
              >
                {readingMode === 'dark' ? <Moon size={13} /> : readingMode === 'sepia' ? <BookOpen size={13} /> : <Sun size={13} />}
                <span style={{ textTransform: 'capitalize' }}>{readingMode}</span>
              </button>
            )}
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          {file.fullPath && window.electronAPI?.openExternalFile && (
            <button className="tool-btn" onClick={handleOpenExternal} title="Open in system PDF app">
              <ExternalLink size={14} />
              <span>External</span>
            </button>
          )}
          <button className="tool-btn" onClick={handlePrint} disabled={printing} title="Print PDF">
            <Printer size={15} />
            <span>{printing ? 'Preparing...' : 'Print'}</span>
          </button>
        </div>
      </div>

      {/* Main Viewport + Optional Sidebar */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: 'var(--bg-main)', display: 'flex' }}>
        {showSidebar && (
          <div
            style={{
              width: 220,
              borderRight: '1px solid var(--border-color)',
              background: 'var(--bg-surface)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)' }}>
              <button
                onClick={() => setSidebarTab('pages')}
                style={{
                  flex: 1,
                  padding: '8px 6px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  border: 'none',
                  cursor: 'pointer',
                  background: sidebarTab === 'pages' ? 'var(--bg-surface-elevated)' : 'transparent',
                  color: sidebarTab === 'pages' ? 'var(--text-main)' : 'var(--text-muted)',
                }}
              >
                Pages ({numPages})
              </button>
              <button
                onClick={() => setSidebarTab('bookmarks')}
                style={{
                  flex: 1,
                  padding: '8px 6px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  border: 'none',
                  cursor: 'pointer',
                  background: sidebarTab === 'bookmarks' ? 'var(--bg-surface-elevated)' : 'transparent',
                  color: sidebarTab === 'bookmarks' ? '#f59e0b' : 'var(--text-muted)',
                }}
              >
                Bookmarks ({bookmarks.length})
              </button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {sidebarTab === 'pages' ? (
                Array.from({ length: numPages }, (_, i) => i + 1).map((p) => {
                  const active = p === pageNumber;
                  const bookmarked = bookmarks.includes(p);
                  return (
                    <button
                      key={p}
                      onClick={() => handlePageJump(p)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 10px',
                        borderRadius: 6,
                        border: active ? '1px solid var(--accent-primary, #6366f1)' : '1px solid transparent',
                        background: active ? 'rgba(99, 102, 241, 0.14)' : 'transparent',
                        color: active ? 'var(--text-main)' : 'var(--text-muted)',
                        fontSize: '0.78rem',
                        fontWeight: active ? 700 : 500,
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span>Page {p}</span>
                      {bookmarked && <Bookmark size={12} color="#f59e0b" fill="#f59e0b" />}
                    </button>
                  );
                })
              ) : bookmarks.length === 0 ? (
                <div style={{ padding: 16, fontSize: '0.76rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                  No bookmarks yet. Click the bookmark icon in the toolbar to save a page.
                </div>
              ) : (
                bookmarks.map((p) => (
                  <div
                    key={p}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 10px',
                      borderRadius: 6,
                      background: p === pageNumber ? 'rgba(245, 158, 11, 0.14)' : 'transparent',
                    }}
                  >
                    <button
                      onClick={() => handlePageJump(p)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text-main)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        flex: 1,
                        textAlign: 'left',
                      }}
                    >
                      Page {p}
                    </button>
                    <X
                      size={13}
                      style={{ cursor: 'pointer', color: 'var(--text-muted)' }}
                      onClick={() => toggleBookmark(p)}
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        )}

          <div 
            ref={containerRef}
            className="pdf-viewport-scroll"
            onScroll={handleScroll}
            style={{ 
              flex: 1,
              height: '100%', 
              overflow: 'auto',
              padding: '28px 20px', 
              display: 'flex', 
              flexDirection: 'column', 
              gap: 20,
              boxSizing: 'border-box'
            }}
          >
            {loading ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 100, margin: '0 auto' }}>
                <FileText size={48} style={{ marginBottom: 16, opacity: 0.4, color: '#ef4444' }} />
                <h3 style={{ color: 'var(--text-main)', fontWeight: 700 }}>Initializing Virtualized PDF Engine...</h3>
              </div>
            ) : (
              Array.from({ length: numPages }, (_, i) => i + 1).map(pNum => {
                const isMatchPage = searchResults.some(m => m.pageNumber === pNum);
                const currentMatch = searchResults[currentMatchIdx];
                const isCurrentMatchPage = currentMatch?.pageNumber === pNum;
                const dim = pageDimensions.get(pNum) || pageDimensions.get(1) || { width: 595, height: 842, aspectRatio: 842 / 595 };
                const calcWidth = Math.round(780 * zoomScale);
                const calcHeight = Math.round(calcWidth * dim.aspectRatio);

                return (
                  <div 
                    key={`${file.id}-page-${pNum}`}
                    data-page-num={pNum}
                    ref={el => { if (el) pageRefs.current.set(pNum, el); }}
                    style={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      flexShrink: 0,
                      margin: '0 auto',
                      width: `${calcWidth}px`, 
                      height: `${calcHeight}px`,
                      border: isCurrentMatchPage ? '3px solid #f97316' : isMatchPage ? '2px solid rgba(249, 115, 22, 0.4)' : 'none',
                      borderRadius: 8,
                      position: 'relative',
                      background: 'rgba(255, 255, 255, 0.02)',
                      contain: 'content',
                      transform: `rotate(${rotation}deg) translateZ(0)`
                    }}
                  >
                    <div
                      className="pdf-canvas-host"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        pointerEvents: 'none',
                      }}
                    />
                    {useCraftPdf && file.fullPath && (
                      <PdfPageTextLayer
                        filePath={file.fullPath}
                        pageNum={pNum}
                        isVisible={visiblePages.has(pNum)}
                        pageWidthPx={calcWidth}
                        scaleFactor={calcWidth / (dim.width || 595)}
                      />
                    )}
                    {searchResults
                      .filter(m => m.pageNumber === pNum && m.xPct !== undefined && m.yPct !== undefined)
                      .map((m) => {
                        const isActiveMatch = currentMatch && currentMatch.pageNumber === m.pageNumber && currentMatch.matchIndex === m.matchIndex;
                        return (
                          <div
                            key={`hl-${pNum}-${m.matchIndex}`}
                            style={{
                              position: 'absolute',
                              left: `${m.xPct}%`,
                              top: `${m.yPct}%`,
                              width: `${m.wPct}%`,
                              height: `${m.hPct}%`,
                              transform: m.rotationDeg && Math.abs(m.rotationDeg) > 0.05 ? `rotate(${m.rotationDeg}deg)` : undefined,
                              transformOrigin: '0% 0%',
                              background: isActiveMatch ? 'rgba(249, 115, 22, 0.45)' : 'rgba(250, 204, 21, 0.34)',
                              outline: isActiveMatch ? '2px solid #f97316' : 'none',
                              borderRadius: 2,
                              pointerEvents: 'none',
                              zIndex: 2,
                            }}
                          />
                        );
                      })}
                    {!visiblePages.has(pNum) && (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: 'var(--text-dim)', fontSize: '0.8rem', fontWeight: 600 }}>
                        <span>PAGE {pNum}</span>
                      </div>
                    )}
                    {isMatchPage && (
                      <div 
                        style={{ 
                          position: 'absolute', 
                          top: -12, 
                          right: 16, 
                          background: isCurrentMatchPage ? '#f97316' : 'rgba(249, 115, 22, 0.8)', 
                          color: '#fff', 
                          fontSize: '0.68rem', 
                          fontWeight: 800, 
                          padding: '2px 8px', 
                          borderRadius: 4,
                          zIndex: 10
                        }}
                      >
                        MATCH (PAGE {pNum})
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
      </div>
    </div>
  );
};

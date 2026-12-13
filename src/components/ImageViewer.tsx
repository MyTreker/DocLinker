import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Maximize2,
  Minimize2,
  FlipHorizontal,
  FlipVertical,
  SlidersHorizontal,
  Info,
  Download,
  Printer,
  Grid,
  RotateCcw as ResetIcon,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  X
} from 'lucide-react';
import type { FileItem } from '../types';
import { getFileState, saveFileState, type FileState } from '../utils/stateMemory';
import { isTauriRuntime, decodeImageCraft, type ImageInfoDto } from '../utils/craftViewers';
import { collectFolderMediaFiles } from '../utils/fileSystem';
import { usePinchZoom } from '../utils/usePinchZoom';

interface ImageViewerProps {
  file: FileItem;
  allFiles?: FileItem[];
  isStandaloneLaunch?: boolean;
}

type BgMode = 'studio' | 'black' | 'checker';

interface Adjustments {
  brightness: number;
  contrast: number;
  saturate: number;
  grayscale: boolean;
  invert: boolean;
}

const DEFAULT_ADJUSTMENTS: Adjustments = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  grayscale: false,
  invert: false
};

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

export const ImageViewer: React.FC<ImageViewerProps> = ({ file, allFiles = [], isStandaloneLaunch = false }) => {
  const [currentImage, setCurrentImage] = useState<FileItem>(file);
  useEffect(() => {
    setCurrentImage(file);
  }, [file.id, file.fullPath]);

  const galleryImages = useMemo(
    () => collectFolderMediaFiles(allFiles, currentImage, 'image', isStandaloneLaunch),
    [allFiles, currentImage, isStandaloneLaunch]
  );

  const currentGalleryIdx = useMemo(() => {
    const idx = galleryImages.findIndex(
      (item) =>
        (currentImage.fullPath && item.fullPath === currentImage.fullPath) ||
        item.id === currentImage.id
    );
    return idx >= 0 ? idx : 0;
  }, [galleryImages, currentImage]);

  const goPrevImage = useCallback(() => {
    if (galleryImages.length <= 1) return;
    const nextIdx = (currentGalleryIdx - 1 + galleryImages.length) % galleryImages.length;
    setCurrentImage(galleryImages[nextIdx]);
  }, [galleryImages, currentGalleryIdx]);

  const goNextImage = useCallback(() => {
    if (galleryImages.length <= 1) return;
    const nextIdx = (currentGalleryIdx + 1) % galleryImages.length;
    setCurrentImage(galleryImages[nextIdx]);
  }, [galleryImages, currentGalleryIdx]);

  const isDuplicateTab = Boolean(file.isDuplicate || (file.tabId && file.tabId.includes('_dup_')));
  const fileKey = currentImage.fullPath || currentImage.id;

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [craftMeta, setCraftMeta] = useState<ImageInfoDto | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  // View transform state
  const [zoomMode, setZoomMode] = useState<'fit' | 'custom'>('fit');
  const [zoom, setZoom] = useState<number>(100);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Studio UI & inspection state
  const [bgMode, setBgMode] = useState<BgMode>('studio');
  const [showInspector, setShowInspector] = useState<boolean>(false);
  const [showAdjustments, setShowAdjustments] = useState<boolean>(false);
  const [adjustments, setAdjustments] = useState<Adjustments>(DEFAULT_ADJUSTMENTS);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isPanning, setIsPanning] = useState<boolean>(false);

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; panX: number; panY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    panX: 0,
    panY: 0
  });

  // Restore saved image zoom & rotation on load
  useLayoutEffect(() => {
    const saved: FileState = isDuplicateTab ? {} : getFileState(fileKey);
    if (saved.zoom && saved.zoom !== 100) {
      setZoomMode('custom');
      setZoom(saved.zoom);
    } else {
      setZoomMode('fit');
      setZoom(100);
    }
    setRotation(saved.rotation !== undefined ? saved.rotation : 0);
    setPan({ x: 0, y: 0 });
    setFlipH(false);
    setFlipV(false);
    setAdjustments(DEFAULT_ADJUSTMENTS);
  }, [currentImage.id, fileKey, isDuplicateTab]);

  // Load image source (PhotoCraft in Tauri or Blob/URL fallback)
  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    setCraftMeta(null);
    setNaturalSize({ w: 0, h: 0 });

    if (isTauriRuntime() && currentImage.fullPath) {
      decodeImageCraft(currentImage.fullPath)
        .then((info) => {
          if (!cancelled) {
            setCraftMeta(info);
            setNaturalSize({ w: info.width, h: info.height });
            setObjectUrl(info.pngDataUrl);
          }
        })
        .catch(() => {
          if (!cancelled) {
            if (currentImage.url) setObjectUrl(currentImage.url);
            else if (currentImage.arrayBuffer) {
              const blob = new Blob([currentImage.arrayBuffer], { type: `image/${currentImage.extension || 'png'}` });
              url = URL.createObjectURL(blob);
              setObjectUrl(url);
            }
          }
        });
    } else {
      if (currentImage.url) {
        url = currentImage.url;
      } else if (currentImage.arrayBuffer) {
        const blob = new Blob([currentImage.arrayBuffer], { type: `image/${currentImage.extension || 'png'}` });
        url = URL.createObjectURL(blob);
      }
      setObjectUrl(url);
    }

    return () => {
      cancelled = true;
      if (url && !currentImage.url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [currentImage]);

  // Observe stage size for accurate Fit-to-Screen scaling
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      setStageSize({ w: el.clientWidth, h: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute exact Fit scale (%) accounting for 90/270 rotation
  const fitZoom = useMemo(() => {
    if (!naturalSize.w || !naturalSize.h || !stageSize.w || !stageSize.h) return 100;
    const isRotatedSideways = Math.abs(rotation % 180) === 90;
    const imgW = isRotatedSideways ? naturalSize.h : naturalSize.w;
    const imgH = isRotatedSideways ? naturalSize.w : naturalSize.h;
    const pad = 48;
    const availW = Math.max(80, stageSize.w - pad);
    const availH = Math.max(80, stageSize.h - pad);
    const ratio = Math.min(availW / imgW, availH / imgH, 1);
    return Math.max(5, Math.round(ratio * 1000) / 10);
  }, [naturalSize, stageSize, rotation]);

  const effectiveZoom = zoomMode === 'fit' ? fitZoom : zoom;

  // Save zoom & rotation on unmount
  const zoomRef = useRef<number>(effectiveZoom);
  const rotationRef = useRef<number>(rotation);
  useEffect(() => {
    zoomRef.current = zoomMode === 'fit' ? 100 : zoom;
    rotationRef.current = rotation;
  }, [zoomMode, zoom, rotation, effectiveZoom]);

  useEffect(() => {
    return () => {
      if (!isDuplicateTab) {
        saveFileState(fileKey, { zoom: zoomRef.current, rotation: rotationRef.current });
      }
    };
  }, [fileKey, isDuplicateTab]);

  // Zoom actions
  const applyZoom = useCallback((nextZoom: number, anchorClientX?: number, anchorClientY?: number) => {
    const clamped = Math.max(5, Math.min(1600, Math.round(nextZoom * 10) / 10));
    const current = zoomMode === 'fit' ? fitZoom : zoom;

    if (anchorClientX !== undefined && anchorClientY !== undefined && stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      const cx = anchorClientX - (rect.left + rect.width / 2);
      const cy = anchorClientY - (rect.top + rect.height / 2);
      const scaleRatio = clamped / current;
      setPan((prev) => ({
        x: cx - (cx - prev.x) * scaleRatio,
        y: cy - (cy - prev.y) * scaleRatio
      }));
    }

    setZoomMode('custom');
    setZoom(clamped);
  }, [zoomMode, fitZoom, zoom]);

  const handleFit = useCallback(() => {
    setZoomMode('fit');
    setPan({ x: 0, y: 0 });
  }, []);

  const handleActualSize = useCallback(() => {
    setZoomMode('custom');
    setZoom(100);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleZoomIn = useCallback(() => {
    applyZoom((zoomMode === 'fit' ? fitZoom : zoom) * 1.25);
  }, [applyZoom, zoomMode, fitZoom, zoom]);

  const handleZoomOut = useCallback(() => {
    applyZoom((zoomMode === 'fit' ? fitZoom : zoom) / 1.25);
  }, [applyZoom, zoomMode, fitZoom, zoom]);

  const handleResetAll = useCallback(() => {
    setZoomMode('fit');
    setPan({ x: 0, y: 0 });
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setAdjustments(DEFAULT_ADJUSTMENTS);
  }, []);

  // Wheel & 2-finger trackpad/touch pinch zoom anchored at cursor
  usePinchZoom(stageRef, (factor, clientX, clientY) => {
    const current = zoomMode === 'fit' ? fitZoom : zoom;
    applyZoom(current * factor, clientX, clientY);
  }, false);

  // Pointer drag panning
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !objectUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y
    };
    setIsPanning(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.panX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.panY + (e.clientY - dragRef.current.startY)
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsPanning(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!objectUrl) return;
    if (zoomMode === 'fit') {
      applyZoom(100, e.clientX, e.clientY);
    } else {
      handleFit();
    }
  };

  // Keyboard shortcuts when viewer is focused or in fullscreen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (!rootRef.current || (!rootRef.current.contains(document.activeElement) && !isFullscreen)) return;

      if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === '-') {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        handleFit();
      } else if (e.key === '1') {
        e.preventDefault();
        handleActualSize();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setRotation((prev) => (e.shiftKey ? (prev - 90 + 360) % 360 : (prev + 90) % 360));
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        setShowInspector((prev) => !prev);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setIsFullscreen((prev) => !prev);
      } else if (e.key === 'ArrowLeft') {
        if (galleryImages.length > 1) {
          e.preventDefault();
          goPrevImage();
        }
      } else if (e.key === 'ArrowRight') {
        if (galleryImages.length > 1) {
          e.preventDefault();
          goNextImage();
        }
      } else if (e.key === 'Escape') {
        if (showAdjustments) setShowAdjustments(false);
        else if (isFullscreen) setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleZoomIn, handleZoomOut, handleFit, handleActualSize, isFullscreen, showAdjustments, galleryImages.length, goPrevImage, goNextImage]);

  const filterCss = useMemo(() => {
    const parts = [
      `brightness(${adjustments.brightness}%)`,
      `contrast(${adjustments.contrast}%)`,
      `saturate(${adjustments.saturate}%)`
    ];
    if (adjustments.grayscale) parts.push('grayscale(100%)');
    if (adjustments.invert) parts.push('invert(100%)');
    return parts.join(' ');
  }, [adjustments]);

  const hasAdjustments =
    adjustments.brightness !== 100 ||
    adjustments.contrast !== 100 ||
    adjustments.saturate !== 100 ||
    adjustments.grayscale ||
    adjustments.invert;

  // Export image with active transforms & filters
  const handleDownload = useCallback(() => {
    if (!objectUrl) return;
    const isTransformed = rotation !== 0 || flipH || flipV || hasAdjustments;
    if (!isTransformed) {
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = file.name || 'image.png';
      a.click();
      return;
    }

    const img = new Image();
    img.onload = () => {
      const sideways = Math.abs(rotation % 180) === 90;
      const cw = sideways ? img.naturalHeight : img.naturalWidth;
      const ch = sideways ? img.naturalWidth : img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.filter = filterCss;
      ctx.translate(cw / 2, ch / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = file.name.replace(/\.[^.]+$/, '') + '-edited.png';
      a.click();
    };
    img.src = objectUrl;
  }, [objectUrl, file.name, rotation, flipH, flipV, hasAdjustments, filterCss]);

  // Clean document print via hidden iframe
  const handlePrint = useCallback(() => {
    if (!objectUrl) return;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(`
      <!doctype html>
      <html>
        <head>
          <title>${file.name}</title>
          <style>
            @page { margin: 12mm; }
            body { margin: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #fff; }
            img { max-width: 100%; max-height: 100vh; object-fit: contain; filter: ${filterCss}; transform: rotate(${rotation}deg) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1}); }
          </style>
        </head>
        <body>
          <img src="${objectUrl}" onload="window.focus(); window.print();" />
        </body>
      </html>
    `);
    doc.close();
    setTimeout(() => {
      try {
        document.body.removeChild(iframe);
      } catch {}
    }, 3000);
  }, [objectUrl, file.name, filterCss, rotation, flipH, flipV]);

  const aspectStr = useMemo(() => {
    if (!naturalSize.w || !naturalSize.h) return '—';
    const d = gcd(naturalSize.w, naturalSize.h);
    const aw = naturalSize.w / d;
    const ah = naturalSize.h / d;
    if (aw <= 32 && ah <= 32) return `${aw}:${ah}`;
    return `${(naturalSize.w / naturalSize.h).toFixed(2)}:1`;
  }, [naturalSize]);

  const megapixels = useMemo(() => {
    if (!naturalSize.w || !naturalSize.h) return '—';
    return `${((naturalSize.w * naturalSize.h) / 1_000_000).toFixed(2)} MP`;
  }, [naturalSize]);

  const cycleBgMode = () => {
    setBgMode((prev) => (prev === 'studio' ? 'black' : prev === 'black' ? 'checker' : 'studio'));
  };

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      className={`photo-pro-root${bgMode === 'black' ? ' bg-black' : bgMode === 'checker' ? ' bg-checker' : ''}${isFullscreen ? ' is-fullscreen' : ''}`}
      style={{ outline: 'none' }}
    >
      <div className="photo-pro-main">
        {/* Top Floating HUD */}
        <div className="photo-pro-hud-top">
          <div className="photo-pro-badge">
            <ImageIcon size={13} style={{ color: 'var(--primary)' }} />
            <span style={{ maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {file.name}
            </span>
            {naturalSize.w > 0 && (
              <span className="photo-pro-badge-meta">
                {naturalSize.w}×{naturalSize.h}
              </span>
            )}
          </div>

          <div className="photo-pro-badge" style={{ padding: '3px 6px', gap: 2 }}>
            <button
              type="button"
              className={`photo-pro-btn${showInspector ? ' active' : ''}`}
              onClick={() => setShowInspector((prev) => !prev)}
              title="Image Info & Inspector (I)"
            >
              <Info size={14} />
            </button>
            <button
              type="button"
              className="photo-pro-btn"
              onClick={() => setIsFullscreen((prev) => !prev)}
              title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen (F)'}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>
        </div>

        {/* Interactive GPU Pan & Zoom Stage */}
        <div
          ref={stageRef}
          className={`photo-pro-stage${isPanning ? ' is-panning' : zoomMode === 'fit' ? ' is-fit' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={handleDoubleClick}
        >
          {objectUrl ? (
            <img
              src={objectUrl}
              alt={file.name}
              draggable={false}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth && img.naturalHeight) {
                  setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                }
              }}
              className={`photo-pro-img${effectiveZoom > 250 ? ' pixelated' : ''}`}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${effectiveZoom / 100}) rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
                transition: isPanning ? 'none' : 'transform 0.14s cubic-bezier(0.16, 1, 0.3, 1)',
                filter: filterCss
              }}
            />
          ) : (
            <div style={{ textAlign: 'center', color: 'var(--text-dim)' }}>
              <ImageIcon size={44} style={{ marginBottom: 10, opacity: 0.4 }} />
              <p style={{ fontSize: '0.85rem' }}>Loading image...</p>
            </div>
          )}
        </div>

        {/* Adjustments Popover */}
        {showAdjustments && (
          <div className="photo-pro-popover" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#e5e7eb' }}>Color Adjustments</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className="photo-pro-btn"
                  style={{ height: 24, fontSize: '0.7rem' }}
                  onClick={() => setAdjustments(DEFAULT_ADJUSTMENTS)}
                  title="Reset Adjustments"
                >
                  Reset
                </button>
                <button
                  type="button"
                  className="photo-pro-btn"
                  style={{ height: 24, minWidth: 24, padding: 0 }}
                  onClick={() => setShowAdjustments(false)}
                >
                  <X size={13} />
                </button>
              </div>
            </div>

            <label className="photo-pro-slider-row">
              <div className="photo-pro-slider-head">
                <span>Brightness</span>
                <span>{adjustments.brightness}%</span>
              </div>
              <input
                type="range"
                min={30}
                max={200}
                value={adjustments.brightness}
                onChange={(e) => setAdjustments((p) => ({ ...p, brightness: Number(e.target.value) }))}
              />
            </label>

            <label className="photo-pro-slider-row">
              <div className="photo-pro-slider-head">
                <span>Contrast</span>
                <span>{adjustments.contrast}%</span>
              </div>
              <input
                type="range"
                min={30}
                max={200}
                value={adjustments.contrast}
                onChange={(e) => setAdjustments((p) => ({ ...p, contrast: Number(e.target.value) }))}
              />
            </label>

            <label className="photo-pro-slider-row">
              <div className="photo-pro-slider-head">
                <span>Saturation</span>
                <span>{adjustments.saturate}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                value={adjustments.saturate}
                onChange={(e) => setAdjustments((p) => ({ ...p, saturate: Number(e.target.value) }))}
              />
            </label>

            <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
              <button
                type="button"
                className={`photo-pro-btn${adjustments.grayscale ? ' active' : ''}`}
                style={{ flex: 1, background: adjustments.grayscale ? undefined : 'rgba(255,255,255,0.05)' }}
                onClick={() => setAdjustments((p) => ({ ...p, grayscale: !p.grayscale }))}
              >
                B&amp;W
              </button>
              <button
                type="button"
                className={`photo-pro-btn${adjustments.invert ? ' active' : ''}`}
                style={{ flex: 1, background: adjustments.invert ? undefined : 'rgba(255,255,255,0.05)' }}
                onClick={() => setAdjustments((p) => ({ ...p, invert: !p.invert }))}
              >
                Invert
              </button>
            </div>
          </div>
        )}

        {/* Bottom Floating Control Pill */}
        <div className="photo-pro-toolbar">
          {galleryImages.length > 1 && (
            <>
              <button type="button" className="photo-pro-btn" onClick={goPrevImage} title="Previous Image (Left Arrow)">
                <ChevronLeft size={15} />
              </button>
              <span style={{ fontSize: '0.73rem', fontWeight: 600, color: '#d4d4d8', minWidth: 40, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
                {currentGalleryIdx + 1} / {galleryImages.length}
              </span>
              <button type="button" className="photo-pro-btn" onClick={goNextImage} title="Next Image (Right Arrow)">
                <ChevronRight size={15} />
              </button>
              <div className="photo-pro-sep" />
            </>
          )}
          <button type="button" className="photo-pro-btn" onClick={handleZoomOut} title="Zoom Out (-)">
            <ZoomOut size={15} />
          </button>
          <button
            type="button"
            className="photo-pro-zoom-label"
            onClick={() => (zoomMode === 'fit' ? handleActualSize() : handleFit())}
            title="Toggle Fit / 100%"
          >
            {Math.round(effectiveZoom)}%
          </button>
          <button type="button" className="photo-pro-btn" onClick={handleZoomIn} title="Zoom In (+)">
            <ZoomIn size={15} />
          </button>

          <div className="photo-pro-sep" />

          <button
            type="button"
            className={`photo-pro-btn${zoomMode === 'fit' ? ' active' : ''}`}
            onClick={handleFit}
            title="Fit to Screen (0)"
          >
            Fit
          </button>
          <button
            type="button"
            className={`photo-pro-btn${zoomMode === 'custom' && Math.round(effectiveZoom) === 100 ? ' active' : ''}`}
            onClick={handleActualSize}
            title="Actual Size 1:1 (1)"
          >
            1:1
          </button>

          <div className="photo-pro-sep" />

          <button
            type="button"
            className="photo-pro-btn"
            onClick={() => setRotation((prev) => (prev - 90 + 360) % 360)}
            title="Rotate Left 90° (Shift+R)"
          >
            <RotateCcw size={14} />
          </button>
          <button
            type="button"
            className="photo-pro-btn"
            onClick={() => setRotation((prev) => (prev + 90) % 360)}
            title="Rotate Right 90° (R)"
          >
            <RotateCw size={14} />
          </button>
          <button
            type="button"
            className={`photo-pro-btn${flipH ? ' active' : ''}`}
            onClick={() => setFlipH((p) => !p)}
            title="Flip Horizontal"
          >
            <FlipHorizontal size={14} />
          </button>
          <button
            type="button"
            className={`photo-pro-btn${flipV ? ' active' : ''}`}
            onClick={() => setFlipV((p) => !p)}
            title="Flip Vertical"
          >
            <FlipVertical size={14} />
          </button>

          <div className="photo-pro-sep" />

          <button
            type="button"
            className={`photo-pro-btn${bgMode !== 'studio' ? ' active' : ''}`}
            onClick={cycleBgMode}
            title={`Canvas Background: ${bgMode}`}
          >
            <Grid size={14} />
          </button>
          <button
            type="button"
            className={`photo-pro-btn${showAdjustments || hasAdjustments ? ' active' : ''}`}
            onClick={() => setShowAdjustments((p) => !p)}
            title="Color Adjustments"
          >
            <SlidersHorizontal size={14} />
          </button>
          <button
            type="button"
            className="photo-pro-btn"
            onClick={handleResetAll}
            title="Reset All Transforms & Adjustments"
          >
            <ResetIcon size={14} />
          </button>

          <div className="photo-pro-sep" />

          <button type="button" className="photo-pro-btn" onClick={handleDownload} title="Download / Export PNG">
            <Download size={14} />
          </button>
          <button type="button" className="photo-pro-btn" onClick={handlePrint} title="Print Photo">
            <Printer size={14} />
          </button>
        </div>
      </div>

      {/* Right Slide-in Inspector Drawer */}
      {showInspector && (
        <aside className="photo-pro-inspector">
          <div className="photo-pro-inspector-title">
            <span>Photo Inspector</span>
            <button
              type="button"
              className="photo-pro-btn"
              style={{ height: 24, minWidth: 24, padding: 0 }}
              onClick={() => setShowInspector(false)}
            >
              <X size={14} />
            </button>
          </div>

          {objectUrl && (
            <div className="photo-pro-nav-box">
              <img
                src={objectUrl}
                alt="Preview"
                style={{
                  transform: `rotate(${rotation}deg) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1})`,
                  filter: filterCss
                }}
              />
            </div>
          )}

          <div className="photo-pro-meta-grid">
            <span className="photo-pro-meta-k">File</span>
            <span className="photo-pro-meta-v">{currentImage.name}</span>

            <span className="photo-pro-meta-k">Format</span>
            <span className="photo-pro-meta-v">{(currentImage.extension || 'IMG').toUpperCase()}</span>

            <span className="photo-pro-meta-k">Dimensions</span>
            <span className="photo-pro-meta-v">
              {naturalSize.w ? `${naturalSize.w} × ${naturalSize.h}` : '—'}
            </span>

            <span className="photo-pro-meta-k">Resolution</span>
            <span className="photo-pro-meta-v">{megapixels}</span>

            <span className="photo-pro-meta-k">Aspect Ratio</span>
            <span className="photo-pro-meta-v">{aspectStr}</span>

            <span className="photo-pro-meta-k">Zoom</span>
            <span className="photo-pro-meta-v">{Math.round(effectiveZoom)}% ({zoomMode})</span>

            <span className="photo-pro-meta-k">Transform</span>
            <span className="photo-pro-meta-v">
              {rotation}°{flipH ? ' · FlipH' : ''}{flipV ? ' · FlipV' : ''}
            </span>

            {craftMeta && (
              <>
                <span className="photo-pro-meta-k">Color</span>
                <span className="photo-pro-meta-v">
                  {craftMeta.layout} · {craftMeta.sampleType}
                </span>
                <span className="photo-pro-meta-k">ICC Profile</span>
                <span className="photo-pro-meta-v">{craftMeta.hasIcc ? 'Embedded' : 'None'}</span>
              </>
            )}

            {currentImage.fullPath && (
              <>
                <span className="photo-pro-meta-k">Location</span>
                <span className="photo-pro-meta-v" style={{ fontSize: '0.68rem', color: '#9ca3af' }}>
                  {currentImage.fullPath}
                </span>
              </>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};

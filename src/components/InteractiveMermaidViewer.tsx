import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import mermaid from 'mermaid';
import { 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Minimize2, 
  RotateCcw, 
  Copy, 
  Check, 
  Eye, 
  Code
} from 'lucide-react';

export interface InteractiveMermaidViewerProps {
  code: string;
  theme?: 'dark' | 'light' | 'auto';
  className?: string;
}

export const InteractiveMermaidViewer: React.FC<InteractiveMermaidViewerProps> = ({
  code,
  theme = 'auto',
  className = ''
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgWrapperRef = useRef<HTMLDivElement>(null);
  
  // Render & View State
  const [svgContent, setSvgContent] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [showCodeView, setShowCodeView] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Transform State (Zoom & Pan)
  const [scale, setScale] = useState<number>(1);
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // UI State
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [svgBounds, setSvgBounds] = useState<{ width: number; height: number }>({ width: 800, height: 500 });

  // 1. Render Mermaid Diagram
  useEffect(() => {
    let isMounted = true;
    const uniqueId = `mermaid_interactive_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const isDarkTheme = document.body.getAttribute('data-theme')?.includes('dark') || 
                        document.body.classList.contains('dark') || 
                        window.matchMedia('(prefers-color-scheme: dark)').matches;

    const effectiveTheme = theme === 'auto' 
      ? (isDarkTheme ? 'dark' : 'default')
      : (theme === 'dark' ? 'dark' : 'default');

    try {
      mermaid.initialize({
        startOnLoad: false,
        theme: effectiveTheme,
        securityLevel: 'loose',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
        flowchart: { htmlLabels: true, curve: 'basis' }
      });
    } catch (e) {
      console.error('Mermaid initialization error:', e);
    }

    const renderDiagram = async () => {
      try {
        setRenderError(null);
        const { svg } = await mermaid.render(uniqueId, code.trim());
        if (isMounted) {
          setSvgContent(svg);
        }
      } catch (err: any) {
        if (isMounted) {
          setRenderError(err?.message || 'Failed to render Mermaid diagram.');
        }
      }
    };

    renderDiagram();

    return () => {
      isMounted = false;
    };
  }, [code, theme]);

  // Measure SVG natural bounding size after content updates
  useEffect(() => {
    if (svgWrapperRef.current && svgContent) {
      const svgEl = svgWrapperRef.current.querySelector('svg');
      if (svgEl) {
        const bbox = svgEl.getBBox ? svgEl.getBBox() : { width: 800, height: 500 };
        const width = Math.max(svgEl.clientWidth || bbox.width || 800, 300);
        const height = Math.max(svgEl.clientHeight || bbox.height || 500, 200);
        setSvgBounds({ width, height });
      }
    }
  }, [svgContent]);

  // Reset & Fit View calculation
  const resetView = useCallback(() => {
    if (!containerRef.current || !svgBounds.width) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
      return;
    }

    const containerRect = containerRef.current.getBoundingClientRect();
    const padding = 32;
    const availableWidth = containerRect.width - padding * 2;
    const availableHeight = containerRect.height - padding * 2;

    const scaleX = availableWidth / svgBounds.width;
    const scaleY = availableHeight / svgBounds.height;
    const fitScale = Math.min(Math.max(Math.min(scaleX, scaleY), 0.25), 1.5);

    const initialX = Math.max((containerRect.width - svgBounds.width * fitScale) / 2, 0);
    const initialY = Math.max((containerRect.height - svgBounds.height * fitScale) / 2, 0);

    setScale(fitScale);
    setPosition({ x: initialX, y: initialY });
  }, [svgBounds]);

  // Auto-fit on initial render or fullscreen toggle
  useEffect(() => {
    if (svgContent && !renderError) {
      const raf = requestAnimationFrame(resetView);
      const t = setTimeout(resetView, 50);
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(t);
      };
    }
  }, [svgContent, renderError, isFullscreen, resetView]);

  // 2. Zoom Handlers
  const handleZoom = useCallback((factor: number, centerX?: number, centerY?: number) => {
    setScale((prevScale) => {
      const newScale = Math.min(Math.max(prevScale * factor, 0.15), 6.0);
      
      if (centerX !== undefined && centerY !== undefined && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const mouseX = centerX - rect.left;
        const mouseY = centerY - rect.top;

        setPosition((prevPos) => ({
          x: mouseX - (mouseX - prevPos.x) * (newScale / prevScale),
          y: mouseY - (mouseY - prevPos.y) * (newScale / prevScale)
        }));
      }
      return newScale;
    });
  }, []);



  // 4. Pointer Drag Pan Handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return; // Primary left click only
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX - position.x, y: e.clientY - position.y };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
      } catch (err) {}
    }
  };

  // 5. Code Copy Utility
  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Main Render Content
  const renderViewerContent = (inModal: boolean = false) => (
    <div 
      className={`interactive-mermaid-card ${inModal ? 'in-modal' : ''} ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--bg-surface-elevated, rgba(15, 23, 42, 0.65))',
        border: '1px solid var(--border-color)',
        borderRadius: inModal ? 12 : 8,
        overflow: 'hidden',
        margin: inModal ? 0 : '16px 0',
        boxShadow: inModal ? '0 24px 60px rgba(0,0,0,0.6)' : 'none',
        width: inModal ? '92vw' : '100%',
        height: inModal ? '88vh' : 'auto',
        maxWidth: inModal ? 1400 : '100%',
        position: 'relative'
      }}
    >
      {/* Minimal Floating Controls Pill */}
      <div
        className="mermaid-toolbar"
        style={{
          position: 'absolute',
          top: 8,
          right: 8,
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          padding: '3px 5px',
          borderRadius: 7,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          boxShadow: '0 2px 10px rgba(0,0,0,0.18)',
          opacity: 0.85,
          userSelect: 'none'
        }}
      >
        {!showCodeView && (
          <>
            <button type="button" className="tool-btn" style={{ padding: 4, borderRadius: 5 }} onClick={() => handleZoom(0.8)} title="Zoom Out">
              <ZoomOut size={13} />
            </button>
            <button type="button" className="tool-btn" style={{ padding: 4, borderRadius: 5 }} onClick={resetView} title="Fit to Screen">
              <RotateCcw size={13} />
            </button>
            <button type="button" className="tool-btn" style={{ padding: 4, borderRadius: 5 }} onClick={() => handleZoom(1.25)} title="Zoom In">
              <ZoomIn size={13} />
            </button>
          </>
        )}
        <button
          type="button"
          className={`tool-btn ${showCodeView ? 'active' : ''}`}
          style={{ padding: 4, borderRadius: 5 }}
          onClick={() => setShowCodeView(!showCodeView)}
          title={showCodeView ? 'Show Diagram' : 'View Source'}
        >
          {showCodeView ? <Eye size={13} /> : <Code size={13} />}
        </button>
        <button type="button" className="tool-btn" style={{ padding: 4, borderRadius: 5 }} onClick={handleCopyCode} title="Copy Mermaid Code">
          {copied ? <Check size={13} style={{ color: '#10b981' }} /> : <Copy size={13} />}
        </button>
        <button type="button" className="tool-btn" style={{ padding: 4, borderRadius: 5 }} onClick={() => setIsFullscreen(!isFullscreen)} title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}>
          {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        </button>
      </div>

      {/* Main Canvas / Code View Body */}
      {showCodeView ? (
        <div style={{ padding: '14px 18px', background: 'transparent', maxHeight: inModal ? '88vh' : 420, overflowY: 'auto' }}>
          <pre style={{ margin: 0, fontFamily: 'var(--font-mono)', fontSize: '0.84rem', color: 'var(--text-main)', whiteSpace: 'pre-wrap' }}>
            <code>{code}</code>
          </pre>
        </div>
      ) : renderError ? (
        <div style={{ padding: 16, color: 'var(--accent-rose)', background: 'rgba(244, 63, 94, 0.08)', fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>Mermaid Syntax Error</div>
          <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{renderError}</pre>
        </div>
      ) : (
        <div 
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={resetView}
          style={{
            position: 'relative',
            width: '100%',
            height: inModal ? '88vh' : `${Math.min(Math.max(svgBounds.height + 32, 140), 620)}px`,
            overflow: 'hidden',
            cursor: isDragging ? 'grabbing' : 'grab',
            touchAction: 'none',
            background: 'transparent'
          }}
        >
          {/* Zoomable & Pannable Wrapper */}
          <div 
            ref={svgWrapperRef}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              willChange: 'transform',
              transform: `translate3d(${position.x}px, ${position.y}px, 0) scale(${scale})`,
              transformOrigin: '0 0',
              transition: isDragging ? 'none' : 'transform 0.08s ease-out'
            }}
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        </div>
      )}
    </div>
  );

  if (isFullscreen) {
    return createPortal(
      <div 
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999999,
          background: 'rgba(0, 0, 0, 0.45)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          animation: 'modalSlideIn 0.16s ease-out'
        }}
        onClick={() => setIsFullscreen(false)}
      >
        <div onClick={(e) => e.stopPropagation()} style={{ width: '88vw', maxWidth: 1260 }}>
          {renderViewerContent(true)}
        </div>
      </div>,
      document.body
    );
  }

  return renderViewerContent(false);
};

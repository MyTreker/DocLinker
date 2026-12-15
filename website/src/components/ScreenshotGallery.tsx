'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export type GalleryCategory = 'all' | 'markdown' | 'code' | 'docs' | 'media' | 'vault';

export interface GalleryItem {
  id: string;
  filename: string;
  title: string;
  caption: string;
  category: Exclude<GalleryCategory, 'all'>;
}

const CATEGORIES: { id: GalleryCategory; label: string; logo?: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'markdown', label: 'Markdown', logo: '/file-logos/md.png' },
  { id: 'code', label: 'Code & Jupyter', logo: '/file-logos/code.png' },
  { id: 'docs', label: 'Docs & Office', logo: '/file-logos/pdf.png' },
  { id: 'media', label: 'Media & YouTube', logo: '/file-logos/yt.png' },
  { id: 'vault', label: 'Vault & Graph', logo: '/nodirlogo.png' },
];

const ITEMS: GalleryItem[] = [
  {
    id: 'md-katex',
    filename: 'markdown-katex-math.png',
    title: 'KaTeX Math & Textbook Notes',
    caption: 'Offline LaTeX math, font scaling, Outline TOC, and Read Aloud',
    category: 'markdown',
  },
  {
    id: 'md-mermaid',
    filename: 'markdown-mermaid-diagram.png',
    title: 'Mermaid Diagrams in Markdown',
    caption: 'Interactive diagram cards rendered offline inside notes',
    category: 'markdown',
  },
  {
    id: 'mermaid-modal',
    filename: 'mermaid-fullscreen-modal.png',
    title: 'Fullscreen Mermaid Lightbox',
    caption: 'Pan and zoom modal for dense architecture and flowcharts',
    category: 'markdown',
  },
  {
    id: 'md-table',
    filename: 'markdown-table-preview.png',
    title: 'Tables, Outline & Live Stats',
    caption: 'Balanced reading typography with live word and line counts',
    category: 'markdown',
  },
  {
    id: 'md-code',
    filename: 'markdown-preview-code.png',
    title: 'Markdown Code Blocks',
    caption: 'Syntax-highlighted blocks with one-click copy',
    category: 'markdown',
  },
  {
    id: 'md-ascii',
    filename: 'markdown-preview-ascii.png',
    title: 'ASCII Diagrams & Preformatted Blocks',
    caption: 'Crisp monospace alignment for system and protocol diagrams',
    category: 'markdown',
  },
  {
    id: 'jupyter-plot',
    filename: 'jupyter-notebook-plot.png',
    title: 'Jupyter Notebook Plots (.ipynb)',
    caption: 'Persistent local Python kernel with inline matplotlib figures',
    category: 'code',
  },
  {
    id: 'jupyter-code',
    filename: 'jupyter-notebook-code.png',
    title: 'Jupyter Cells & Equations',
    caption: 'Structured Python cells and LaTeX markdown side-by-side',
    category: 'code',
  },
  {
    id: 'code-terminal',
    filename: 'code-editor-terminal.png',
    title: 'CodeMirror 6 & Shell Terminal',
    caption: 'One-click execution with an integrated desktop terminal',
    category: 'code',
  },
  {
    id: 'code-ide',
    filename: 'code-editor-ide.png',
    title: 'Multi-Language Code Editor',
    caption: 'Fast local editing with syntax highlighting and line numbers',
    category: 'code',
  },
  {
    id: 'text-editor',
    filename: 'text-editor-view.png',
    title: 'Plain Text & Config Editor',
    caption: 'Clean editing for .txt, .json, .yaml, and config files',
    category: 'code',
  },
  {
    id: 'pdf-split',
    filename: 'pdf-split-screen.png',
    title: '2-Pane Split Screen',
    caption: 'Cross-check textbook PDFs right beside your Markdown notes',
    category: 'docs',
  },
  {
    id: 'pdf-search',
    filename: 'pdf-search-highlights.png',
    title: 'Native Rust PDF Search',
    caption: 'High-DPI hayro rendering with highlighted multi-match search',
    category: 'docs',
  },
  {
    id: 'pdf-math',
    filename: 'pdf-math-notes.png',
    title: 'Technical PDF & Lecture Slides',
    caption: 'Crisp vector text and equation rendering for research papers',
    category: 'docs',
  },
  {
    id: 'pdf-select',
    filename: 'pdf-text-selection.png',
    title: 'PDF Text Selection',
    caption: 'Drag-to-copy text layer built directly into the Rust viewer',
    category: 'docs',
  },
  {
    id: 'docx-search',
    filename: 'docx-search-selection.png',
    title: 'Word (.docx) Viewer',
    caption: 'Native wordcraft page layout with search and text selection',
    category: 'docs',
  },
  {
    id: 'pptx-slide',
    filename: 'pptx-slide-viewer.png',
    title: 'PowerPoint (.pptx) & Slideshow',
    caption: 'Native deckcraft slide renderer with fullscreen presentation mode',
    category: 'docs',
  },
  {
    id: 'xlsx-inspector',
    filename: 'xlsx-cell-inspector.png',
    title: 'Excel (.xlsx) GridCraft Viewer',
    caption: 'Rust-parsed spreadsheet grid with formula and cell inspector',
    category: 'docs',
  },
  {
    id: 'csv-grid',
    filename: 'csv-grid-viewer.png',
    title: 'CSV Table Viewer',
    caption: 'Instant column filtering and tabular inspection for .csv files',
    category: 'docs',
  },
  {
    id: 'yt-playlist',
    filename: 'youtube-playlist-viewer.png',
    title: 'YouTube (.yt) Study Notes',
    caption: 'Lecture playlists with auto-advance and linked study notes',
    category: 'media',
  },
  {
    id: 'cd-audio',
    filename: 'cd-audio-player.png',
    title: 'CD Audio Player & Queue',
    caption: 'Album art extraction, Up Next sidebar, A-B loop, and sleep timer',
    category: 'media',
  },
  {
    id: 'cd-audio-alt',
    filename: 'cd-audio-player-2.png',
    title: 'Audio Playback Controls',
    caption: 'Speed control, shuffle, repeat, and Windows media integration',
    category: 'media',
  },
  {
    id: 'image-viewer',
    filename: 'image-viewer.png',
    title: 'Native Image Viewer',
    caption: 'Zoomable gallery with automatic subfolder navigation',
    category: 'media',
  },
  {
    id: 'vault-graph',
    filename: 'dashboard-graph.png',
    title: '2D Vault Knowledge Graph',
    caption: 'Pre-settled graph of folders, textbooks, and [[wiki-links]]',
    category: 'vault',
  },
  {
    id: 'vault-summary',
    filename: 'dashboard-summary.png',
    title: 'Executive Vault Summary',
    caption: 'File-type analytics, hub notes, storage metrics, and folder grid',
    category: 'vault',
  },
];

export default function ScreenshotGallery() {
  const [category, setCategory] = useState<GalleryCategory>('all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

  const filtered = useMemo(() => {
    if (category === 'all') return ITEMS;
    return ITEMS.filter((item) => item.category === category);
  }, [category]);

  const activeIndex = useMemo(
    () => (activeId ? filtered.findIndex((item) => item.id === activeId) : -1),
    [filtered, activeId]
  );

  const activeItem = activeIndex >= 0 ? filtered[activeIndex] : null;

  const stepLightbox = useCallback(
    (delta: number) => {
      if (filtered.length === 0 || activeIndex < 0) return;
      const next = (activeIndex + delta + filtered.length) % filtered.length;
      setActiveId(filtered[next].id);
    },
    [filtered, activeIndex]
  );

  useEffect(() => {
    if (!activeItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveId(null);
      if (e.key === 'ArrowRight') stepLightbox(1);
      if (e.key === 'ArrowLeft') stepLightbox(-1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeItem, stepLightbox]);

  return (
    <>
      <div className="gallery-filter-bar" role="tablist" aria-label="Filter screenshots by category">
        {CATEGORIES.map((cat) => {
          const count =
            cat.id === 'all' ? ITEMS.length : ITEMS.filter((i) => i.category === cat.id).length;
          const isActive = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setCategory(cat.id);
                setActiveId(null);
              }}
              className={`gallery-filter-btn ${isActive ? 'active' : ''}`}
            >
              {cat.logo && (
                <img
                  src={`${basePath}${cat.logo}`}
                  alt=""
                  className="gallery-filter-logo"
                  aria-hidden="true"
                />
              )}
              <span>{cat.label}</span>
              <span className="gallery-filter-count">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="gallery-minimal-grid">
        {filtered.map((item) => (
          <figure key={item.id} className="gallery-minimal-card">
            <button
              type="button"
              className="gallery-minimal-media"
              onClick={() => setActiveId(item.id)}
              aria-label={`Zoom ${item.title}`}
            >
              <img
                src={`${basePath}/screenshots/${item.filename}`}
                alt={item.title}
                loading="lazy"
              />
            </button>
            <figcaption className="gallery-minimal-caption">
              <h3>{item.title}</h3>
              <p>{item.caption}</p>
            </figcaption>
          </figure>
        ))}
      </div>

      {activeItem && (
        <div className="lightbox-backdrop" onClick={() => setActiveId(null)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="lightbox-close-btn"
              onClick={() => setActiveId(null)}
              aria-label="Close preview"
              title="Close (Esc)"
            >
              <X size={16} />
            </button>

            {filtered.length > 1 && (
              <>
                <button
                  type="button"
                  className="lightbox-nav-btn lightbox-nav-prev"
                  onClick={() => stepLightbox(-1)}
                  aria-label="Previous screenshot"
                  title="Previous (Left Arrow)"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className="lightbox-nav-btn lightbox-nav-next"
                  onClick={() => stepLightbox(1)}
                  aria-label="Next screenshot"
                  title="Next (Right Arrow)"
                >
                  <ChevronRight size={18} />
                </button>
              </>
            )}

            <img src={`${basePath}/screenshots/${activeItem.filename}`} alt={activeItem.title} />

            <div className="lightbox-minimal-caption">
              <span>{activeItem.title}</span>
              <span className="lightbox-minimal-index">
                {activeIndex + 1} / {filtered.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

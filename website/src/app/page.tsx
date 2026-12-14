import React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Code2,
  Columns2,
  Download,
  FileSpreadsheet,
  FolderSync,
  Github,
  Headphones,
  Network,
  Presentation,
  TerminalSquare,
} from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import ScreenshotFrame, { type ScreenshotSpec } from '@/components/ScreenshotFrame';
import HeroShowcase from '@/components/HeroShowcase';
import DocsSection from '@/components/DocsSection';

const HERO_SCREENSHOT: ScreenshotSpec = {
  id: 'hero',
  filename: 'dashboard-graph.png',
  title: 'noDir — 2D Vault Knowledge Graph & Workspace',
  description:
    'Interactive force-directed knowledge graph showing folders, notes, and cross-links across your entire local vault.',
};

const HERO_EXTRA_SCREENSHOTS: ScreenshotSpec[] = [
  {
    id: 'hero-image-viewer',
    filename: 'image-viewer.png',
    title: 'Native Image & Media Viewer',
    description: 'Clean zoomable image viewer with automatic subfolder gallery navigation.',
  },
  {
    id: 'hero-csv-grid',
    filename: 'csv-grid-viewer.png',
    title: 'CSV Grid Viewer & Filter',
    description: 'Fast Rust-parsed CSV table viewer with column inspection and export.',
  },
  {
    id: 'hero-mermaid-modal',
    filename: 'mermaid-fullscreen-modal.png',
    title: 'Fullscreen Mermaid Diagram Lightbox',
    description: 'Inspect complex architecture and sequence diagrams in an interactive pan/zoom modal.',
  },
  {
    id: 'hero-pdf-math',
    filename: 'pdf-math-notes.png',
    title: 'Technical PDF & Math Rendering',
    description: 'High-DPI Rust PDF rendering tailored for research papers and lecture notes.',
  },
  {
    id: 'hero-md-code',
    filename: 'markdown-preview-code.png',
    title: 'Markdown Code Blocks & Syntax Highlighting',
    description: 'Clean code blocks with copy buttons and balanced reading typography.',
  },
  {
    id: 'hero-md-katex',
    filename: 'markdown-katex-math.png',
    title: 'Markdown KaTeX Math & Equations',
    description:
      'Offline inline and display KaTeX equations with saved font scaling, Outline TOC, and Read Aloud.',
  },
];

const GALLERY_SCREENSHOTS: ScreenshotSpec[] = [
  {
    id: 'summary',
    filename: 'dashboard-summary.png',
    title: 'Executive Vault Summary & Analytics',
    description:
      'Live file-type distribution, storage metrics, recently modified files, starred quick access, and large-icon folder browser.',
  },
  {
    id: 'pdf-split',
    filename: 'pdf-split-screen.png',
    title: '2-Pane Split Screen & Native PDF Viewer',
    description:
      'Compare two PDFs or notes side-by-side with high-DPI Rust rendering, pinch-to-zoom, and independent pane toolbars.',
  },
  {
    id: 'pdf-search',
    filename: 'pdf-search-highlights.png',
    title: 'Full-Document PDF Search & Text Selection',
    description:
      'Pure-Rust hayro text layer with drag-to-copy selection and highlighted multi-match search navigation.',
  },
  {
    id: 'docx',
    filename: 'docx-search-selection.png',
    title: 'Word (.docx) Viewer with Search & Selection',
    description:
      'Native wordcraft page rendering with crisp zoom, drag-to-copy text selection, and highlighted search results.',
  },
  {
    id: 'pptx',
    filename: 'pptx-slide-viewer.png',
    title: 'PowerPoint (.pptx) Viewer & Slideshow Mode',
    description:
      'Native deckcraft slide renderer with selectable slide text and dedicated Fullscreen Slideshow presentation mode.',
  },
  {
    id: 'markdown-table',
    filename: 'markdown-table-preview.png',
    title: 'Markdown Notes, Tables & Live Stats',
    description:
      'GitHub-flavored Markdown rendering with Outline TOC, font size scaling, Read Aloud TTS, and word/line/char stats.',
  },
  {
    id: 'mermaid',
    filename: 'markdown-mermaid-diagram.png',
    title: 'Interactive Mermaid Diagrams & Math',
    description:
      'Built-in Mermaid diagram cards with pan/zoom lightbox and offline KaTeX math rendering inside Markdown.',
  },
  {
    id: 'jupyter',
    filename: 'jupyter-notebook-plot.png',
    title: 'Jupyter Notebooks (.ipynb) with Python Kernel',
    description:
      'Dark-themed code cells with persistent local Python execution, LaTeX equations, and inline matplotlib plots.',
  },
  {
    id: 'code-terminal',
    filename: 'code-editor-terminal.png',
    title: 'CodeMirror 6 Editor & Integrated Terminal',
    description:
      'Syntax-highlighted multi-language code editor with one-click Run and an integrated desktop shell terminal.',
  },
  {
    id: 'xlsx',
    filename: 'xlsx-cell-inspector.png',
    title: 'Excel & CSV GridCraft Rust Viewer',
    description:
      'Fast Rust-parsed .xlsx and .csv spreadsheet grid with live cell inspector, search filter, and CSV export.',
  },
  {
    id: 'audio',
    filename: 'cd-audio-player.png',
    title: 'Minimalist CD Audio Player',
    description:
      'Spinning album art extracted from ID3/FLAC tags, Up Next subfolder queue, shuffle, repeat, and speed controls.',
  },
  {
    id: 'youtube',
    filename: 'youtube-playlist-viewer.png',
    title: 'YouTube Notes & Playlist Drawer (.yt)',
    description:
      'Organize video lectures and full YouTube playlists in JSON .yt files with auto-advance and playback speed controls.',
  },
  {
    id: 'cd-audio-2',
    filename: 'cd-audio-player-2.png',
    title: 'CD Audio Player — Track Queue & Controls',
    description:
      'Clean audio playback interface with subfolder Up Next queue, repeat/shuffle, and speed controls.',
  },
  {
    id: 'code-ide',
    filename: 'code-editor-ide.png',
    title: 'CodeMirror 6 Multi-Language Editor',
    description:
      'Syntax-highlighted source editing with customizable themes, tab sizes, and word wrap.',
  },
  {
    id: 'csv-raw',
    filename: 'csv-raw-viewer.png',
    title: 'CSV Raw & Delimited View',
    description:
      'Inspect raw CSV text alongside structured spreadsheet parsing.',
  },
  {
    id: 'docx-viewer',
    filename: 'docx-viewer.png',
    title: 'Word Document (.docx) Reading View',
    description:
      'Crisp native wordcraft page layout for reports, assignments, and documentation.',
  },
  {
    id: 'jupyter-code',
    filename: 'jupyter-notebook-code.png',
    title: 'Jupyter Notebook Code & Equations',
    description:
      'Structured Python cells and LaTeX math equations rendered cleanly inside .ipynb files.',
  },
  {
    id: 'md-ascii',
    filename: 'markdown-preview-ascii.png',
    title: 'Markdown ASCII Diagrams & Notes',
    description:
      'Monospace-aligned ASCII blocks and technical notes rendered cleanly in Preview mode.',
  },
  {
    id: 'md-diagram',
    filename: 'markdown-preview-diagram.png',
    title: 'Markdown Embedded Diagrams',
    description:
      'Visual flowcharts and architecture diagrams embedded directly inside Markdown documents.',
  },
  {
    id: 'pdf-single',
    filename: 'pdf-single-page.png',
    title: 'PDF Single-Page Reading Mode',
    description:
      'Focused single-page PDF view powered by the pure-Rust hayro engine.',
  },
  {
    id: 'pdf-select',
    filename: 'pdf-text-selection.png',
    title: 'PDF Drag-to-Copy Text Selection',
    description:
      'Accurate text selection layer over Rust-rasterized PDF pages.',
  },
  {
    id: 'text-editor',
    filename: 'text-editor-view.png',
    title: 'Plain Text Editor View',
    description:
      'Fast, distraction-free editor for .txt logs, configs, and quick scratchpads.',
  },
  {
    id: 'xlsx-viewer',
    filename: 'xlsx-spreadsheet-viewer.png',
    title: 'Excel (.xlsx) Multi-Sheet Grid',
    description:
      'Fast Rust-parsed workbook viewer with sheet tabs and responsive theme-matched scrollbars.',
  },
];

const FEATURES = [
  {
    icon: <FolderSync size={19} />,
    title: 'Open Directory & OS Drag-and-Drop',
    description:
      'Browse any local folder with a unified 4-button toolbar, visible sort order (Name/Date/Type), and native drag-and-drop in and out of Windows Explorer.',
    exts: ['Drag In/Out', 'Spring Folders', 'Starred'],
  },
  {
    icon: <BookOpen size={19} />,
    title: 'Native PDF, Word & Excel Engines',
    description:
      'Built in Rust with hayro and wordcraft: high-DPI zoom, selectable/copyable text layers, full-document search with highlights, and interactive spreadsheet grids.',
    exts: ['.pdf', '.docx', '.xlsx', '.csv'],
  },
  {
    icon: <Presentation size={19} />,
    title: 'PowerPoint & Fullscreen Slideshow',
    description:
      'Native deckcraft slide viewer with crisp slide rendering, selectable slide text, and a dedicated Fullscreen Slideshow presentation mode.',
    exts: ['.pptx', '.ppt', '.ppsx', '.odp'],
  },
  {
    icon: <Code2 size={19} />,
    title: 'Markdown, CodeMirror & Terminal',
    description:
      'Preview/Split/Edit Markdown with KaTeX, Mermaid, Smart Outline TOC, saved font-size widening, and 100% offline Read Aloud (TTS) — plus CodeMirror 6 and an integrated terminal.',
    exts: ['.md', 'Read Aloud', '.py', '.rs'],
  },
  {
    icon: <TerminalSquare size={19} />,
    title: 'Jupyter Notebooks (.ipynb)',
    description:
      'Run Python cells locally with a persistent kernel, dark-themed code blocks, inline outputs, and clean structured error cards.',
    exts: ['.ipynb', 'Python Kernel', 'Outputs'],
  },
  {
    icon: <Network size={19} />,
    title: '2D Vault Graph, Summary & Explorer',
    description:
      'Explore folder hierarchy and [[wiki-links]] in a pre-settled 2D graph, inspect Summary analytics, and double-click any folder to browse files in a Large-Icon Explorer.',
    exts: ['2D Graph', 'Summary', 'Large Icons'],
  },
  {
    icon: <Headphones size={19} />,
    title: 'CD Audio, Video & YouTube Notes',
    description:
      'Spinning CD player with ID3/FLAC cover extraction, distraction-free fullscreen Video Player, Image/SVG viewers, and JSON .yt playlist notes with auto-advance.',
    exts: ['.mp3', '.mp4', '.yt', '.svg'],
  },
  {
    icon: <Columns2 size={19} />,
    title: 'Multi-Window Tabs & 2-Pane Split',
    description:
      'Drag tabs across windows like a browser, toggle 2-pane split screen (Ctrl+\\), zoom with 2-finger trackpad pinch, and scale the entire UI from 75% to 150%.',
    exts: ['2-Pane Split', 'Multi-Window', '4 Themes'],
  },
  {
    icon: <FileSpreadsheet size={19} />,
    title: 'Windows Explorer Integration',
    description:
      'Custom Explorer file-type icons, instant single-file launch with auto-imported subfolder media, external "Open with" handoff, and zero interference with saved vault tabs.',
    exts: ['Open With', 'Auto Media', 'NSIS Setup'],
  },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader active="home" />

      <main>
        {/* Hero */}
        <section className="hero">
          <div className="hero-glow" />
          <div className="container">
            <div className="hero-content">
              <div className="hero-kicker">v1.0.0 · Open-Source Desktop Workspace</div>

              <h1 className="hero-title">
                One local folder.{' '}
                <span className="hero-accent">Every file, native.</span>
              </h1>

              <p className="hero-subtitle">
                Notes, code, Jupyter notebooks, PDFs, Office docs, media, and a 2D vault graph —
                fast, offline, and stored on your own disk.
              </p>

              <div className="hero-cta">
                <a
                  href="https://github.com/tott1o/noDir/releases/latest"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary"
                >
                  <Download size={16} />
                  <span>Download for Windows</span>
                </a>
                <Link href="/guide" className="btn btn-secondary">
                  <BookOpen size={16} />
                  <span>User Guide</span>
                </Link>
              </div>

              <div className="hero-meta">
                <span>Windows 10 / 11</span>
                <span>·</span>
                <span>~29.7 MB Installer</span>
                <span>·</span>
                <span>Tauri v2 + Rust</span>
              </div>
            </div>

            <div className="hero-preview-wrap">
              <HeroShowcase
                items={[
                  HERO_SCREENSHOT,
                  ...GALLERY_SCREENSHOTS.filter((item) => item.id !== 'youtube'),
                  ...HERO_EXTRA_SCREENSHOTS,
                ]}
              />
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="section">
          <div className="container">
            <div className="section-header">
              <div className="section-kicker">Everything Built In</div>
              <h2 className="section-title">One lightweight app for every file in your vault</h2>
              <p className="section-desc">
                Powered by native Rust document engines and a responsive React workspace so you never
                have to juggle five separate apps while studying or building.
              </p>
            </div>

            <div className="feature-grid">
              {FEATURES.map((f) => (
                <article key={f.title} className="feature-card">
                  <div className="feature-icon">{f.icon}</div>
                  <h3>{f.title}</h3>
                  <p>{f.description}</p>
                  <div className="ext-badges">
                    {f.exts.map((ext) => (
                      <span key={ext} className="ext-badge">
                        {ext}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Screenshot Gallery */}
        <section id="screenshots" className="section">
          <div className="container">
            <div className="section-header">
              <div className="section-kicker">Visual Tour</div>
              <h2 className="section-title">Inside noDir</h2>
              <p className="section-desc">
                Explore the native document viewers, split-screen editor, Jupyter kernel, media
                players, and 2D knowledge graph. Click any screenshot to zoom.
              </p>
            </div>

            <div className="gallery-grid">
              {[...GALLERY_SCREENSHOTS, ...HERO_EXTRA_SCREENSHOTS].map((spec) => (
                <ScreenshotFrame key={spec.id} spec={spec} />
              ))}
            </div>
          </div>
        </section>

        {/* Open Source Documentation */}
        <section id="docs" className="section">
          <div className="container">
            <div className="section-header">
              <div className="section-kicker">Open-Source Documentation</div>
              <h2 className="section-title">Install, build, and contribute</h2>
              <p className="section-desc">
                Everything you need to run noDir, compile the Rust + Tauri v2 desktop binary from
                source, and contribute new features.
              </p>
            </div>

            <DocsSection />
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

import React from 'react';
import Link from 'next/link';
import { BookOpen, Download } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import ScreenshotFrame, { type ScreenshotSpec } from '@/components/ScreenshotFrame';
import HeroShowcase, { type HeroScreenshotSpec } from '@/components/HeroShowcase';
import WorkflowDiagram from '@/components/WorkflowDiagram';
import DocsSection from '@/components/DocsSection';

const HERO_ITEMS: HeroScreenshotSpec[] = [
  {
    id: 'hero-md-katex',
    filename: 'markdown-katex-math.png',
    title: 'Markdown KaTeX Math & Textbook Notes',
    description:
      'Study AI-generated textbook notes with offline KaTeX equations, font scaling, Outline TOC, and Read Aloud.',
    categories: ['markdown', 'vault'],
  },
  {
    id: 'hero-md-mermaid',
    filename: 'markdown-mermaid-diagram.png',
    title: 'Interactive Mermaid Diagrams in Markdown',
    description: 'Built-in Mermaid diagram cards with pan/zoom lightbox and offline rendering.',
    categories: ['markdown'],
  },
  {
    id: 'hero-md-table',
    filename: 'markdown-table-preview.png',
    title: 'Markdown Notes, Tables & Smart Outline',
    description: 'Clean tables, saved font-size scaling, and live Outline navigation.',
    categories: ['markdown'],
  },
  {
    id: 'hero-md-code',
    filename: 'markdown-preview-code.png',
    title: 'Markdown Code Blocks & Syntax Highlighting',
    description: 'Clean code blocks with 1-click copy and balanced reading typography.',
    categories: ['markdown'],
  },
  {
    id: 'hero-mermaid-modal',
    filename: 'mermaid-fullscreen-modal.png',
    title: 'Fullscreen Mermaid Diagram Lightbox',
    description: 'Inspect complex diagrams in an interactive pan/zoom modal.',
    categories: ['markdown'],
  },
  {
    id: 'hero-code-terminal',
    filename: 'code-editor-terminal.png',
    title: 'CodeMirror 6 Editor & Integrated Terminal',
    description: 'Run code examples with live syntax highlighting and an integrated shell terminal.',
    categories: ['code'],
  },
  {
    id: 'hero-jupyter-plot',
    filename: 'jupyter-notebook-plot.png',
    title: 'Working Jupyter Notebooks (.ipynb) & Plots',
    description: 'Execute Python cells against a persistent local kernel with inline matplotlib plots.',
    categories: ['code'],
  },
  {
    id: 'hero-jupyter-code',
    filename: 'jupyter-notebook-code.png',
    title: 'Jupyter Code Cells & Equations',
    description: 'Structured Python cells and LaTeX equations rendered cleanly inside .ipynb files.',
    categories: ['code'],
  },
  {
    id: 'hero-pdf-split',
    filename: 'pdf-split-screen.png',
    title: '2-Pane Split Screen — PDF & Markdown Notes',
    description: 'Cross-check textbook PDFs right beside your Markdown notes.',
    categories: ['docs', 'vault'],
  },
  {
    id: 'hero-pdf-search',
    filename: 'pdf-search-highlights.png',
    title: 'Native Rust PDF Search & Text Selection',
    description: 'High-DPI hayro rendering with drag-to-copy and highlighted search matches.',
    categories: ['docs'],
  },
  {
    id: 'hero-docx',
    filename: 'docx-search-selection.png',
    title: 'Word (.docx) Viewer with Search & Selection',
    description: 'Native wordcraft page layout with crisp zoom and text search.',
    categories: ['docs'],
  },
  {
    id: 'hero-pptx',
    filename: 'pptx-slide-viewer.png',
    title: 'PowerPoint (.pptx) Viewer & Slideshow',
    description: 'Native deckcraft slide renderer with selectable text and Fullscreen Slideshow.',
    categories: ['docs'],
  },
  {
    id: 'hero-xlsx',
    filename: 'xlsx-cell-inspector.png',
    title: 'Excel & CSV GridCraft Rust Viewer',
    description: 'Fast Rust-parsed .xlsx and .csv spreadsheet grid with cell inspector.',
    categories: ['docs'],
  },
  {
    id: 'hero-youtube',
    filename: 'youtube-playlist-viewer.png',
    title: 'YouTube (.yt) Study Notes & Playlists',
    description: 'Organize lecture videos and playlists with auto-advance and note-taking.',
    categories: ['docs'],
  },
  {
    id: 'hero-audio',
    filename: 'cd-audio-player.png',
    title: 'CD Audio Player & Up Next Queue',
    description: 'Spinning disc with album art extraction, A-B loop, and sleep timer.',
    categories: ['docs'],
  },
  {
    id: 'hero-image',
    filename: 'image-viewer.png',
    title: 'Native Image & Media Viewer',
    description: 'Zoomable image viewer with automatic subfolder navigation.',
    categories: ['docs'],
  },
  {
    id: 'hero-graph',
    filename: 'dashboard-graph.png',
    title: '2D Vault Knowledge Graph',
    description: 'Visualize folders, textbooks, and [[wiki-links]] in a pre-settled 2D graph.',
    categories: ['vault'],
  },
  {
    id: 'hero-summary',
    filename: 'dashboard-summary.png',
    title: 'Executive Vault Summary & Folder Explorer',
    description: 'File-type analytics, hub notes, storage breakdown, and large-icon folder browsing.',
    categories: ['vault'],
  },
];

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
    filename: 'dashboard-graph.png',
    title: '2D Vault Knowledge Graph & Links',
    description:
      'Visualize how your AI-generated Markdown notes, textbooks, and syllabus folders connect in a pre-settled 2D graph.',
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

const FILE_VIEWERS = [
  {
    logo: 'md.png',
    title: 'Markdown Notes',
    description: 'KaTeX math, Mermaid diagrams, Smart Outline & offline Read Aloud.',
    exts: ['.md', '.markdown'],
  },
  {
    logo: 'txt.png',
    title: 'Plain Text',
    description: 'Fast, clean reading and editing for scratchpads and logs.',
    exts: ['.txt', '.log'],
  },
  {
    logo: 'pdf.png',
    title: 'PDF Textbooks',
    description: 'Rust hayro engine with high-DPI zoom, search & drag-to-copy.',
    exts: ['.pdf'],
  },
  {
    logo: 'docs.png',
    title: 'Word & PowerPoint',
    description: 'Native wordcraft & deckcraft viewers with fullscreen slideshow.',
    exts: ['.docx', '.doc', '.pptx', '.odp'],
  },
  {
    logo: 'sheets.png',
    title: 'Excel & CSV',
    description: 'Rust-parsed multi-sheet grids with cell inspector & CSV export.',
    exts: ['.xlsx', '.xls', '.ods', '.csv'],
  },
  {
    logo: 'code.png',
    title: 'Code & Terminal',
    description: 'CodeMirror 6 syntax themes with an integrated shell terminal.',
    exts: ['.py', '.ts', '.rs', '.cpp', '.json'],
  },
  {
    logo: 'ipunb.png',
    title: 'Jupyter Notebooks',
    description: 'Persistent local Python kernel with inline matplotlib plots.',
    exts: ['.ipynb'],
  },
  {
    logo: 'yt.png',
    title: 'YouTube Notes',
    description: 'Import single videos or playlists with auto-advance & study notes.',
    exts: ['.yt', '.ytvd', '.ytpy'],
  },
  {
    logo: 'music.png',
    title: 'CD Audio Player',
    description: 'Spinning CD art, subfolder queue, A–B loop & sleep timer.',
    exts: ['.mp3', '.flac', '.wav', '.m4a'],
  },
  {
    logo: 'video.png',
    title: 'Video Player',
    description: 'Distraction-free local playback with subfolder playlisting.',
    exts: ['.mp4', '.webm', '.mov', '.mkv'],
  },
  {
    logo: 'image.png',
    title: 'Images & SVG',
    description: 'Pinch-to-zoom viewer with automatic folder gallery browsing.',
    exts: ['.png', '.jpg', '.svg', '.webp'],
  },
];

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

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
              <div className="hero-kicker">v1.0.0 · Fast, Native Markdown Study Reader</div>

              <h1 className="hero-title">
                The fast Markdown viewer{' '}
                <span className="hero-accent">built for AI textbook notes.</span>
              </h1>

              <p className="hero-subtitle">
                Instant Markdown rendering with Mermaid diagrams, KaTeX math, Smart Outline, and
                offline Read Aloud — plus live code execution, working Jupyter notebooks, YouTube
                study notes, native PDF/Word/PPT/Excel viewers, and a 2D vault graph.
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
                <span>~29.8 MB Installer</span>
                <span>·</span>
                <span>Tauri v2 + Rust</span>
              </div>
            </div>

            <HeroShowcase items={HERO_ITEMS} />
          </div>
        </section>

        {/* AI Textbook Workflow */}
        <section id="workflow" className="section">
          <div className="container">
            <div className="section-header">
              <div className="section-kicker">The AI-Agent Study Workflow</div>
              <h2 className="section-title">Turn textbooks and syllabi into living Markdown notes</h2>
              <p className="section-desc">
                Because noDir works directly on plain local folders with zero database lock-in, any
                AI agent can read your reference textbooks and syllabus to write clean{' '}
                <code>.md</code> study guides straight into your vault.
              </p>
            </div>

            <WorkflowDiagram />
          </div>
        </section>

        {/* Features */}
        <section id="features" className="section">
          <div className="container">
            <div className="section-header">
              <div className="section-kicker">Markdown Core + Reference Viewers</div>
              <h2 className="section-title">A dedicated Markdown reader backed by every reference format</h2>
              <p className="section-desc">
                noDir centers on reading and refining your Markdown notes, with native Rust PDF,
                Word, PowerPoint, spreadsheet, code, Jupyter, and media viewers built in as instant
                reference support.
              </p>
            </div>

            <div className="feature-grid">
              {FILE_VIEWERS.map((f) => (
                <article key={f.title} className="feature-card">
                  <div className="feature-logo-wrap">
                    <img
                      src={`${basePath}/file-logos/${f.logo}`}
                      alt={`${f.title} icon`}
                      className="feature-logo-img"
                    />
                  </div>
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
              {GALLERY_SCREENSHOTS.slice(0, 6).map((spec) => (
                <ScreenshotFrame key={spec.id} spec={spec} />
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 28 }}>
              <Link href="/screenshots" className="btn btn-secondary">
                <span>View all screenshots</span>
              </Link>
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

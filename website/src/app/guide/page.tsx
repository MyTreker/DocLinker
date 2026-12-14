import React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Code2,
  Columns2,
  FileSpreadsheet,
  FolderSync,
  Headphones,
  Network,
  Presentation,
  Sliders,
  TerminalSquare,
} from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import ScreenshotFrame from '@/components/ScreenshotFrame';

export default function UserGuidePage() {
  return (
    <>
      <SiteHeader active="guide" />

      <section className="page-hero">
        <div className="container">
          <div className="section-kicker">Complete User Guide</div>
          <h1 className="section-title" style={{ fontSize: 'clamp(2rem, 4vw, 2.8rem)' }}>
            How to use noDir
          </h1>
          <p className="section-desc" style={{ maxWidth: 720 }}>
            A complete, step-by-step handbook for organizing local vaults, opening PDFs and Office
            documents natively, writing Markdown with Smart Outline and offline Read Aloud, running
            Python notebooks, and exploring your 2D knowledge graph.
          </p>
        </div>
      </section>

      <main className="container">
        <div className="guide-layout">
          <aside className="guide-sidebar" aria-label="Guide Navigation">
            <div className="guide-sidebar-title">On This Page</div>
            <a href="#vault-sidebar"><FolderSync size={14} /> 1. Vault &amp; Sidebar</a>
            <a href="#drag-explorer"><FileSpreadsheet size={14} /> 2. Drag &amp; File Explorer</a>
            <a href="#tabs-split"><Columns2 size={14} /> 3. Tabs &amp; 2-Pane Split</a>
            <a href="#markdown-tts"><BookOpen size={14} /> 4. Markdown &amp; Read Aloud</a>
            <a href="#docs-office"><Presentation size={14} /> 5. PDF, Word, PPT &amp; Excel</a>
            <a href="#code-jupyter"><TerminalSquare size={14} /> 6. Code &amp; Jupyter</a>
            <a href="#media-players"><Headphones size={14} /> 7. Audio, Video &amp; YouTube</a>
            <a href="#graph-summary"><Network size={14} /> 8. 2D Graph &amp; Summary</a>
            <a href="#themes-zoom"><Sliders size={14} /> 9. Themes, Zoom &amp; Shortcuts</a>
          </aside>

          <div className="guide-content">
            {/* 1. Vault & Sidebar */}
            <section id="vault-sidebar" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <FolderSync size={19} />
                </div>
                <h2>1. Opening a Vault &amp; Mastering the Sidebar</h2>
              </div>
              <p>
                Every local folder on your computer works as a <strong>noDir</strong> vault—your
                files stay plain on disk with zero database locks or proprietary formats.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Open or Switch Vaults</strong>
                    <p>
                      Click the vault pill at the top-left of the sidebar to pick any local folder,
                      or switch instantly between previously opened vaults.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Use the Unified 4-Button Toolbar</strong>
                    <p>
                      Directly beneath the vault pill, use the segmented toolbar to create a{' '}
                      <strong>New File</strong> (<span className="kbd">Ctrl</span> +{' '}
                      <span className="kbd">N</span>), cycle <strong>Sort Order</strong> (
                      <code>Name</code>, <code>Date</code>, or <code>Type</code> — the active sort
                      mode stays clearly highlighted), <strong>Collapse/Expand All</strong> (click
                      to collapse, <span className="kbd">Shift</span> + Click to expand all), or
                      toggle <strong>Search Vault</strong>.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">03</span>
                  <div className="guide-step-body">
                    <strong>Navigate &amp; Manage Files</strong>
                    <p>
                      The <strong>Open Directory</strong> tree stays permanently visible with crisp
                      depth guide lines and compact row spacing. Right-click any item to{' '}
                      <strong>Star</strong> it for Quick Access, <strong>Rename</strong>,{' '}
                      <strong>Cut / Copy / Paste</strong>, <strong>Delete</strong>, or{' '}
                      <strong>Open Folder in Explorer</strong>.
                    </p>
                  </div>
                </div>
              </div>

              <div className="guide-shot">
                <ScreenshotFrame
                  spec={{
                    id: 'guide-sidebar',
                    filename: 'markdown-table-preview.png',
                    title: 'Vault Sidebar & Open Directory',
                    description:
                      'Unified 4-button sidebar toolbar, active sort indicator, depth guide lines, and open directory tree.',
                  }}
                />
              </div>
            </section>

            {/* 2. Drag & File Explorer */}
            <section id="drag-explorer" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <FileSpreadsheet size={19} />
                </div>
                <h2>2. Native Drag &amp; Drop + Windows File Explorer</h2>
              </div>
              <p>
                <code>noDir</code> integrates natively with Windows File Explorer so files move
                effortlessly between your desktop and your vault.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Drag Out to Any App</strong>
                    <p>
                      Grab any file or folder in the sidebar and drop it straight onto Windows
                      Explorer, your Desktop, VS Code, or a browser upload box.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Drag Into Folders with Auto-Expand</strong>
                    <p>
                      Drop external files onto any subfolder, the vault pill, or blank tree space to
                      import them. Hovering over a closed folder during a drag automatically expands
                      it—and closes it again if you cancel or move away without dropping.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">03</span>
                  <div className="guide-step-body">
                    <strong>Launch Files Directly from Windows Explorer</strong>
                    <p>
                      Double-clicking or choosing <em>Open with noDir</em> in File Explorer opens
                      the file immediately with the sidebar hidden (no closing animation). Opening an{' '}
                      <strong>image, audio, or video</strong> file automatically loads all matching
                      media from that subfolder for next/previous playback—without overwriting your
                      main vault&apos;s saved tabs.
                    </p>
                  </div>
                </div>
              </div>

              <div className="guide-tip">
                <strong>Tip:</strong> When <code>noDir</code> is set as your default Windows app for
                a file type, File Explorer displays custom <code>noDir</code> document icons, and
                clicking <strong>External</strong> inside any viewer opens the Windows{' '}
                <em>&ldquo;Open with&rdquo;</em> dialog so you can hand off the file to another app.
              </div>

              <div className="guide-shot">
                <ScreenshotFrame
                  spec={{
                    id: 'guide-explorer',
                    filename: 'dashboard-summary.png',
                    title: 'Vault Folders & Large-Icon Explorer',
                    description:
                      'Click any folder in Summary or Graph to browse its contents with large file-type icons.',
                  }}
                />
              </div>
            </section>

            {/* 3. Tabs & 2-Pane Split */}
            <section id="tabs-split" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Columns2 size={19} />
                </div>
                <h2>3. Multi-Window Tabs &amp; 2-Pane Split Screen</h2>
              </div>
              <p>
                Work across multiple documents in one window or split files across monitors using
                browser-style detachable tabs.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Toggle 2-Pane Split Screen</strong>
                    <p>
                      Press <span className="kbd">Ctrl</span> + <span className="kbd">\</span> or
                      click the top-right layout toggle to switch between Single view and 2-Pane
                      Split—ideal for reading a PDF or watching a lecture while taking Markdown
                      notes beside it.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Detach or Move Tabs Across Windows</strong>
                    <p>
                      Drag any tab vertically out of the tab bar to pop it into its own window, or
                      drop it onto another open <code>noDir</code> window. Press{' '}
                      <span className="kbd">Ctrl</span> + <span className="kbd">Shift</span> +{' '}
                      <span className="kbd">N</span> anytime to open a fresh blank window.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">03</span>
                  <div className="guide-step-body">
                    <strong>Jump Instantly Between Tabs</strong>
                    <p>
                      Use <span className="kbd">Ctrl</span> + <span className="kbd">K</span> for
                      Quick Search across the vault, <span className="kbd">Ctrl</span> +{' '}
                      <span className="kbd">Tab</span> to cycle tabs, or{' '}
                      <span className="kbd">Ctrl</span> + <span className="kbd">1..9</span> to jump
                      straight to a specific tab. Duplicate tabs stay isolated with no state
                      conflicts.
                    </p>
                  </div>
                </div>
              </div>

              <div className="guide-shot">
                <ScreenshotFrame
                  spec={{
                    id: 'guide-split',
                    filename: 'pdf-split-screen.png',
                    title: '2-Pane Split Screen',
                    description:
                      'Study a PDF alongside Markdown notes or compare two documents side by side.',
                  }}
                />
              </div>
            </section>

            {/* 4. Markdown & Read Aloud */}
            <section id="markdown-tts" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <BookOpen size={19} />
                </div>
                <h2>4. Markdown, Smart Outline &amp; Offline Read Aloud</h2>
              </div>
              <p>
                Write and study technical notes with live Mermaid diagrams, KaTeX math, GFM tables,
                an automatic Outline index, and a built-in offline narrator.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Switch Between Preview, Split, and Edit</strong>
                    <p>
                      Notes open in clean <strong>Preview</strong> mode by default. Switch to{' '}
                      <strong>Split</strong> for side-by-side live rendering or{' '}
                      <strong>Edit</strong> for full-width CodeMirror 6 editing.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Customize Reading Size &amp; Column Width</strong>
                    <p>
                      Click <code>A-</code> / <code>A+</code> in the toolbar to adjust text size
                      (remembered across sessions). Raising text size above <code>17px</code>{' '}
                      proportionally widens the Markdown reading column while keeping{' '}
                      <code>17px</code> as the comfortable minimum width.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">03</span>
                  <div className="guide-step-body">
                    <strong>Navigate with Smart Outline</strong>
                    <p>
                      Open <strong>Outline</strong> to see every heading in the document with a
                      search filter and live scrollspy highlighting. Comments inside fenced code
                      blocks are automatically excluded.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">04</span>
                  <div className="guide-step-body">
                    <strong>Listen with 100% Offline Read Aloud</strong>
                    <p>
                      Click <strong>Read Aloud</strong> to speak the note using your installed system
                      voices. Enjoy live section highlighting, a section progress scrubber, speed
                      presets (<code>0.75x–2.0x</code>), pitch/volume sliders, and a sleep timer.
                      Table of Contents / Index blocks and heading subtopic numbers are skipped
                      automatically.
                    </p>
                  </div>
                </div>
              </div>

              <div className="guide-shot-grid">
                <ScreenshotFrame
                  spec={{
                    id: 'guide-md-mermaid',
                    filename: 'markdown-mermaid-diagram.png',
                    title: 'Markdown Preview & Diagrams',
                    description: 'Rendered Markdown with Mermaid diagrams, callouts, and outline navigation.',
                  }}
                />
                <ScreenshotFrame
                  spec={{
                    id: 'guide-md-table',
                    filename: 'markdown-table-preview.png',
                    title: 'Readable Typography & Tables',
                    description: 'Clean tables, saved font-size scaling, and proportional page widening.',
                  }}
                />
              </div>
            </section>

            {/* 5. Native Office & PDF */}
            <section id="docs-office" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Presentation size={19} />
                </div>
                <h2>5. Native PDF, Word, PowerPoint &amp; Spreadsheets</h2>
              </div>
              <p>
                Inspect office documents and PDFs natively in Rust with crisp zooming, text
                selection, and fast in-document search—without launching external office suites.
              </p>

              <div className="guide-subgrid">
                <div className="guide-mini-card">
                  <h4>PDF Viewer (.pdf)</h4>
                  <p>
                    High-DPI Rust rendering with crisp zoom, accurate drag-to-copy text selection,
                    full-document <span className="kbd">Ctrl</span> + <span className="kbd">F</span>{' '}
                    search with highlighted matches, and per-file last-page memory.
                  </p>
                </div>
                <div className="guide-mini-card">
                  <h4>Word Viewer (.docx)</h4>
                  <p>
                    Native <code>wordcraft</code> layout engine with sharp high-DPI zoom,
                    drag-to-copy text selection, and in-document search.
                  </p>
                </div>
                <div className="guide-mini-card">
                  <h4>PowerPoint Viewer (.pptx)</h4>
                  <p>
                    Native <code>deckcraft</code> slide rendering with selectable slide text and a
                    dedicated fullscreen <strong>Slideshow</strong> presentation mode.
                  </p>
                </div>
                <div className="guide-mini-card">
                  <h4>Excel &amp; CSV (.xlsx, .csv)</h4>
                  <p>
                    Fast Rust-parsed spreadsheet grid with multi-sheet tabs, formula/value cell
                    inspection, row filtering, and one-click CSV export.
                  </p>
                </div>
              </div>

              <div className="guide-shot-grid">
                <ScreenshotFrame
                  spec={{
                    id: 'guide-pdf',
                    filename: 'pdf-search-highlights.png',
                    title: 'PDF Search & Text Selection',
                    description: 'High-DPI Rust PDF rendering with highlighted search matches and drag-to-copy.',
                  }}
                />
                <ScreenshotFrame
                  spec={{
                    id: 'guide-docx',
                    filename: 'docx-search-selection.png',
                    title: 'Word Document Viewer',
                    description: 'Native wordcraft layout with crisp zoom, search, and selectable text.',
                  }}
                />
                <ScreenshotFrame
                  spec={{
                    id: 'guide-pptx',
                    filename: 'pptx-slide-viewer.png',
                    title: 'PowerPoint Slides & Slideshow',
                    description: 'Native deckcraft slide rendering with selectable text and fullscreen slideshow.',
                  }}
                />
                <ScreenshotFrame
                  spec={{
                    id: 'guide-xlsx',
                    filename: 'xlsx-cell-inspector.png',
                    title: 'Excel & CSV Grid',
                    description: 'Fast spreadsheet viewer with cell inspection, filtering, and CSV export.',
                  }}
                />
              </div>
            </section>

            {/* 6. Code & Jupyter */}
            <section id="code-jupyter" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <TerminalSquare size={19} />
                </div>
                <h2>6. Code Editor, Terminal &amp; Jupyter Notebooks</h2>
              </div>
              <p>
                Edit source files, run commands in an integrated shell, and execute Python notebooks
                without leaving your workspace.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>CodeMirror 6 IDE &amp; Integrated Terminal</strong>
                    <p>
                      Open Python, TypeScript, JavaScript, Rust, C/C++, Java, HTML, CSS, JSON, or
                      SQL files with selectable syntax themes and word wrap. Click{' '}
                      <strong>Run / Terminal</strong> to open a live shell right inside the viewer.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Run Jupyter Notebooks (.ipynb)</strong>
                    <p>
                      Execute Python cells against a persistent local kernel with dark-themed code
                      cells, inline <code>matplotlib</code> charts, LaTeX Markdown cells, and clean
                      error traceback cards.
                    </p>
                  </div>
                </div>
              </div>

              <div className="guide-shot-grid">
                <ScreenshotFrame
                  spec={{
                    id: 'guide-code',
                    filename: 'code-editor-terminal.png',
                    title: 'CodeMirror 6 & Terminal',
                    description: 'Syntax-highlighted editing paired with the integrated shell terminal.',
                  }}
                />
                <ScreenshotFrame
                  spec={{
                    id: 'guide-jupyter',
                    filename: 'jupyter-notebook-plot.png',
                    title: 'Jupyter Notebook Execution',
                    description: 'Run Python cells with inline matplotlib plots and persistent kernel state.',
                  }}
                />
              </div>
            </section>

            {/* 7. Media Players & YouTube */}
            <section id="media-players" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Headphones size={19} />
                </div>
                <h2>7. CD Audio Player, Video Player &amp; YouTube Notes</h2>
              </div>
              <p>
                Play local music, inspect videos and vector graphics, or turn YouTube playlists into
                organized study sessions.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>CD Audio Player (.mp3, .flac, .wav, .m4a, .ogg)</strong>
                    <p>
                      Enjoy a spinning CD disc displaying embedded ID3/FLAC album artwork, an{' '}
                      <strong>Up Next</strong> subfolder queue, shuffle, repeat, and speed controls.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Modern Video, Image &amp; SVG Viewers</strong>
                    <p>
                      Watch local videos in a clean, distraction-free fullscreen player (extra
                      toolbar clutter stays hidden in fullscreen), or zoom cleanly into PNG, JPG,
                      WebP, and SVG files.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">03</span>
                  <div className="guide-step-body">
                    <strong>YouTube Notes (.yt)</strong>
                    <p>
                      Open any <code>.yt</code> file and paste a single video or full playlist URL
                      into the right-hand <strong>Videos</strong> drawer to import lectures, rename
                      titles inline, and auto-advance through playlists.
                    </p>
                  </div>
                </div>
              </div>

              <div className="guide-shot-grid">
                <ScreenshotFrame
                  spec={{
                    id: 'guide-audio',
                    filename: 'cd-audio-player.png',
                    title: 'CD Audio Player',
                    description: 'Spinning album art, Up Next subfolder queue, and playback speed controls.',
                  }}
                />
                <ScreenshotFrame
                  spec={{
                    id: 'guide-youtube',
                    filename: 'youtube-playlist-viewer.png',
                    title: 'YouTube Playlist Notes',
                    description: 'Import single videos or playlists and take notes alongside lectures.',
                  }}
                />
              </div>
            </section>

            {/* 8. 2D Graph & Summary */}
            <section id="graph-summary" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Network size={19} />
                </div>
                <h2>8. 2D Vault Graph, Summary &amp; Large-Icon Explorer</h2>
              </div>
              <p>
                Understand your entire folder structure and note connections at a glance without
                waiting for chaotic physics simulations to settle.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Explore the Pre-Settled 2D Vault Graph</strong>
                    <p>
                      Folders, files, and <code>[[wiki-links]]</code> start immediately in a clean,
                      non-overlapping radial layout. Click any node to inspect links in the Node
                      Inspector, or double-click any folder node (or click <strong>Open</strong>) to
                      launch a Large-Icon Explorer overlay of that folder.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Review the Vault Summary Dashboard</strong>
                    <p>
                      Inspect total notes and file counts, File Types distribution, top Hub Notes,
                      Folder density, Storage footprint, Recently Modified items, Starred Quick
                      Access, and a clickable <strong>Vault Folders</strong> Large-Icon browser.
                    </p>
                  </div>
                </div>
              </div>

              <div className="guide-shot-grid">
                <ScreenshotFrame
                  spec={{
                    id: 'guide-graph',
                    filename: 'dashboard-graph.png',
                    title: '2D Vault Graph',
                    description: 'Pre-settled radial graph of folders, files, and [[wiki-links]].',
                  }}
                />
                <ScreenshotFrame
                  spec={{
                    id: 'guide-summary',
                    filename: 'dashboard-summary.png',
                    title: 'Vault Summary Dashboard',
                    description: 'KPI metrics, hub notes, storage breakdown, and large-icon folder browsing.',
                  }}
                />
              </div>
            </section>

            {/* 9. Themes, Zoom & Shortcuts */}
            <section id="themes-zoom" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Sliders size={19} />
                </div>
                <h2>9. Themes, Global UI Scale, Pinch &amp; Shortcuts</h2>
              </div>
              <p>
                Tune the desktop workspace to match your screen and workflow.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>4 Desktop App Themes &amp; UI Scale</strong>
                    <p>
                      In the <code>noDir</code> desktop app, switch between{' '}
                      <strong>Full Black</strong>, <strong>Dark</strong> (neutral charcoal),{' '}
                      <strong>Sepia</strong>, and <strong>Light</strong> from the top-right
                      header, or adjust <strong>Global UI Scale (75%–150%)</strong> in Settings.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>2-Finger Trackpad Pinch-to-Zoom</strong>
                    <p>
                      Pinch smoothly anywhere inside PDFs, Word documents, PowerPoint slides,
                      images, or the 2D Graph to zoom in and out naturally.
                    </p>
                  </div>
                </div>
              </div>

              <h3>Essential Keyboard Shortcuts</h3>
              <table className="guide-table">
                <thead>
                  <tr>
                    <th>Shortcut</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><span className="kbd">Ctrl</span> + <span className="kbd">N</span></td>
                    <td>Create a new file in the active folder</td>
                  </tr>
                  <tr>
                    <td><span className="kbd">Ctrl</span> + <span className="kbd">K</span></td>
                    <td>Open Quick Search across the vault</td>
                  </tr>
                  <tr>
                    <td><span className="kbd">Ctrl</span> + <span className="kbd">\</span></td>
                    <td>Toggle between Single view and 2-Pane Split Screen</td>
                  </tr>
                  <tr>
                    <td><span className="kbd">Ctrl</span> + <span className="kbd">F</span></td>
                    <td>Search inside PDF, Word, Markdown, or Code viewers</td>
                  </tr>
                  <tr>
                    <td><span className="kbd">Ctrl</span> + <span className="kbd">Tab</span> / <span className="kbd">1..9</span></td>
                    <td>Cycle open tabs or jump directly to tab 1–9</td>
                  </tr>
                  <tr>
                    <td><span className="kbd">Ctrl</span> + <span className="kbd">Shift</span> + <span className="kbd">N</span></td>
                    <td>Open a clean new noDir window</td>
                  </tr>
                </tbody>
              </table>

              <div className="guide-shot">
                <ScreenshotFrame
                  spec={{
                    id: 'guide-themes-zoom',
                    filename: 'pdf-search-highlights.png',
                    title: 'Crisp High-DPI Zoom & Dark Charcoal UI',
                    description: 'Pinch-to-zoom and global UI scaling keep text and controls sharp at any zoom level.',
                  }}
                />
              </div>

              <div style={{ marginTop: 22, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link href="/docs" className="btn btn-primary">
                  <Code2 size={15} />
                  Open Source &amp; Architecture Docs
                </Link>
                <Link href="/" className="btn btn-secondary">
                  Back to Overview
                </Link>
              </div>
            </section>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

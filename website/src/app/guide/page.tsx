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
          <div className="section-kicker">Complete Handbook</div>
          <h1 className="section-title" style={{ fontSize: 'clamp(2rem, 4vw, 2.8rem)' }}>
            Getting the most out of noDir
          </h1>
          <p className="section-desc" style={{ maxWidth: 680 }}>
            Everything you need to organize a local vault, read documents natively, write with
            offline Read Aloud, run Python notebooks, and navigate your knowledge graph — explained
            step by step.
          </p>
        </div>
      </section>

      <main className="container">
        <div className="guide-layout">
          <aside className="guide-sidebar" aria-label="Guide Navigation">
            <div className="guide-sidebar-title">Chapters</div>
            <a href="#vault-sidebar"><FolderSync size={14} /> 01. Vault &amp; Sidebar</a>
            <a href="#drag-explorer"><FileSpreadsheet size={14} /> 02. Drag &amp; Explorer</a>
            <a href="#tabs-split"><Columns2 size={14} /> 03. Tabs &amp; Split Screen</a>
            <a href="#markdown-tts"><BookOpen size={14} /> 04. Markdown &amp; Read Aloud</a>
            <a href="#docs-office"><Presentation size={14} /> 05. PDF &amp; Office Docs</a>
            <a href="#code-jupyter"><TerminalSquare size={14} /> 06. Code &amp; Jupyter</a>
            <a href="#media-players"><Headphones size={14} /> 07. Audio, Video &amp; Notes</a>
            <a href="#graph-summary"><Network size={14} /> 08. 2D Graph &amp; Summary</a>
            <a href="#themes-zoom"><Sliders size={14} /> 09. Themes &amp; Shortcuts</a>
          </aside>

          <div className="guide-content">
            {/* Chapter 01 */}
            <section id="vault-sidebar" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <FolderSync size={19} />
                </div>
                <div>
                  <div className="guide-chapter-tag">Chapter 01</div>
                  <h2>Opening a Vault &amp; Mastering the Sidebar</h2>
                </div>
              </div>
              <p className="guide-lead">
                Any folder on your computer is already a <strong>noDir</strong> vault. There is no
                import step, hidden database, or proprietary file lock — your files stay plain and
                readable on disk.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Open or switch folders in one click</strong>
                    <p>
                      Click the vault selector pill at the top-left of the sidebar to choose any
                      folder on disk or switch between your saved vaults.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Create, sort, collapse, and search from one toolbar</strong>
                    <p>
                      The 4-button toolbar beneath the vault pill keeps everyday actions within
                      reach: <strong>New File</strong> (<span className="kbd">Ctrl</span> +{' '}
                      <span className="kbd">N</span>), <strong>Sort Order</strong> (cycles{' '}
                      <code>Name</code>, <code>Date</code>, and <code>Type</code> with the active
                      mode highlighted), <strong>Collapse / Expand All</strong> (hold{' '}
                      <span className="kbd">Shift</span> + Click to expand every folder), and{' '}
                      <strong>Search Vault</strong>.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">03</span>
                  <div className="guide-step-body">
                    <strong>Keep your directory tree fast and tidy</strong>
                    <p>
                      The <strong>Open Directory</strong> tree stays permanently visible with crisp
                      depth guide lines. Right-click any item to <strong>Star</strong> it for quick
                      access, <strong>Rename</strong>, <strong>Cut / Copy / Paste</strong>,{' '}
                      <strong>Delete</strong>, or <strong>Open Folder in Explorer</strong>.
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
                      'Unified 4-button toolbar, active sort indicator, depth guide lines, and compact folder tree.',
                  }}
                />
              </div>
            </section>

            {/* Chapter 02 */}
            <section id="drag-explorer" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <FileSpreadsheet size={19} />
                </div>
                <div>
                  <div className="guide-chapter-tag">Chapter 02</div>
                  <h2>Native Drag &amp; Drop + Windows Explorer</h2>
                </div>
              </div>
              <p className="guide-lead">
                Move files effortlessly between <code>noDir</code> and the rest of Windows—or
                launch any file straight from File Explorer without losing your open workspace.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Drag files out to any application</strong>
                    <p>
                      Grab any file or folder in the sidebar and drop it onto Windows Explorer, your
                      Desktop, VS Code, or a browser upload area using native OS drag.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Drop files in with spring-loaded folders</strong>
                    <p>
                      Drag external files onto any subfolder, the vault pill, or blank tree space to
                      import them. Hovering over a closed folder expands it automatically—and closes
                      it back if you cancel or move away.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">03</span>
                  <div className="guide-step-body">
                    <strong>Open single files from Windows Explorer cleanly</strong>
                    <p>
                      Opening a file via <em>Open with noDir</em> launches straight into the viewer
                      with the sidebar tucked away instantly. If you open an{' '}
                      <strong>image, audio, or video</strong> file, <code>noDir</code> automatically
                      loads sibling media from that subfolder for next/previous navigation—without
                      overwriting your main vault&apos;s saved tabs.
                    </p>
                  </div>
                </div>
              </div>

              <div className="guide-tip">
                <strong>Pro Tip:</strong> When <code>noDir</code> is your default Windows app for a
                file type, Explorer displays custom <code>noDir</code> document icons, and clicking{' '}
                <strong>External</strong> inside any viewer opens Windows&apos;{' '}
                <em>&ldquo;Open with&rdquo;</em> chooser so you can hand off the file to another app.
              </div>

              <div className="guide-shot">
                <ScreenshotFrame
                  spec={{
                    id: 'guide-explorer',
                    filename: 'dashboard-summary.png',
                    title: 'Vault Folders & Large-Icon Explorer',
                    description:
                      'Click any folder in Summary or Graph to inspect its files with large Explorer-style icons.',
                  }}
                />
              </div>
            </section>

            {/* Chapter 03 */}
            <section id="tabs-split" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Columns2 size={19} />
                </div>
                <div>
                  <div className="guide-chapter-tag">Chapter 03</div>
                  <h2>Multi-Window Tabs &amp; 2-Pane Split Screen</h2>
                </div>
              </div>
              <p className="guide-lead">
                Keep research, notes, and code side by side in a clean 2-pane split, or tear tabs
                off into separate windows across multiple monitors.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Toggle 2-Pane Split Screen</strong>
                    <p>
                      Press <span className="kbd">Ctrl</span> + <span className="kbd">\</span> or
                      click the layout button in the top-right bar to switch between Single view and
                      2-Pane Split. Pair a PDF, slide deck, or video on one side with Markdown notes
                      on the other.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Detach or transfer tabs like a browser</strong>
                    <p>
                      Drag any tab vertically out of the tab bar to pop it into a new window, or
                      drop it onto another open <code>noDir</code> window. Press{' '}
                      <span className="kbd">Ctrl</span> + <span className="kbd">Shift</span> +{' '}
                      <span className="kbd">N</span> anytime to open a fresh blank window.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">03</span>
                  <div className="guide-step-body">
                    <strong>Switch fast from your keyboard</strong>
                    <p>
                      Press <span className="kbd">Ctrl</span> + <span className="kbd">K</span> for
                      Quick Search, <span className="kbd">Ctrl</span> +{' '}
                      <span className="kbd">Tab</span> to cycle open tabs, or{' '}
                      <span className="kbd">Ctrl</span> + <span className="kbd">1..9</span> to jump
                      directly to a tab. Even duplicate tabs of the same file maintain independent
                      viewer state.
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
                      'Compare documents or study a PDF alongside Markdown notes with independent toolbars.',
                  }}
                />
              </div>
            </section>

            {/* Chapter 04 */}
            <section id="markdown-tts" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <BookOpen size={19} />
                </div>
                <div>
                  <div className="guide-chapter-tag">Chapter 04</div>
                  <h2>Markdown, Smart Outline &amp; Offline Read Aloud</h2>
                </div>
              </div>
              <p className="guide-lead">
                Read and write rich technical notes with Mermaid diagrams, KaTeX math, live outline
                tracking, and an offline voice narrator built directly into the viewer.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Preview, Split, or Edit</strong>
                    <p>
                      Notes open in clean <strong>Preview</strong> mode by default. Switch to{' '}
                      <strong>Split</strong> for synchronized side-by-side editing or{' '}
                      <strong>Edit</strong> for full-width CodeMirror 6 source editing (manual save
                      with <span className="kbd">Ctrl</span> + <span className="kbd">S</span>).
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Scale text size with automatic column widening</strong>
                    <p>
                      Use <code>A-</code> / <code>A+</code> in the toolbar to pick your preferred
                      reading size—your choice is saved automatically. Increasing text size above{' '}
                      <code>17px</code> widens the readable page column proportionally while keeping{' '}
                      <code>17px</code> as the comfortable baseline width.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">03</span>
                  <div className="guide-step-body">
                    <strong>Navigate long notes with Smart Outline</strong>
                    <p>
                      Toggle <strong>Outline</strong> to browse headings with a built-in filter and
                      live scrollspy highlighting as you read. Comments inside fenced code blocks
                      are automatically ignored.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">04</span>
                  <div className="guide-step-body">
                    <strong>Listen hands-free with 100% Offline Read Aloud</strong>
                    <p>
                      Click <strong>Read Aloud</strong> to narrate your note using installed system
                      voices—complete with live section highlighting, a section progress scrubber,
                      speed presets (<code>0.75x–2.0x</code>), pitch/volume sliders, and a sleep
                      timer. Index/TOC blocks and heading subtopic numbers are skipped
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
                <ScreenshotFrame
                  spec={{
                    id: 'guide-md-katex',
                    filename: 'markdown-katex-math.png',
                    title: 'Offline KaTeX Math & Equations',
                    description: 'Crisp inline and display LaTeX equations rendered offline in Markdown.',
                  }}
                />
              </div>
            </section>

            {/* Chapter 05 */}
            <section id="docs-office" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Presentation size={19} />
                </div>
                <div>
                  <div className="guide-chapter-tag">Chapter 05</div>
                  <h2>Native PDF, Word, PowerPoint &amp; Spreadsheets</h2>
                </div>
              </div>
              <p className="guide-lead">
                Open heavy documents natively in Rust—no external office suites, no cloud uploads,
                and crisp text at every zoom level.
              </p>

              <div className="guide-subgrid">
                <div className="guide-mini-card">
                  <h4>PDF Viewer (.pdf)</h4>
                  <p>
                    Powered by <code>hayro</code>: high-DPI zoom, accurate drag-to-copy text
                    selection, full-document <span className="kbd">Ctrl</span> +{' '}
                    <span className="kbd">F</span> search with highlighted matches, and per-file
                    page memory.
                  </p>
                </div>
                <div className="guide-mini-card">
                  <h4>Word Viewer (.docx)</h4>
                  <p>
                    Powered by <code>wordcraft</code>: crisp high-DPI page rendering, drag-to-copy
                    text selection, and in-document search with match highlights.
                  </p>
                </div>
                <div className="guide-mini-card">
                  <h4>PowerPoint Viewer (.pptx)</h4>
                  <p>
                    Powered by <code>deckcraft</code>: sharp slide rendering, selectable slide text,
                    and a distraction-free fullscreen <strong>Slideshow</strong> presentation mode.
                  </p>
                </div>
                <div className="guide-mini-card">
                  <h4>Excel &amp; CSV (.xlsx, .csv)</h4>
                  <p>
                    Rust-parsed spreadsheet grid with multi-sheet switching, cell formula/value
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

            {/* Chapter 06 */}
            <section id="code-jupyter" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <TerminalSquare size={19} />
                </div>
                <div>
                  <div className="guide-chapter-tag">Chapter 06</div>
                  <h2>Code Editor, Integrated Terminal &amp; Jupyter</h2>
                </div>
              </div>
              <p className="guide-lead">
                Edit source files, run shell commands, and execute Python notebooks right alongside
                your notes.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Edit code &amp; run commands in one place</strong>
                    <p>
                      CodeMirror 6 supports Python, TypeScript, JavaScript, Rust, C/C++, Java, HTML,
                      CSS, JSON, and SQL with selectable syntax themes and word wrap. Click{' '}
                      <strong>Run / Terminal</strong> to open an integrated desktop shell right
                      below your code.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Execute Jupyter Notebooks (.ipynb)</strong>
                    <p>
                      Run Python cells against a persistent local kernel with dark-themed code
                      cells, inline <code>matplotlib</code> plots, LaTeX Markdown cells, and clean
                      structured traceback cards.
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

            {/* Chapter 07 */}
            <section id="media-players" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Headphones size={19} />
                </div>
                <div>
                  <div className="guide-chapter-tag">Chapter 07</div>
                  <h2>CD Audio, Video &amp; YouTube Study Notes</h2>
                </div>
              </div>
              <p className="guide-lead">
                Listen to local music folders, watch lectures in a distraction-free player, or turn
                YouTube playlists into structured study notes.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Spin local audio in the CD Player</strong>
                    <p>
                      Supports <code>.mp3</code>, <code>.flac</code>, <code>.wav</code>,{' '}
                      <code>.m4a</code>, <code>.ogg</code>, and more with embedded ID3/FLAC album
                      art, an <strong>Up Next</strong> subfolder queue, shuffle, repeat, and speed
                      controls.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Distraction-free Video &amp; crisp Image/SVG viewing</strong>
                    <p>
                      Watch local videos with a clean modern control bar (extra clutter stays hidden
                      in fullscreen), or inspect PNG, JPG, WebP, and SVG files with smooth zoom.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">03</span>
                  <div className="guide-step-body">
                    <strong>Organize playlists with YouTube Notes (.yt)</strong>
                    <p>
                      Paste a single video or full playlist URL into the right-hand{' '}
                      <strong>Videos</strong> drawer to import lectures, rename titles inline, and
                      auto-advance through episodes while taking notes.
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

            {/* Chapter 08 */}
            <section id="graph-summary" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Network size={19} />
                </div>
                <div>
                  <div className="guide-chapter-tag">Chapter 08</div>
                  <h2>2D Vault Graph, Summary &amp; Large-Icon Explorer</h2>
                </div>
              </div>
              <p className="guide-lead">
                See the big picture of your vault immediately—with zero chaotic physics scatter on
                launch.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>Explore the pre-settled 2D Vault Graph</strong>
                    <p>
                      Folders, files, and <code>[[wiki-links]]</code> open in a calm, non-overlapping
                      radial layout. Select any node to inspect connections, or double-click any
                      folder node (or click <strong>Open</strong>) to launch a Large-Icon Explorer
                      overlay for that folder.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>Monitor your workspace in Summary</strong>
                    <p>
                      Review File Types, top Hub Notes, Folder density, Storage footprint, Recently
                      Modified files, Starred Quick Access, and a clickable{' '}
                      <strong>Vault Folders</strong> Large-Icon browser.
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

            {/* Chapter 09 */}
            <section id="themes-zoom" className="guide-card">
              <div className="guide-card-header">
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Sliders size={19} />
                </div>
                <div>
                  <div className="guide-chapter-tag">Chapter 09</div>
                  <h2>Themes, Global UI Scale &amp; Essential Shortcuts</h2>
                </div>
              </div>
              <p className="guide-lead">
                Tailor the desktop workspace to your eyes, your trackpad, and your keyboard muscle
                memory.
              </p>

              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">01</span>
                  <div className="guide-step-body">
                    <strong>4 Desktop Themes &amp; Global UI Scale (75%–150%)</strong>
                    <p>
                      Inside the <code>noDir</code> desktop app, switch between{' '}
                      <strong>Full Black</strong>, <strong>Dark</strong> (neutral charcoal),{' '}
                      <strong>Sepia</strong>, and <strong>Light</strong> from the top-right
                      header, and resize all icons and text proportionally in{' '}
                      <strong>Settings</strong>.
                    </p>
                  </div>
                </div>
                <div className="guide-step">
                  <span className="guide-step-num">02</span>
                  <div className="guide-step-body">
                    <strong>2-Finger Trackpad Pinch-to-Zoom</strong>
                    <p>
                      Pinch anywhere inside PDFs, Word docs, PowerPoint slides, images, or the 2D
                      Graph to zoom smoothly without reaching for toolbar buttons.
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

              <div style={{ marginTop: 24, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link href="/docs" className="btn btn-primary">
                  <Code2 size={15} />
                  Open-Source Docs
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

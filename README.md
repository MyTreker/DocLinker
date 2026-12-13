<p align="center">
  <img src="nodirlogo.png" alt="noDir Logo" width="200" />
</p>

<h1 align="center">noDir</h1>

<p align="center">
  A fast, local-first desktop workspace for notes, code, notebooks, documents, media, and visual knowledge graphs — built with <strong>Tauri v2</strong>, <strong>Rust</strong>, <strong>React</strong>, and <strong>TypeScript</strong>.
</p>

---

## Features

### Workspace & File Management
- **Open Directory Explorer**: Always-open directory tree with a unified 4-button segmented toolbar (New File, visible Sort Order `Name`/`Date`/`Type`, Collapse/Expand Folders, Search Vault), **Starred Notes**, compact file rows with depth guide lines, and clean active file highlighting.
- **Native OS Drag & Drop**:
  - **Drag out** files and folders from `noDir` to anywhere (Windows Explorer, Desktop, VS Code, browsers, etc.).
  - **Drag in** files and folders from anywhere onto the **main folder** (vault pill or blank directory space) or any subfolder; hovering over closed folders auto-opens them and automatically closes them back to their pre-drag state if you move away or cancel without dropping.
- **Windows File Explorer Integration**:
  - **"Open with noDir"** & Windows file associations with dedicated file-type icons for Markdown, PDF, Spreadsheets, and Documents — open any supported file directly from File Explorer in clean single-file mode (instant collapsed sidebar with no animation, displaying `noDir`).
  - Opening an **image**, **audio**, or **video** file from File Explorer automatically imports all matching media files from its subfolder; **Open Externally** launches the Windows **"Open with"** app chooser when `noDir` is the default handler.
  - Sidebar context menu includes **Open in File Explorer** / **Open Folder in Explorer**, New File / New Folder (with automatic file-type detection), Cut / Copy / Paste, Rename, Star, Delete, and Open in New Tab.
- **Multi-Window, Tabs, Split Panes & Pinch-to-Zoom**:
  - Browser-style tab dragging: drag tabs vertically out of the tab bar to move them into another open `noDir` window or drop outside to detach into a new window; right-click tabs for **Move to Other Window** / **Move Tab to New Window**.
  - Open blank secondary windows (`Ctrl+Shift+N`) with no duplicated open tabs, reorder tabs, use the 2-pane split-screen engine, quick search (`Ctrl+K` / `+`), keyboard navigation (`Ctrl+1..9`), 2-finger trackpad pinch-to-zoom, and theme presets (`full-black`, `dark`, `sepia`, `light`).
- **2D Vault Graph & Summary**: Interactive force-directed knowledge graph with pre-settled hierarchical radial layout (no initial scatter), node inspector, zoom/physics HUD, and Summary Analytics (**File Types**, **Hub Notes**, **Folders**, **Storage**).
- **Unified Settings & Global UI Scale**: Configure themes, **App UI Scale (Icons & Text)** (`75%`–`150%`, default `100%`), typography, viewer defaults, editor options, and keyboard shortcuts from the settings modal.

### Viewers & Supported Formats
- **Markdown Viewer & Split Editor (`.md`, `.markdown`, `.txt`)**:
  - Opens in **Preview** mode by default, with **Split** (resizable divider + synchronized scrolling) and **Edit** modes, manual save (`Ctrl+S`), and undo/redo history.
  - GitHub-style Markdown rendering with **KaTeX** math, **Mermaid** diagrams, **Outline (TOC)** sidebar, font size stepper, word/line/character/reading-time footer, theme-matched code/table scrollbars, and **100% offline Read Aloud (TTS)** with active paragraph highlighting.
- **Code Editor & Terminal (`.js`, `.ts`, `.py`, `.rs`, `.java`, `.cpp`, `.c`, `.html`, `.css`, `.json`, `.sql`, `.xml`, `.yaml`, `.sh`, `.go`)**:
  - Multi-language CodeMirror 6 editor with selectable themes, customizable font size/tab size/word wrap, and an integrated desktop shell terminal.
- **Jupyter Notebooks (`.ipynb`)**:
  - Modern notebook interface powered by a persistent local Python kernel (`run_python_cell_fast` / `restart_python_kernel`), with integrated cell headers, hover-reveal **+ Code / + Text** insert dividers, duplicate cell, structured error cards (**Copy** & traceback **Hide/Details** toggle), and dark-themed code cells paired with theme-aware Markdown cells.
- **Documents & Presentations**:
  - **PDF (`.pdf`)**: Native Rust-rendered viewer (`PdfViewer`) with crisp high-DPI zoom, selectable/copyable text overlay (`CraftTextOverlay`), full-document text search with match highlights, and per-file position memory.
  - **Word (`.docx`, `.doc`)**: Native `wordcraft` page layout & rasterizer (`DocxViewer`) with crisp high-DPI zoom, selectable/copyable text layer, and in-document text search with highlights.
  - **PowerPoint (`.pptx`, `.ppt`, `.ppsx`, `.pps`, `.odp`)**: Native `deckcraft` slide viewer (`PptxViewer`) with selectable slide text and **Fullscreen Slideshow** mode.
- **Spreadsheets & Data (`.xlsx`, `.xlsm`, `.xlsb`, `.xls`, `.ods`, `.csv`, `.tsv`)**:
  - Interactive Rust-parsed table viewers (`XlsxViewer`, `CsvViewer`) with dedicated spreadsheet icons across the sidebar, tabs, and quick search.
- **YouTube Notes (`.yt`, `.ytvd`, `.ytpy`)**:
  - JSON-structured `.yt` files with a **Videos** drawer for adding video or playlist URLs (automatically importing all playlist videos), ordered playback with auto-advance, inline title renaming, and live seek/speed controls.
- **Minimalist CD Audio Player (`.mp3`, `.wav`, `.ogg`, `.flac`, `.m4a`, `.aac`, `.opus`, `.wma`, `.weba`)**:
  - Spinning CD + ID3v2/FLAC album art extraction (plus folder cover fallback), same-subfolder **Up Next** queue, Shuffle, Repeat (`off` / `all` / `one`), and playback speed controls.
- **Image & Video Viewers (`.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.webp`, `.mp4`, `.webm`, `.mov`, `.mkv`, `.ogv`)**:
  - Dedicated Image viewer, SVG viewer, and modernized local Video player (with streamlined fullscreen controls that hide speed and screenshot buttons).

---

## Tech Stack

- **Frontend**: React, TypeScript, Vite, CodeMirror 6, KaTeX, Mermaid, Lucide Icons
- **Desktop & Backend**: Tauri v2, Rust (`craft-*`, `wordcraft-*`, `deckcraft-*`, `hayro`, `drag`, `notify`)

---

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended) & **npm**
- **Rust & Cargo** (stable toolchain)
- **Tauri v2 system prerequisites** (on Windows: Microsoft Edge WebView2 & MSVC Build Tools)

### Install Dependencies

```bash
npm install
```

### Run in Development

Frontend only:

```bash
npm run dev
```

Full Tauri Desktop App:

```bash
npm run tauri -- dev -- --no-default-features
```

### Build

Frontend production bundle:

```bash
npm run build
```

Windows Desktop & NSIS Installer (`.exe`):

```bash
npm run tauri:build -- --ignore-version-mismatches --bundles nsis
```

Build outputs:
- **Installer**: `src-tauri/target/release/bundle/nsis/noDir_1.0.0_x64-setup.exe`
- **Standalone Binary**: `src-tauri/target/release/nodir.exe`

---

## Project Structure

```text
noDir/
├── public/                 # Static assets & official noDir icons
├── src/
│   ├── components/         # Viewers (Markdown, Code, Jupyter, PDF, DOCX, PPTX, CSV/XLSX, YT, Audio, Graph)
│   ├── utils/              # File system, metadata, state memory, parsers
│   ├── App.tsx             # Main workspace, tabs, split panes & global shortcuts
│   └── index.css           # Theme variables & component styling
├── src-tauri/
│   ├── src/                # Rust backend commands & native document engines
│   ├── icons/              # Generated Tauri app icons
│   ├── build.rs            # Resource & icon rebuild triggers
│   ├── Cargo.toml
│   └── tauri.conf.json
├── index.html
└── package.json
```

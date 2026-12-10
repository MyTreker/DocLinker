<p align="center">
  <img src="nodirlogo.png" alt="noDir Logo" width="200" />
</p>

<h1 align="center">noDir</h1>

<p align="center">
  A fast, local-first desktop workspace for notes, code, notebooks, documents, media, and visual knowledge graphs — built with <strong>Tauri v2</strong>, <strong>Rust</strong>, <strong>React</strong>, and <strong>TypeScript</strong>.
</p>

---

## Features

- **Open Directory Explorer**: Browse any local folder/vault with live search (auto-expanding matching folders), favorites, quick file/folder creation with automatic file-type detection, and context menus.
- **Markdown Viewer & Split Editor**: GitHub-style Markdown rendering with KaTeX math, Mermaid diagrams, code blocks, manual save (`Ctrl+S`), and undo/redo history.
- **Code Editor & Terminal**: Multi-language CodeMirror 6 editor with selectable themes, customizable font size/tab size/word wrap, and an integrated desktop shell terminal.
- **Jupyter Notebooks (`.ipynb`)**: Minimal Colab-style notebook interface powered by a persistent local Python kernel (`run_python_cell_fast` / `restart_python_kernel`).
- **Documents & Spreadsheets**:
  - **PDF** (`PdfViewer`), **Word** (`.docx` via `wordcraft`), and **PowerPoint** (`.pptx`/`.ppt` via `deckcraft`) with per-file position memory and native printing.
  - **CSV & Excel** (`.csv`, `.xlsx`) interactive table viewers.
- **YouTube Notes (`.yt`)**:
  - JSON-structured `.yt` files with ordered **Videos** playback, auto-advance on video end, inline title renaming, and automatic YouTube playlist import.
- **Minimalist CD Audio Player**:
  - Supports `.mp3`, `.wav`, `.ogg`, `.flac`, `.m4a`, `.aac`, `.opus`, `.wma`, and `.weba` with spinning CD + ID3v2/FLAC album art extraction (plus folder cover fallback), same-subfolder **Up Next** queue, Shuffle, Repeat (`off` / `all` / `one`), and playback speed controls.
- **Image & Video Viewers**: Hardware-accelerated image viewer, SVG viewer, and local video player.
- **2D Vault Graph & Summary**: Interactive force-directed graph of your workspace with theme-aware canvas rendering, zoom/physics HUD, node inspector, and vault analytics summary.
- **Multi-Tab & Split Panes**: Drag/reorder tabs, split panes, quick search (`Ctrl+K` / `+`), and full keyboard navigation (`Ctrl+1..9`).

---

## Tech Stack

- **Frontend**: React, TypeScript, Vite, CodeMirror 6, KaTeX, Mermaid, Lucide Icons
- **Desktop & Backend**: Tauri v2, Rust (`craft-*`, `wordcraft-*`, `deckcraft-*`, `hayro`, `notify`)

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
npm run tauri -- build --bundles nsis -- --no-default-features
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

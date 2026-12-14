<p align="center">
  <img src="nodirlogo.png" alt="noDir Logo" width="140" />
</p>

<h1 align="center">noDir</h1>

<p align="center">
  <strong>One local folder. Every file, native.</strong><br />
  A fast, local-first desktop workspace for notes, code, Jupyter notebooks, PDFs, Office documents, media, and 2D knowledge graphs — built with <strong>Tauri v2</strong>, <strong>Rust</strong>, <strong>React</strong>, and <strong>TypeScript</strong>.
</p>

<p align="center">
  <a href="https://tott1o.github.io/noDir/"><strong>Website</strong></a> ·
  <a href="https://tott1o.github.io/noDir/guide/"><strong>User Guide</strong></a> ·
  <a href="https://tott1o.github.io/noDir/docs/"><strong>Open-Source Docs</strong></a> ·
  <a href="https://github.com/tott1o/noDir/releases/latest"><strong>Download v1.0.0 (Windows)</strong></a>
</p>

<p align="center">
  <img src="screenshots/dashboard-graph.png" alt="noDir 2D Vault Knowledge Graph" width="900" />
</p>

---

## Highlights

### Workspace & Windows Integration
- **Zero-Lock Local Vaults**: Open any folder on disk with a unified 4-button sidebar toolbar (New File, visible `Name`/`Date`/`Type` Sort Order, Collapse/Expand Folders, and Vault Search), **Starred Notes**, and compact tree lines.
- **Native OS Drag & Drop**: Drag files and folders out to Explorer, Desktop, VS Code, or browsers; drop external files onto any folder or the vault root with spring-loaded auto-expand and automatic restore on cancel.
- **Windows File Explorer Integration**: Custom file-type icons for Markdown, PDF, Office, Spreadsheets, Notebooks, and Media. Opening a file from Explorer launches directly into a clean single-file window without disturbing your saved vault tabs, and automatically queues sibling images, audio, or video from the same subfolder.
- **Multi-Window Tabs & 2-Pane Split**: Detach and drag tabs between windows like a browser, toggle 2-pane split screen (`Ctrl+\`), jump with `Ctrl+K` / `Ctrl+1..9`, zoom with 2-finger trackpad pinch, and customize 4 themes (`full-black`, `dark`, `sepia`, `light`) plus global UI scale (`75%`–`150%`).

### Native Viewers & Built-in Tools
- **Markdown, Smart Outline & Offline Read Aloud (`.md`, `.markdown`, `.txt`)**: Preview, Split, and Edit modes with KaTeX math, Mermaid diagrams, saved font-size scaling with proportional column widening (`>17px`), active-section Outline TOC, and 100% offline Read Aloud (skipping TOC blocks and heading subtopic numbers).
- **Native Rust PDF, Word, PowerPoint & Spreadsheets**:
  - **PDF (`.pdf`)** via `hayro`: high-DPI zoom, drag-to-copy text selection, full-document search with highlights, and per-file page memory.
  - **Word (`.docx`, `.doc`)** via `wordcraft`: crisp page rendering, selectable text, and in-document search.
  - **PowerPoint (`.pptx`, `.ppt`, `.ppsx`, `.odp`)** via `deckcraft`: sharp slide rendering, selectable text, and Fullscreen Slideshow mode.
  - **Excel & CSV (`.xlsx`, `.xlsm`, `.xlsb`, `.xls`, `.ods`, `.csv`, `.tsv`)** via `craft-xlsx` / `craft-csv`: fast spreadsheet grid with cell inspection and CSV export.
- **Code Editor, Terminal & Jupyter (`.ipynb`)**: CodeMirror 6 IDE for 15+ languages with an integrated shell terminal, plus local Python kernel execution for `.ipynb` cells, inline plots, and structured error cards.
- **Media & YouTube Notes**: Spinning CD Audio Player with ID3/FLAC album art and `Up Next` subfolder queue, distraction-free fullscreen Video Player, Image/SVG viewers, and JSON `.yt` playlist study notes.
- **2D Vault Graph & Summary**: Pre-settled radial knowledge graph with Large-Icon Folder Explorer (double-click any folder node) and a Summary Analytics dashboard (**File Types**, **Hub Notes**, **Folders**, **Storage**).

---

## Tech Stack

- **Frontend**: React, TypeScript, Vite, CodeMirror 6, KaTeX, Mermaid, Lucide Icons
- **Desktop & Backend**: Tauri v2, Rust (`craft-*`, `wordcraft-*`, `deckcraft-*`, `hayro`, `drag`, `notify`)
- **Website & Docs**: Next.js (static export deployed to GitHub Pages)

---

## Getting Started

### Prerequisites
- **Node.js** (v18+) & **npm**
- **Rust & Cargo** (stable toolchain)
- **Windows Tauri v2 prerequisites**: Microsoft Edge WebView2 Runtime & MSVC C++ Build Tools

### Install & Run

```bash
# Install dependencies
npm install

# Run frontend only (Vite)
npm run dev

# Run full Tauri desktop app
npm run tauri -- dev -- --no-default-features
```

### Build Windows Installer

```bash
npm run build
npm run tauri:build -- --ignore-version-mismatches --bundles nsis
```

Installer output: `src-tauri/target/release/bundle/nsis/noDir_1.0.0_x64-setup.exe`

### Website & Docs (`website/`)

```bash
cd website
npm install
npm run dev
```

---

## Project Structure

```text
noDir/
├── public/                 # Static assets & official noDir icons
├── src/
│   ├── components/         # Viewers (Markdown, Code, Jupyter, PDF, DOCX, PPTX, CSV/XLSX, YT, Audio, Graph)
│   ├── utils/              # File system, metadata, state memory, pinch-zoom, parsers
│   ├── App.tsx             # Main workspace, tabs, 2-pane split & global shortcuts
│   └── index.css           # Theme variables & component styling
├── src-tauri/
│   ├── src/                # Rust backend commands & native document engines
│   ├── vendor/             # ArtCraft, WordCraft, DeckCraft, and hayro crates
│   ├── icons/              # Tauri app & file-type icons
│   ├── Cargo.toml
│   └── tauri.conf.json
├── website/                # Next.js showcase, user guide, and open-source docs
├── CONTRIBUTING.md
├── RELEASE_NOTES.md
└── README.md
```

---

## Contributing & Releases

See [CONTRIBUTING.md](CONTRIBUTING.md) for pull request guidelines and [RELEASE_NOTES.md](RELEASE_NOTES.md) for v1.0.0 release details.

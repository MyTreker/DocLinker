<p align="center">
  <img src="nodirlogo.png" alt="noDir Logo" width="128" />
</p>

<h1 align="center">noDir</h1>

<p align="center">
  <strong>A fast, local-first desktop workspace and multi-format file viewer.</strong><br />
  Open any folder on disk to read, edit, and organize Markdown notes, code, Jupyter notebooks, PDFs, Office documents, spreadsheets, media, and a 2D knowledge graph — built with <strong>Tauri v2</strong>, <strong>Rust</strong>, <strong>React</strong>, and <strong>TypeScript</strong>.
</p>

<p align="center">
  <a href="https://tott1o.github.io/noDir/">Website</a> ·
  <a href="https://tott1o.github.io/noDir/guide/">User Guide</a> ·
  <a href="https://tott1o.github.io/noDir/screenshots/">Screenshots</a> ·
  <a href="https://tott1o.github.io/noDir/docs/">Docs</a> ·
  <a href="https://github.com/tott1o/noDir/releases/latest">Releases</a>
</p>

<p align="center">
  <img src="website/public/screenshots/dashboard-graph.png" alt="noDir Workspace and 2D Knowledge Graph" width="900" />
</p>

---

## What is noDir?

**noDir** turns any regular folder on your computer into a unified study and work environment without proprietary databases, cloud accounts, or file lock-in. Your files stay plain `.md`, `.pdf`, `.docx`, `.ipynb`, `.py`, and media files on disk.

It pairs a fast Markdown reader/editor (KaTeX math, Mermaid diagrams, Outline TOC, offline Read Aloud) with native Rust document engines, a CodeMirror 6 editor with an integrated terminal, a local Python Jupyter runner, media players, and a 2D link graph — all in a ~30 MB Windows desktop app.

---

## Features

### Workspace & Navigation
- **Zero-Lock Local Folders**: Open any directory directly from disk with vault search, sorting (`Name` / `Date` / `Type`), starred files, and native OS drag-and-drop.
- **Multi-Window Tabs & Split View**: Detach tabs into separate windows, use 2-pane split screen (`Ctrl+\`), switch files with `Ctrl+K` or `Ctrl+1..9`, and zoom with trackpad pinch.
- **Windows Integration**: Custom file-type icons in File Explorer, single-file launch (`Open with → noDir`) without overwriting saved vault tabs, and 4 themes (`full-black`, `dark`, `sepia`, `light`).

### Notes & Documents
- **Markdown (`.md`, `.markdown`) & Text (`.txt`, `.log`)**: Preview, Split, and Edit modes with KaTeX math, Mermaid diagrams (with fullscreen pan/zoom modal), saved font scaling, live Outline TOC, and offline Read Aloud TTS.
- **PDF (`.pdf`)**: Pure-Rust `hayro` renderer with high-DPI zoom, drag-to-copy text selection, full-document search highlights, and per-file page memory.
- **Word (`.docx`, `.doc`) & PowerPoint (`.pptx`, `.ppt`, `.odp`)**: Native `wordcraft` and `deckcraft` renderers with selectable text, search, and Fullscreen Slideshow mode.
- **Excel & CSV (`.xlsx`, `.xls`, `.ods`, `.csv`, `.tsv`)**: Rust-parsed multi-sheet tables (`craft-xlsx`, `craft-csv`) with a cell inspector and CSV export.

### Code, Notebooks & Media
- **Code Editor & Terminal**: CodeMirror 6 syntax highlighting for 15+ languages with one-click execution and an integrated desktop shell terminal.
- **Jupyter Notebooks (`.ipynb`)**: Persistent local Python kernel for running cells, viewing inline matplotlib plots, and rendering LaTeX equations.
- **YouTube Notes (`.yt`, `.ytvd`, `.ytpy`)**: Save single lecture videos or playlists as local JSON files with auto-advance and playback speed control.
- **Audio, Video & Images**: Minimal CD Audio Player (album art extraction, A–B loop, sleep timer, Windows media controls during playback), distraction-free Video Player, and zoomable Image/SVG viewer.
- **2D Vault Graph & Summary**: Radial knowledge graph of folders and `[[wiki-links]]`, Large-Icon Folder Explorer, and storage/file-type analytics.

---

## Tech Stack

- **Desktop Shell & Backend**: Tauri v2, Rust (`hayro`, `wordcraft-*`, `deckcraft-*`, `craft-*`, `notify`, `drag`)
- **Frontend**: React, TypeScript, Vite, CodeMirror 6, KaTeX, Mermaid, Lucide Icons
- **Website**: Next.js static site in `website/`

---

## Getting Started

### Prerequisites
- **Node.js** 18+ and **npm**
- **Rust** stable toolchain (`cargo`)
- **Windows**: Microsoft Edge WebView2 Runtime & MSVC C++ Build Tools

### Run Locally

```bash
# Install dependencies
npm install

# Run frontend only
npm run dev

# Run Tauri desktop app
npm run tauri -- dev -- --no-default-features
```

### Build Windows Installer

```bash
npm run build
npm run tauri:build -- --ignore-version-mismatches --bundles nsis
```

The installer is generated at `src-tauri/target/release/bundle/nsis/noDir_1.0.0_x64-setup.exe`.

### Build Linux Installer (`.deb` / `.AppImage`)

On Ubuntu / Debian, install the Tauri v2 Linux system dependencies (alongside Node.js 18+ and Rust via `rustup`):

```bash
sudo apt update && sudo apt install -y \
  libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev \
  librsvg2-dev patchelf pkg-config
```

Then clone and build the Linux packages:

```bash
git clone https://github.com/tott1o/noDir.git
cd noDir
npm install
npm run build
npm run tauri:build -- --ignore-version-mismatches --bundles deb,appimage
```

Outputs are generated in:
- `.deb`: `src-tauri/target/release/bundle/deb/`
- `.AppImage`: `src-tauri/target/release/bundle/appimage/`
- Binary: `src-tauri/target/release/nodir`

*(On low-RAM machines/VMs, add `CARGO_BUILD_JOBS=2` before `npm run tauri:build` to avoid out-of-memory linker/compiler kills.)*

---

## Project Structure

```text
noDir/
├── .github/            # Issue & PR templates
├── public/             # App icons and static assets
├── src/                # React + TypeScript UI and file viewers
├── src-tauri/          # Rust backend, Tauri config, and native engines (vendor/)
├── website/            # Next.js website, user guide, screenshots, and docs
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE             # MIT License
├── RELEASE_NOTES.md
├── SECURITY.md
└── README.md
```

---

## Contributing & License

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md).

Licensed under the [MIT License](LICENSE).

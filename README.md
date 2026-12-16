<div align="center">
  <img src="nodirlogo.png" alt="noDir Logo" width="120" />

  <h1>noDir</h1>

  <p>
    <strong>One local folder. Every file, native.</strong><br />
    A fast, local-first desktop workspace and multi-format viewer for Markdown notes, code, Jupyter notebooks, PDFs, Office docs, spreadsheets, media, and 2D knowledge graphs — built with <strong>Tauri v2</strong> &amp; <strong>Rust</strong>.
  </p>

  <p>
    <a href="https://github.com/tott1o/noDir/releases/latest"><img src="https://img.shields.io/github/v/release/tott1o/noDir?style=flat-square&color=6366f1&label=Release" alt="Latest Release" /></a>
    <a href="https://github.com/tott1o/noDir/releases"><img src="https://img.shields.io/github/downloads/tott1o/noDir/total?style=flat-square&color=10b981&label=Downloads" alt="Downloads" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Built%20with-Tauri%20v2%20%2B%20Rust-orange?style=flat-square" alt="Tauri v2 + Rust" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Linux-0ea5e9?style=flat-square" alt="Platform Windows and Linux" />
  </p>

  <p>
    <a href="https://tott1o.github.io/noDir/"><strong>Website</strong></a> ·
    <a href="https://tott1o.github.io/noDir/guide/"><strong>User Guide</strong></a> ·
    <a href="https://tott1o.github.io/noDir/screenshots/"><strong>Screenshots</strong></a> ·
    <a href="https://tott1o.github.io/noDir/docs/"><strong>Docs</strong></a> ·
    <a href="https://github.com/tott1o/noDir/issues/new?template=bug_report.md"><strong>Report Bug</strong></a> ·
    <a href="https://github.com/tott1o/noDir/issues/new?template=feature_request.md"><strong>Request Feature</strong></a>
  </p>
</div>

<br />

<div align="center">
  <img src="website/public/screenshots/markdown-katex-math.png" alt="noDir Markdown KaTeX Math & Notes" width="900" />
</div>

---

## Why noDir?

Most note apps lock your files in a proprietary database or force you to switch between five different apps to read a textbook PDF, edit Markdown, run a Python notebook, or open slides.

**noDir** opens **any regular folder on your disk** and renders everything natively inside one lightweight (~30 MB) desktop app:

- **Zero Lock-In & 100% Offline:** Your files stay plain `.md`, `.pdf`, `.docx`, `.ipynb`, `.py`, and media files on disk — no accounts, no cloud sync, no hidden database.
- **Interactive PTY Terminal & Agent CLIs:** Built-in `@xterm/xterm` + ConPTY/PTY workspace terminal (`bash` & `pwsh`) with on-demand `Start`/`Stop`, persistent sessions across views/tabs, and full interactive support for CLI agents (`claude`, `gemini`, `codex`, `agy`, etc.).
- **Live Sync with AI Agents & Editors:** Built-in recursive Rust file watcher reloads open Markdown, code, and notebook files automatically when edited externally (even when launched directly from File Explorer).
- **Pure-Rust Document Engines:** Native high-DPI PDF (`hayro`), Word (`wordcraft`), PowerPoint (`deckcraft`), and Excel/CSV (`craft-xlsx`) viewers — no external Office installation required.
- **Scales to Large Folders & Many Tabs:** Cluster-summarized 2D Knowledge Graph for large directories, debounced search, and LRU-windowed tab mounting for smooth navigation.
- **Multi-Window & Split Screen:** Detach tabs across windows, compare notes side-by-side (`Ctrl+\`), zoom with trackpad pinch, and switch between `full-black`, `dark`, `sepia`, and `light` themes.

---

## Sneak Peek

| Markdown + KaTeX & Mermaid | 2-Pane Split PDF & Notes |
| :---: | :---: |
| <img src="website/public/screenshots/markdown-mermaid-diagram.png" alt="Mermaid Diagrams in Markdown" width="420" /> | <img src="website/public/screenshots/pdf-split-screen.png" alt="2-Pane Split Screen PDF and Notes" width="420" /> |
| **Working Jupyter Notebooks (`.ipynb`)** | **2D Vault Knowledge Graph** |
| <img src="website/public/screenshots/jupyter-notebook-plot.png" alt="Jupyter Notebook with Matplotlib Plot" width="420" /> | <img src="website/public/screenshots/dashboard-graph.png" alt="2D Vault Knowledge Graph" width="420" /> |

> See all 25+ views in the **[Screenshots Gallery](https://tott1o.github.io/noDir/screenshots/)**.

---

## Supported Formats

| Category | Formats | Built-in Capabilities |
| :--- | :--- | :--- |
| **Markdown & Text** | `.md`, `.markdown`, `.txt`, `.log` | Preview/Split/Edit, offline KaTeX math, Mermaid diagrams + pan/zoom modal, Outline TOC, offline Read Aloud TTS |
| **PDF** | `.pdf` | Pure-Rust `hayro` engine, high-DPI zoom, drag-to-copy text layer, full-document search highlights, page memory |
| **Word & Slides** | `.docx`, `.doc`, `.pptx`, `.ppt`, `.odp` | Native `wordcraft` & `deckcraft` renderers, text selection, search, Fullscreen Slideshow mode |
| **Spreadsheets** | `.xlsx`, `.xls`, `.ods`, `.csv`, `.tsv` | Fast Rust-parsed multi-sheet grids (`craft-xlsx` / `craft-csv`), cell inspector, CSV export |
| **Code & Terminal** | `.py`, `.ts`, `.tsx`, `.jsx`, `.rs`, `.c`, `.cpp`, `.json`, `.gitignore`, ... | CodeMirror 6 IDE with language-specific file badges, one-click run, resizable integrated terminal with `Tab` completion, plus full-width PTY Dashboard Terminal |
| **Jupyter** | `.ipynb` | Persistent local Python kernel execution, inline matplotlib plots, rendered LaTeX equations |
| **YouTube Notes** | `.yt`, `.ytvd`, `.ytpy` | Local JSON video & playlist study notes with auto-advance and speed controls |
| **Audio, Video & Images** | `.mp3`, `.flac`, `.mp4`, `.mkv`, `.png`, `.svg` | Spinning CD Audio Player (A–B loop, sleep timer, Windows media controls), Video Player, zoomable Image gallery |

---

## Quick Start

### End Users (Windows 10 / 11 64-bit)

1. Download **`noDir_1.1.0_x64-setup.exe`** from **[GitHub Releases](https://github.com/tott1o/noDir/releases/latest)**.
2. Run the installer, then open any local folder — or right-click any supported file in File Explorer and choose **Open with → noDir**.

*(Requires Microsoft Edge WebView2 Runtime. Optional: Python 3 on `PATH` to execute `.ipynb` notebooks.)*

### Quick Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` | Quick Vault Search |
| `Ctrl + \` | Toggle 2-Pane Split Screen |
| `Ctrl + S` | Save Active File |
| `Ctrl + 1..9` | Jump to Tab |

---

## Build from Source

Common prerequisites on all platforms: **Node.js** 18+, **npm**, and **Rust & Cargo** (stable toolchain).

```bash
git clone https://github.com/tott1o/noDir.git
cd noDir
npm install
```

### Build on Windows

**Prerequisites:** Microsoft Edge WebView2 Runtime & MSVC C++ Build Tools.

```bash
# Run in development
npm run tauri -- dev -- --no-default-features

# Build Windows installer (src-tauri/target/release/bundle/nsis/noDir_1.1.0_x64-setup.exe)
npm run build
npm run tauri:build -- --ignore-version-mismatches --bundles nsis
```

### Build on Linux (Ubuntu / Debian)

**Prerequisites:**

```bash
sudo apt update && sudo apt install -y \
  libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev \
  librsvg2-dev patchelf pkg-config
```

```bash
# Run in development
npm run tauri -- dev -- --no-default-features

# Build .deb & .AppImage packages (src-tauri/target/release/bundle/)
npm run build
npm run tauri:build -- --ignore-version-mismatches --bundles deb,appimage
```

*(On low-RAM Linux machines, prefix with `CARGO_BUILD_JOBS=2`.)*

---

## Project Structure

```text
noDir/
├── .github/            # Issue templates, PR checklist & GitHub Pages workflow
├── public/             # App icons and static assets
├── src/                # React + TypeScript UI and file viewers
├── src-tauri/          # Rust backend, file watcher, SMTC media controls & vendor engines
├── website/            # Next.js showcase, user guide, screenshots, and docs
├── CONTRIBUTING.md     # Contribution guidelines
├── CODE_OF_CONDUCT.md  # Contributor Covenant
├── SECURITY.md         # Security policy
└── LICENSE             # MIT License
```

---

## Contributing & License

Contributions, bug reports, and feature ideas are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md) before opening a pull request.

Licensed under the **[MIT License](LICENSE)**.

<div align="center">
  <br />
  <sub>If noDir helps your workflow or studies, consider giving the repo a ⭐!</sub>
</div>

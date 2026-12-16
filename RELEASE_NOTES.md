# noDir v1.0.0 Release Notes

**Windows Installer:** `noDir_1.0.0_x64-setup.exe` (~30.04 MB, `src-tauri/target/release/bundle/nsis/`)  
**Links:** [Website](https://tott1o.github.io/noDir/) · [User Guide](https://tott1o.github.io/noDir/guide/) · [Screenshots](https://tott1o.github.io/noDir/screenshots/) · [Docs](https://tott1o.github.io/noDir/docs/)

---

## Overview

**noDir v1.0.0** is the initial public release of **noDir**, a local-first desktop workspace and multi-format file viewer/editor built with **Tauri v2**, **Rust**, **React**, and **TypeScript**. Open any regular folder on disk to read, edit, and organize notes, code, Jupyter notebooks, PDFs, Office documents, spreadsheets, and media in one native Windows app.

---

## Highlights

- **Local-First Workspace:** Open any folder on disk without proprietary databases or cloud lock-in, with vault search, sorting, starred files, 2-pane split view (`Ctrl+\`), detachable multi-window tabs, 4 themes (`full-black`, `dark`, `sepia`, `light`), and non-copyable UI chrome.
- **Markdown & Text (`.md`, `.markdown`, `.txt`):** Preview, Split, and Edit modes with KaTeX math, Mermaid diagrams (plus fullscreen pan/zoom modal), saved font scaling, live Outline TOC, and offline Read Aloud TTS.
- **Native Rust Document & Spreadsheet Viewers:** Pure-Rust PDF (`hayro`), Word (`wordcraft`), PowerPoint (`deckcraft` + Fullscreen Slideshow), and Excel/CSV (`craft-xlsx` / `craft-csv`) viewers with high-DPI zoom, selectable text, and search.
- **Interactive PTY Terminal & Agent CLI Support:** Full-width Dashboard PTY terminal (`portable-pty` + `@xterm/xterm`) supporting `bash` and `pwsh`, on-demand `Start`/`Stop`, persistent sessions across views and tabs, and interactive agent CLIs (`claude`, `gemini`, `codex`, `agy`).
- **Code Editor & Jupyter Notebooks:** CodeMirror 6 editor covering web, systems, config, and dotfile formats with color-coded badges, a resizable integrated terminal with `Tab` completion, and a persistent local Python kernel for running `.ipynb` cells and inline matplotlib plots.
- **Media & YouTube Notes:** Minimal CD Audio Player (album art extraction, A–B loop, sleep timer), Video Player, zoomable Image/SVG viewer, JSON `.yt` lecture playlists, and Windows Quick Settings media controls active during audio/video playback.
- **2D Vault Graph, Summary & Large-Folder Optimization:** Terminal → Graph → Summary Dashboard workspace, cluster-summarized 2D knowledge graph for large folders, LRU-windowed tab mounting, Large-Icon Folder Explorer, custom File Explorer icons, and single-file launch (`Open with → noDir`).

---

## Quick Install (Windows 10 / 11 64-bit)

1. Download and run **`noDir_1.0.0_x64-setup.exe`** from [GitHub Releases](https://github.com/tott1o/noDir/releases/latest).
2. Open any local folder as your workspace, or right-click a supported file in File Explorer and choose **Open with → noDir**.

*(Requires Windows 10/11 64-bit and Microsoft Edge WebView2 Runtime. Optional: Python 3 on `PATH` for `.ipynb` execution.)*

---

## Build from Source

```bash
npm run build
npm run tauri:build -- --ignore-version-mismatches --bundles nsis
```

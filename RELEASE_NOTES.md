# noDir v1.0.0 Release Notes

**Release Date:** December 13, 2026  
**Windows Installer:** `noDir_1.0.0_x64-setup.exe` (`src-tauri/target/release/bundle/nsis/`)

---

## Highlights

- **Local-First Workspace:** Built with Tauri v2, Rust, React, and TypeScript — turn any local folder into a fast, offline workspace with zero cloud lock-in.
- **Native Document & Office Engines:** Rust-powered PDF (`hayro`), Word (`.docx`), PowerPoint (`.pptx` + Fullscreen Slideshow), and Excel/CSV viewers with high-DPI zoom, drag-to-copy text selection, and in-document search.
- **Markdown, Smart Outline & Offline Read Aloud:** Preview/Split/Edit modes, KaTeX math, Mermaid diagrams, saved font scaling with proportional column widening, active-section Outline TOC, and 100% offline Read Aloud TTS.
- **Code & Jupyter Notebooks:** CodeMirror 6 multi-language editor with integrated shell terminal and persistent local Python kernel for `.ipynb` cells and inline plots.
- **Media & YouTube Notes:** CD Audio Player with album art and subfolder queue, modernized Video Player, Image/SVG viewers, and `.yt` playlist/video study notes.
- **2D Vault Graph & Summary:** Pre-settled radial knowledge graph, Summary analytics dashboard, and Large-Icon folder explorer.
- **Windows Explorer & Multi-Window Tabs:** Native drag-and-drop in/out of the sidebar, custom File Explorer icons, instant single-file launch (auto-loading subfolder media without overwriting saved vault tabs), 2-pane split screen, detachable browser-style tabs, and 2-finger pinch-to-zoom.

---

## Quick Install (Windows 10 / 11 64-bit)

1. Download and run **`noDir_1.0.0_x64-setup.exe`** from [GitHub Releases](https://github.com/tott1o/noDir/releases/latest).
2. Open any local folder as your vault, or right-click a supported file in File Explorer and choose **Open with → noDir**.

*(Requires Windows 10/11 64-bit, Microsoft Edge WebView2 Runtime, and ~250 MB free disk space. Optional: Python 3 on `PATH` for `.ipynb` execution.)*

---

## Build from Source

```bash
npm run tauri:build -- --ignore-version-mismatches --bundles nsis
```

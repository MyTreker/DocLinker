# noDir v1.0.0 Release Notes (Windows Desktop & Installer Release)

**Release Date**: December 13, 2026  
**Build Target**: Windows Standalone NSIS Installer (`noDir_1.0.0_x64-setup.exe`) & Binary (`nodir.exe`)  
**Installer Output**: `src-tauri/target/release/bundle/nsis/noDir_1.0.0_x64-setup.exe`  
**Build Command**: `npm run tauri:build -- --ignore-version-mismatches --bundles nsis`

---

## Executive Summary

**noDir v1.0.0** is a fast, local-first desktop workspace for notes, code, notebooks, documents, spreadsheets, media, and visual knowledge graphs — built on **Tauri v2**, **Rust**, **React**, **TypeScript**, and **Vite**. This release brings native OS drag-and-drop in and out of the app, Windows File Explorer "Open with noDir" integration, a minimalist monochrome UI refresh, native Rust-powered document & spreadsheet viewers, a persistent local Python Jupyter kernel, a CD-style audio player, and a YouTube playlist/note viewer.

---

## What is New in noDir v1.0.0

### 1. Native OS Drag & Drop + Windows File Explorer Integration
- **Drag Out to Anywhere**: Drag any file or folder from `noDir`'s sidebar directly to Windows Explorer, Desktop, VS Code, browsers, or other desktop apps via native OS drag (`drag` crate).
- **Drag Into Sidebar (Main Folder & Subfolders)**:
  - Drop files or folders from anywhere onto any subfolder, the vault header pill, or any blank space in the **Open Directory** area to copy them directly into the target folder or main vault root.
  - **Spring-Loaded Auto-Expand & Restore**: Hovering over a collapsed folder during a drag automatically expands it; moving away or cancelling without dropping automatically restores auto-opened folders to their pre-drag state.
- **Open with noDir (File Explorer Integration)**:
  - Registered Windows file associations (`bundle.fileAssociations` in `tauri.conf.json`) with dedicated file-type icons for Markdown, PDF, Office/Spreadsheets, Notebooks, YouTube Notes, Code, and Media files so any file opened from Windows File Explorer launches directly into a `noDir` tab (with clean `noDir` header and instant collapsed sidebar without animation).
  - Opening an **image**, **audio**, or **video** file from File Explorer automatically imports all matching media files from its subfolder for seamless next/previous browsing and playback.
  - **Open Externally**: Opens the Windows **"Open with"** app chooser when `noDir` is the default handler so you can pick another application directly.
- **Open in File Explorer Context Action**: Context menu option on folders, files, and blank sidebar space to open the corresponding directory directly in Windows File Explorer.

### 2. Minimalist Monochrome UI & Navigation Refinements
- **Monochrome Active Indicators & Toggles**: Unified active file highlights in the sidebar and mode toggles across the **Markdown Viewer** (**Preview / Split / Edit / Sync**), **Dashboard** (**Graph / Summary**, **+ New**, **Summary Analytics**), and viewer toolbars using theme-aware neutral high-contrast styling.
- **Spreadsheet Icons**: Added `FileSpreadsheet` icons across the sidebar, tab bar, and quick search for `.xlsx`, `.xlsm`, `.xlsb`, `.xls`, `.ods`, `.csv`, and `.tsv` files.
- **Multi-Window Tab Dragging & Blank New Windows**:
  - Drag or move open tabs between separate `noDir` windows just like a browser, or detach tabs into new windows; opening a new window starts clean with no pre-populated tabs.
- **Global App UI Scale (75%–150%)**:
  - Added a UI scale setting in **Settings** (`100%` default) to resize icons and text proportionally across the entire application.
- **Theme-Matched Scrollbars**:
  - Styled scrollbars across Excel/CSV tables, Markdown code blocks, and panels to match the active light/dark theme.
- **Streamlined Tab Bar & Quick Search**: Drag-and-drop tab reordering, split panes, `+` tab quick search with recently opened files (`Ctrl+K`), and keyboard tab switching (`Ctrl+1..9`).
- **Unified Sidebar Toolbar & Compact File Tree**:
  - Combined New File, Sort Order (`Name` / `Date` / `Type` indicator), Collapse/Expand Folders, and Search Vault into a unified segmented toolbar.
  - Always-open **Open Directory** section with quick **New Folder** action, compact file/folder rows, smooth rotating chevrons, and subtle depth guide lines.
- **2-Pane Split Screen & Duplicate Tab Stability**:
  - Redesigned 2-pane split-screen mechanism (`1` or `2` panes) and fixed duplicate-tab state conflicts across all viewers.
- **Trackpad Pinch-to-Zoom**:
  - Added smooth 2-finger trackpad and touch pinch-to-zoom (`usePinchZoom`) across viewers and the dashboard graph.

### 3. Document, Spreadsheet, Notebook & Code Viewers
- **Markdown Viewer & Split Editor (`.md`, `.markdown`, `.txt`)**:
  - Opens in **Preview** mode by default, with **Split** (resizable + synchronized scroll) and **Edit** modes, manual save (`Ctrl+S`), and undo/redo history.
  - GitHub-style Markdown rendering with **KaTeX** math, **Mermaid** diagrams, **Outline (TOC)** sidebar, font size stepper, reading-time/word/line/character footer stats, and **100% offline Read Aloud (TTS)** with active paragraph highlighting.
- **Code Editor & Integrated Terminal**:
  - CodeMirror 6 multi-language editor with customizable themes, font size, tab size, word wrap, and an integrated desktop shell terminal (`run_ide_command`).
- **Jupyter Notebooks (`.ipynb`)**:
  - Redesigned notebook interface powered by a persistent local Python kernel (`run_python_cell_fast` / `restart_python_kernel`), featuring dark-theme code cells across both light and dark app themes, clear active cell and error indicators, and a streamlined toolbar.
- **Native Rust Document & Spreadsheet Engines**:
  - **PDF (`.pdf`)**: Native Rust-rendered viewer (`PdfViewer`) with crisp high-DPI zoom, selectable/copyable text overlay (`CraftTextOverlay`), full-document text search with match highlights, and per-file position memory.
  - **Word (`.docx`, `.doc`)**: Native `wordcraft` page layout & rasterizer (`DocxViewer`) with crisp high-DPI zoom, selectable/copyable text layer, and in-document text search with highlights.
  - **PowerPoint (`.pptx`, `.ppt`, `.ppsx`, `.pps`, `.odp`)**: Native `deckcraft` slide viewer (`PptxViewer`) with selectable slide text and **Fullscreen Slideshow** mode.
  - **Excel & CSV (`.xlsx`, `.xlsm`, `.xlsb`, `.xls`, `.ods`, `.csv`, `.tsv`)**: Interactive Rust-parsed table viewers (`XlsxViewer`, `CsvViewer`).

### 4. Media Viewers & Knowledge Graph
- **YouTube Notes (`.yt`, `.ytvd`, `.ytpy`)**:
  - JSON-structured `.yt` files with a **Videos** drawer for adding video or playlist URLs (automatically importing playlist videos), ordered playback with auto-advance, inline title renaming, and live playback controls.
- **Minimalist CD Audio Player**:
  - Supports `.mp3`, `.wav`, `.ogg`, `.flac`, `.m4a`, `.aac`, `.opus`, `.wma`, and `.weba` with spinning CD + ID3v2/FLAC album art extraction (plus folder cover fallback), same-subfolder **Up Next** queue, Shuffle, Repeat (`off` / `all` / `one`), and playback speed controls.
- **Image, SVG & Video Viewers**: Dedicated Image viewer, SVG viewer, and modernized local Video player (with streamlined fullscreen controls that hide speed and screenshot buttons).
- **2D Vault Graph & Executive Summary**: Interactive force-directed knowledge graph with pre-settled hierarchical radial layout and stabilized physics (no initial scatter), node inspector, zoom/physics HUD, and Summary Analytics charts (**File Types**, **Hub Notes**, **Folders**, **Storage**).

---

## Executable & Installer Building Instructions

To build the standalone Windows executable and NSIS installer, run in the project root:

```bash
npm run tauri:build -- --ignore-version-mismatches --bundles nsis
```

### Build Outputs
- **NSIS Installer**: `src-tauri/target/release/bundle/nsis/noDir_1.0.0_x64-setup.exe`
- **Standalone Binary**: `src-tauri/target/release/nodir.exe`

---

## Installation & First Run

1. Run `src-tauri/target/release/bundle/nsis/noDir_1.0.0_x64-setup.exe`.
2. Follow the Windows setup wizard to install **noDir** and register Start Menu shortcuts and file associations.
3. Launch **noDir** and select any local folder/vault, or right-click any supported file in Windows File Explorer and choose **Open with -> noDir**.

---

## System Requirements

- **Operating System**: Windows 10 or Windows 11 (64-bit)
- **Runtime**: Microsoft Edge WebView2 Runtime (built into Windows 11 / standard on Windows 10)
- **RAM**: 4 GB minimum (8 GB recommended)
- **Disk Space**: 250 MB free space

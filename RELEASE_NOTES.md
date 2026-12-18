# noDir v1.2.0 Release Notes

**Windows Installer:** `noDir_1.2.0_x64-setup.exe` (`src-tauri/target/release/bundle/nsis/`)  
**Links:** [Website](https://tott1o.github.io/noDir/) · [User Guide](https://tott1o.github.io/noDir/guide/) · [Screenshots](https://tott1o.github.io/noDir/screenshots/) · [Docs](https://tott1o.github.io/noDir/docs/)

---

## Overview

**noDir v1.2.0** brings native Windows system clipboard integration (`Ctrl+C` / `Ctrl+X` / `Ctrl+V` compatible with File Explorer), full sidebar Undo/Redo (`Ctrl+Z` / `Ctrl+Y`), multi-tab PTY terminal sessions, keyboard focus-trapped modals, a minimal vault switcher, and a live theme-responsive high-contrast 2D knowledge graph.

---

## What's New in v1.2.0

- **System Clipboard File Copy, Cut & Paste (`Ctrl+C`, `Ctrl+X`, `Ctrl+V`):**
  - Full Windows `CF_HDROP` + `Preferred DropEffect` clipboard integration—copy or cut files and folders in noDir and paste them directly into **Windows File Explorer** (and vice versa).
  - Context-aware pasting: click a folder or inside its expanded area to paste into that folder, or click empty sidebar space to paste into the vault root.
- **Sidebar File & Folder Undo / Redo (`Ctrl+Z`, `Ctrl+Y` / `Ctrl+Shift+Z`):**
  - Undo and redo copy-paste, cut-paste, drag-and-drop moves, renames, file/folder creation, and deletions (backed by safe undo staging).
- **Multi-Tab Interactive Terminal:**
  - Unified minimal terminal header supporting multiple concurrent PTY tabs (`Terminal 1`, `Terminal 2`, …) with live status indicators, a `+` quick-launch button, a `New bash` / `New pwsh` shell chooser, and persistent background sessions.
- **Theme-Responsive High-Contrast 2D Knowledge Graph:**
  - Live theme switching across `dark`, `full-black`, `light`, and `sepia` with dedicated high-contrast node and edge palettes, compact node glows, a subtle spatial dot grid, and `Escape` to clear and exit graph search.
- **Keyboard-Accessible Modals & Minimal Vault Switcher:**
  - Automatic initial focus and `Tab` / `Shift+Tab` focus trapping across all dialogs (Delete, Rename, Remove Vault, New File, New Folder, Quick Search, Settings, and Flashcards).
  - Streamlined single-line vault switcher popover with an open-folder active indicator and smooth thin-scrollbar scrolling.

---

## Quick Install (Windows 10 / 11 64-bit)

1. Download and run **`noDir_1.2.0_x64-setup.exe`** from [GitHub Releases](https://github.com/tott1o/noDir/releases/latest).
2. Open any local folder as your workspace, or right-click a supported file in File Explorer and choose **Open with → noDir**.

*(Requires Windows 10/11 64-bit and Microsoft Edge WebView2 Runtime. Optional: Python 3 on `PATH` for `.ipynb` execution.)*

---

## Build from Source

```bash
npm run build
npm run tauri:build
```

# NoteStack v1.0.0 Release Notes (Windows Executable Release)

**Release Date**: August 14, 2026  
**Build Target**: Windows Standalone Installer Executable (`NoteStack Setup 1.0.0.exe`)  
**Package Output**: `installer_dist/NoteStack Setup 1.0.0.exe`  
**Build Command**: `npm run dist`

---

## Executive Summary

NoteStack v1.0.0 marks the official standalone desktop executable release of the local-first academic knowledge vault and multi-format document workspace. Built on **Electron 43**, **React 19**, **TypeScript 6**, and **Vite 8**, this release introduces an AI-aware universal undo/redo engine, an offline speech synthesis Read Aloud system, a 3D cosmic constellation knowledge graph, multi-pane split window layouts, and native OpenXML PowerPoint presentation processing.

---

## What is New in Version 1.0.0

### 1. Universal AI-Aware Undo / Redo Engine
- **Cross-Source History Tracking**: Seamless Undo (`Ctrl+Z`) and Redo (`Ctrl+Y` / `Ctrl+Shift+Z`) in both the Markdown Editor and Code Editor.
- **AI Edit Protection**: Preserves complete history stacks across manual typing, toolbar formatting buttons, AI floating selection replacements, AI prompt insertions, and AI chat modifications. Reverting an AI edit smoothly restores the exact pre-AI state without losing previous typing history.
- **Cursor and Viewport Restoration**: Every snapshot captures text, exact cursor selection ranges (`cursorStart`, `cursorEnd`), and vertical scroll offsets (`scrollTop`).
- **Smart Typing Debouncing**: Groups rapid manual typing in 400ms session windows while instantly pushing atomic snapshots before non-typing actions.

### 2. 100% Offline Local Speech Synthesis Engine (Read Aloud)
- **Zero Cloud API Dependency**: Operates entirely via `window.speechSynthesis` without network latency or API fees.
- **OS Voice Quality Prioritization**: Automatically rates and prioritizes installed natural OS voices (Google Natural, Microsoft Neural, Apple Samantha/Alex).
- **Pro-Grade Text Normalization**: Converts Markdown syntax, TeX formulas, and Mermaid diagrams into clean spoken text while expanding symbols (`%` to `percent`, `$` to `dollars`, `&` to `and`, `e.g.` to `for example`).
- **Position-Preserving Voice Switch**: Changing speech voices preserves current paragraph index and resumes playback immediately.
- **Non-Intrusive Section Reading Indicator**: Clean 3.5px primary left border accent, soft background tint, floating reading status badge, and smooth viewport auto-centering.

### 3. 3D Cosmic Constellation Knowledge Graph and Analytics
- **Force-Directed Spatial Graph**: Renders files and folders as glowing 3D nodes suspended in a cosmic particle starfield powered by Three.js and `3d-force-graph`.
- **Type-Specific Celestial Geometries**:
  - Markdown Notes: Luminous violet spheres with atmospheric glow.
  - Source Code Files: Luminous emerald cubes with wireframe cages.
  - PDF Textbooks: Luminous amber gold octahedrons with halo rings.
  - Images and Media: Luminous neon rose polyhedrons.
  - Directory Folders: Solar yellow icosahedrons with spinning orbital cages.
  - Vault Core Nucleus: Central gravity hub anchored at origin `(0, 0, 0)`.
- **Multi-Axis Orbital Shells**: Prevents node overlapping by organizing files into tilted orbital shells.
- **Interactive Camera Animation**: Search filtering animates camera focus directly to target 3D nodes with interactive hover tooltips.

### 4. Multi-Pane Split Window Layout System
- **VS Code and Obsidian Style Layouts**: Supports Single Pane, Horizontal Split (Row), Vertical Split (Column), and 2x2 Grid layouts.
- **Draggable Resizable Dividers**: Interactive divider handles with live flex-ratio mouse dragging and double-click 50/50 reset.
- **Active Pane Indicators**: Focus state indicators featuring glowing primary borders and focus management.
- **Keyboard Shortcuts**: `Ctrl + \` (Split Right), `Ctrl + Shift + \` (Split Down), `Ctrl + Alt + Arrows` (Switch Focus), `Ctrl + Shift + M` (Maximize Pane).

### 5. Contextual AI Selection Toolbar
- **Floating Document Selection Engine**: Detects text selections in both Preview DOM and Source Editor `<textarea>` modes.
- **Non-Obscuring Positioning**: Dynamically positions above the selection bounding box with safe padding, automatically flipping below if near the top viewport margin.
- **Instant AI Presets**: One-click actions for Explain, Summarize, Rewrite, Fix Grammar, Mindmap Generation, Table Extraction, and Custom Prompts.

### 6. Native OpenXML PowerPoint Presentation Engine (`.pptx`)
- **Direct ZIP Extraction**: Direct parsing of `.pptx` archives using `JSZip` and XML `DOMParser`.
- **Base64 Media Resolution**: Resolves slide relationship IDs (`rId`) and extracts internal media assets (`ppt/media/*`).
- **5 View Modes**: Stream Mode, Grid Sorter Mode, Stage Presenter Deck, Split Notes Mode, and Outline Mode.

### 7. Multi-Format Academic Document Workspace
- **MS Edge PDF Reader**: Embedded PDF reader with page thumbnails, text search, and Split PDF Note study mode.
- **Source Code Editor**: Syntax highlighted editor with line-number column and font size stepper.
- **CSV Data Grid**: Airtable-style data grid with column sorting, row search, inline cell editing, and Excel launcher.
- **Word DOCX Reader**: Mammoth-powered `.docx` paper canvas reader with printing.
- **3D Active Recall Flashcards**: Spaced repetition flashcard deck generated from note headings and Q&A pairs.

---

## Executable Installer Building Instructions

To package the standalone Windows executable installer (`.exe`), run the following command in the project root directory:

```bash
npm run dist
```

### Build Pipeline Actions:
1. Compiles TypeScript code (`tsc -b`).
2. Bundles production web assets via Vite (`vite build`).
3. Packages the desktop application into a standalone Windows NSIS installer using `electron-builder`.

### Output Location:
The compiled installer file will be located at:
`installer_dist/NoteStack Setup 1.0.0.exe`

---

## Installation & First Run

1. Download or locate `NoteStack Setup 1.0.0.exe` in `installer_dist/`.
2. Double-click `NoteStack Setup 1.0.0.exe` to run the NSIS Windows Setup wizard.
3. Once installation completes, NoteStack will launch automatically with desktop and start menu shortcuts created.

---

## System Requirements

- **Operating System**: Windows 10 or Windows 11 (64-bit)
- **RAM**: 4 GB minimum (8 GB recommended for 3D Knowledge Graph & PDF rendering)
- **Disk Space**: 250 MB free space

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Code2 } from 'lucide-react';
import ScreenshotFrame, { type ScreenshotSpec } from './ScreenshotFrame';

interface GuideTopic {
  id: string;
  num: string;
  title: string;
  logo: string;
  summary: string;
  steps: { title: string; detail: string }[];
  shortcuts?: { keys: string; label: string }[];
  screenshots: ScreenshotSpec[];
}

const TOPICS: GuideTopic[] = [
  {
    id: 'ai-workflow',
    num: '01',
    title: 'Vaults & AI Textbook Notes',
    logo: 'md.png',
    summary:
      'Every folder on disk is a noDir vault. Keep textbooks and syllabi alongside AI-generated Markdown notes with zero database locks.',
    steps: [
      {
        title: 'Open any local folder',
        detail:
          'Click the top-left vault pill to pick a folder or switch vaults. Use the 4-button toolbar to create files (Ctrl+N), cycle Sort (Name, Date, Type), Collapse/Expand folders, or search.',
      },
      {
        title: 'Generate .md notes with any AI agent',
        detail:
          'Open the same folder in Antigravity, Claude, Cursor, Gemini, or Codex and prompt it to write KaTeX + Mermaid study notes directly into ./notes/.',
      },
      {
        title: 'Drag & drop with Windows Explorer',
        detail:
          'Drag files in or out of the sidebar. Hovering over a collapsed folder auto-expands it—and closes it back if you cancel.',
      },
    ],
    shortcuts: [
      { keys: 'Ctrl + N', label: 'New File' },
      { keys: 'Ctrl + K', label: 'Quick Search' },
      { keys: 'Shift + Click', label: 'Expand All Folders' },
    ],
    screenshots: [
      {
        id: 'ig-vault',
        filename: 'markdown-table-preview.png',
        title: 'Vault Sidebar & Markdown Reader',
        description: '4-button sidebar toolbar, active sort badge, and clean Markdown notes.',
      },
    ],
  },
  {
    id: 'markdown-core',
    num: '02',
    title: 'Markdown, Mermaid & Read Aloud',
    logo: 'md.png',
    summary:
      'Built specifically for studying dense AI-generated notes with KaTeX math, full-fit Mermaid diagrams, Smart Outline, and offline narration.',
    steps: [
      {
        title: 'Preview, Split (with Sync), or Edit',
        detail:
          'Notes open in Preview by default. Switch to Split (with a standalone Sync scroll toggle) or Edit in CodeMirror 6 with fixed-width Save / Saved status.',
      },
      {
        title: 'Auto-widening typography & Smart Outline',
        detail:
          'Use A- / A+ to scale text (saved across sessions; >17px widens the page column proportionally). Toggle Outline to jump headings while ignoring code comments.',
      },
      {
        title: 'Full-fit Mermaid & 100% offline Read Aloud',
        detail:
          'Mermaid diagrams auto-fit inline with pan/zoom and fullscreen inspection. Read Aloud speaks with system voices, skipping TOC blocks and heading numbers.',
      },
    ],
    shortcuts: [
      { keys: 'Ctrl + S', label: 'Save Note' },
      { keys: 'A- / A+', label: 'Font & Width Scale' },
    ],
    screenshots: [
      {
        id: 'ig-katex',
        filename: 'markdown-katex-math.png',
        title: 'KaTeX Math & Read Aloud',
        description: 'Inline and display LaTeX derivations with saved reading scale.',
      },
      {
        id: 'ig-mermaid',
        filename: 'markdown-mermaid-diagram.png',
        title: 'Full-Fit Mermaid Diagrams',
        description: 'Inline flowcharts scaled to full bounds with pan/zoom.',
      },
    ],
  },
  {
    id: 'split-tabs',
    num: '03',
    title: 'Split Verification & Window Tabs',
    logo: 'pdf.png',
    summary:
      'Verify every formula and syllabus point by opening your source PDF or slides right beside your Markdown notes.',
    steps: [
      {
        title: 'Toggle 2-Pane Split Screen',
        detail:
          'Press Ctrl+\\ or click the top-right layout button to pair your Markdown notes on one side with a textbook PDF, slide deck, or YouTube lecture on the other.',
      },
      {
        title: 'Detach & move tabs across windows',
        detail:
          'Drag any tab vertically out of the tab bar to pop it into a new window or drop it into another noDir window. Press Ctrl+Shift+N for a blank window.',
      },
    ],
    shortcuts: [
      { keys: 'Ctrl + \\', label: '2-Pane Split' },
      { keys: 'Ctrl + Tab', label: 'Cycle Tabs' },
      { keys: 'Ctrl + 1..9', label: 'Jump to Tab' },
    ],
    screenshots: [
      {
        id: 'ig-split',
        filename: 'pdf-split-screen.png',
        title: '2-Pane Split — Notes + Source PDF',
        description: 'Cross-check derivations and syllabus topics side by side.',
      },
    ],
  },
  {
    id: 'reference-docs',
    num: '04',
    title: 'Reference PDF, Word, PPT & Excel',
    logo: 'docs.png',
    summary:
      'Native Rust document engines (hayro, wordcraft, deckcraft, craft-xlsx) open your reference files fast with crisp zoom and text selection.',
    steps: [
      {
        title: 'PDF (.pdf) & Word (.docx)',
        detail:
          'High-DPI rendering with smooth pinch-to-zoom, accurate drag-to-copy text selection, and Ctrl+F full-document search with highlighted matches.',
      },
      {
        title: 'PowerPoint (.pptx) & Slideshow',
        detail:
          'Native deckcraft slide rendering with selectable slide text and a dedicated Fullscreen Slideshow presentation mode.',
      },
      {
        title: 'Excel (.xlsx) & CSV (.csv)',
        detail:
          'Multi-sheet Rust spreadsheet grids with live cell value/formula inspection, filtering, and one-click CSV export.',
      },
    ],
    shortcuts: [
      { keys: 'Ctrl + F', label: 'Search PDF / Word' },
      { keys: 'Pinch', label: 'Smooth Zoom' },
    ],
    screenshots: [
      {
        id: 'ig-pdf',
        filename: 'pdf-search-highlights.png',
        title: 'PDF Search & Text Selection',
        description: 'High-DPI Rust rendering with match highlights.',
      },
      {
        id: 'ig-docx',
        filename: 'docx-search-selection.png',
        title: 'Word Document Viewer',
        description: 'Crisp wordcraft layout with search & copy.',
      },
      {
        id: 'ig-pptx',
        filename: 'pptx-slide-viewer.png',
        title: 'PowerPoint & Slideshow',
        description: 'Native deckcraft slides with fullscreen mode.',
      },
      {
        id: 'ig-xlsx',
        filename: 'xlsx-cell-inspector.png',
        title: 'Excel & CSV Grid',
        description: 'Rust-parsed sheet grid & cell inspector.',
      },
    ],
  },
  {
    id: 'code-jupyter',
    num: '05',
    title: 'Code IDE, Terminal & Jupyter',
    logo: 'ipunb.png',
    summary:
      'Run code snippets and Python notebooks right inside your study vault without switching apps.',
    steps: [
      {
        title: 'CodeMirror 6 IDE & Shell Terminal',
        detail:
          'Edit Python, TypeScript, Rust, C/C++, Java, HTML, CSS, JSON, and SQL with custom syntax themes, fixed Save/Saved status, and an integrated Run / Terminal drawer.',
      },
      {
        title: 'Persistent Python Jupyter (.ipynb) Kernel',
        detail:
          'Execute Python cells locally with dark-themed code cells, inline matplotlib plots, LaTeX Markdown cells, and clean error traceback cards.',
      },
    ],
    shortcuts: [{ keys: 'Ctrl + S', label: 'Save Code / Notebook' }],
    screenshots: [
      {
        id: 'ig-code',
        filename: 'code-editor-terminal.png',
        title: 'CodeMirror 6 & Terminal',
        description: 'Syntax-highlighted editing with integrated shell.',
      },
      {
        id: 'ig-jupyter',
        filename: 'jupyter-notebook-plot.png',
        title: 'Jupyter Notebook & Plots',
        description: 'Local Python kernel with inline matplotlib charts.',
      },
    ],
  },
  {
    id: 'media-youtube',
    num: '06',
    title: 'Studio Audio, Video & YouTube',
    logo: 'music.png',
    summary:
      'Listen to local audio in a studio turntable player, watch videos distraction-free, or organize lecture playlists in .yt files.',
    steps: [
      {
        title: 'Studio CD Audio Player (.mp3, .flac, .wav)',
        detail:
          '316px spinning CD disc with album art, -10s/+10s skip, A–B loop, Sleep Timer, speed controls (0.5x–2x), minimal Up Next queue, and native Windows noDir media controls.',
      },
      {
        title: 'YouTube Study Notes (.yt) & Video/Image Viewers',
        detail:
          'Paste a video or playlist URL into .yt files to auto-advance through lectures. Opening images, audio, or video from Explorer loads sibling folder media without overwriting vault tabs.',
      },
    ],
    shortcuts: [
      { keys: 'Space', label: 'Play / Pause Audio' },
      { keys: '← / →', label: 'Skip -5s / +5s' },
      { keys: 'M', label: 'Mute' },
    ],
    screenshots: [
      {
        id: 'ig-audio',
        filename: 'cd-audio-player.png',
        title: 'Studio CD Audio Player',
        description: 'Album art, A-B loop, sleep timer & minimal Up Next.',
      },
      {
        id: 'ig-yt',
        filename: 'youtube-playlist-viewer.png',
        title: 'YouTube Playlist Study Notes',
        description: 'Import playlists and take notes alongside lectures.',
      },
    ],
  },
  {
    id: 'graph-summary',
    num: '07',
    title: '2D Vault Graph, Summary & Explorer',
    logo: 'image.png',
    summary:
      'See your entire folder hierarchy and [[wiki-links]] in a calm, pre-settled 2D graph or inspect vault analytics.',
    steps: [
      {
        title: 'Pre-settled 2D Vault Graph',
        detail:
          'Opens immediately in a clean radial layout with no physics scatter. Double-click any folder node (or click Open) to browse its files in a Large-Icon Explorer overlay.',
      },
      {
        title: 'Summary Dashboard & Large-Icon Folders',
        detail:
          'Inspect File Types, Hub Notes, Folder density, Storage footprint, Recently Modified files, Starred Quick Access, and clickable Vault Folders.',
      },
    ],
    screenshots: [
      {
        id: 'ig-graph',
        filename: 'dashboard-graph.png',
        title: '2D Vault Knowledge Graph',
        description: 'Pre-settled radial graph of folders and [[wiki-links]].',
      },
      {
        id: 'ig-summary',
        filename: 'dashboard-summary.png',
        title: 'Vault Summary Dashboard',
        description: 'Analytics, starred notes & large-icon folder explorer.',
      },
    ],
  },
  {
    id: 'explorer-themes',
    num: '08',
    title: 'Explorer Launch, Themes & Scale',
    logo: 'txt.png',
    summary:
      'Set noDir as your default Windows viewer for instant launches, custom file-type icons, 4 themes, and 75%–150% UI scaling.',
    steps: [
      {
        title: 'Instant File Explorer launch & External handoff',
        detail:
          'Opening a file from Windows Explorer launches cleanly with no sidebar animation. Clicking External opens Windows’ "Open with" app chooser when noDir is default.',
      },
      {
        title: '4 Desktop Themes & Global UI Scale',
        detail:
          'Switch between Full Black, Dark (neutral charcoal), Sepia, and Light in the app header, or scale icons and text from 75% to 150% in Settings.',
      },
    ],
    shortcuts: [
      { keys: 'Ctrl + B', label: 'Toggle Sidebar' },
      { keys: 'Ctrl + Shift + N', label: 'New Blank Window' },
    ],
    screenshots: [
      {
        id: 'ig-explorer',
        filename: 'image-viewer.png',
        title: 'Clean Single-File & Media Viewing',
        description: 'Distraction-free viewing with pinch-to-zoom and subfolder browsing.',
      },
    ],
  },
];

export default function InteractiveGuide() {
  const [activeIdx, setActiveIdx] = useState(0);
  const topic = TOPICS[activeIdx] || TOPICS[0];
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

  return (
    <div className="ig-layout">
      {/* Left Interactive Chapter Rail */}
      <aside className="ig-rail" aria-label="Guide Chapters">
        <div className="ig-rail-label">Chapters</div>
        {TOPICS.map((item, idx) => {
          const isActive = idx === activeIdx;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`ig-rail-btn ${isActive ? 'active' : ''}`}
            >
              <img
                src={`${basePath}/file-logos/${item.logo}`}
                alt=""
                className="ig-rail-logo"
              />
              <span className="ig-rail-num">{item.num}</span>
              <span className="ig-rail-title">{item.title}</span>
            </button>
          );
        })}
      </aside>

      {/* Right Animated Stage */}
      <div key={topic.id} className="ig-stage">
        <div className="ig-stage-top">
          <img
            src={`${basePath}/file-logos/${topic.logo}`}
            alt={topic.title}
            className="ig-stage-logo"
          />
          <div>
            <div className="guide-chapter-tag">Chapter {topic.num}</div>
            <h2>{topic.title}</h2>
          </div>
        </div>

        <p className="ig-summary">{topic.summary}</p>

        <div className="guide-steps">
          {topic.steps.map((step, i) => (
            <div key={step.title} className="guide-step">
              <span className="guide-step-num">0{i + 1}</span>
              <div className="guide-step-body">
                <strong>{step.title}</strong>
                <p>{step.detail}</p>
              </div>
            </div>
          ))}
        </div>

        {topic.shortcuts && topic.shortcuts.length > 0 && (
          <div className="ig-shortcuts">
            {topic.shortcuts.map((sc) => (
              <div key={sc.keys} className="ig-shortcut-pill">
                <span className="kbd">{sc.keys}</span>
                <span>{sc.label}</span>
              </div>
            ))}
          </div>
        )}

        <div
          className={topic.screenshots.length > 1 ? 'guide-shot-grid' : 'guide-shot'}
          style={{ marginTop: 22 }}
        >
          {topic.screenshots.map((shot) => (
            <ScreenshotFrame key={shot.id} spec={shot} />
          ))}
        </div>

        <div className="ig-footer-nav">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={activeIdx === 0}
            onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
            style={{ opacity: activeIdx === 0 ? 0.4 : 1 }}
          >
            <ArrowLeft size={14} /> Previous
          </button>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {activeIdx < TOPICS.length - 1 ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setActiveIdx((i) => Math.min(TOPICS.length - 1, i + 1))}
              >
                Next: {TOPICS[activeIdx + 1].title} <ArrowRight size={14} />
              </button>
            ) : (
              <Link href="/docs" className="btn btn-primary">
                <Code2 size={14} /> Open-Source Docs
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

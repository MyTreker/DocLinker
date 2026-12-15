import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { renderMermaidDiagramsInContainer } from '../utils/mermaidEngine';
import { MarkdownSourceEditor, type MarkdownSourceHandle } from './MarkdownSourceEditor';
import {
  Save,
  Check,
  Eye,
  Edit3,
  Columns,
  ListFilter,
  CheckCircle2,
  Layers,
  FileText,
  Undo2,
  Redo2,
  Volume2,
  Search,
  X,
  Link2,
  Unlink2
} from 'lucide-react';
import type { FileItem, ReadingSettings } from '../types';
import { 
  renderMarkdownToHtml, 
  extractTableOfContents, 
  getTaskProgress 
} from '../utils/markdownUtils';
import { getFileState, saveFileState, debouncedSaveFileState, getSaveStateSettings, type FileState } from '../utils/stateMemory';
import { TtsPlayerPanel } from './TtsPlayerPanel';
import type { ParagraphInfo } from '../utils/geminiTtsService';

// Isolate rendered HTML in a memoized component so React never resets inner Mermaid SVGs during selection re-renders
const RenderedMarkdownContent = React.memo<{ html: string; fontSize: number }>(({ html, fontSize }) => {
  const dangerouslySetInnerHTML = useMemo(() => ({ __html: html }), [html]);
  return (
    <div 
      className="rendered-markdown rendered-markdown-content"
      style={{ fontSize: `${fontSize}px` }}
      dangerouslySetInnerHTML={dangerouslySetInnerHTML} 
    />
  );
});
RenderedMarkdownContent.displayName = 'RenderedMarkdownContent';

interface MarkdownViewerProps {
  file: FileItem;
  onContentChange: (newContent: string) => void;
  settings: ReadingSettings;
  onToggleBionic?: () => void;
  onOpenFlashcards?: () => void;
  onOpenFile?: (fileName: string) => void;
  viewMode: 'edit' | 'preview' | 'split';
  isActive?: boolean;
}

export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({
  file,
  onContentChange,
  settings,
  onToggleBionic: _onToggleBionic,
  onOpenFlashcards: _onOpenFlashcards,
  onOpenFile,
  viewMode,
  isActive = true
}) => {
  const [isSaved, setIsSaved] = useState<boolean>(true);
  const [activeMode, setActiveMode] = useState<'preview' | 'edit' | 'split'>('preview');
  const [splitPercent, setSplitPercent] = useState<number>(50);
  const [syncScroll, setSyncScroll] = useState<boolean>(true);
  const [content, setContent] = useState<string>(file.content || '');
  const [canUndo, setCanUndo] = useState<boolean>(false);
  const [canRedo, setCanRedo] = useState<boolean>(false);

  const sourceRef = useRef<MarkdownSourceHandle>(null);
  const editorPaneRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const splitDragRef = useRef<{ active: boolean; pct: number }>({ active: false, pct: 50 });
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncSourceRef = useRef<'none' | 'editor' | 'preview'>('none');
  const lastSavedContentRef = useRef<string>(file.content || '');

  const [fontSize, setFontSize] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('notestack_md_font_size_v1'));
      if (Number.isFinite(saved) && saved >= 12 && saved <= 26) return saved;
    } catch {}
    return 16;
  });

  useEffect(() => {
    try {
      localStorage.setItem('notestack_md_font_size_v1', String(fontSize));
    } catch {}
  }, [fontSize]);
  const [showToc, setShowToc] = useState<boolean>(false);
  const [tocFilter, setTocFilter] = useState<string>('');
  const [activeTocIndex, setActiveTocIndex] = useState<number>(0);
  const [activeLine, setActiveLine] = useState<number>(1);

  // Local Read Aloud State
  const [showTtsPlayer, setShowTtsPlayer] = useState<boolean>(false);

  // Clean & Simple Section Highlighting Handlers for Read Aloud
  const clearDomSectionHighlight = useCallback((previewEl: HTMLElement | null) => {
    if (!previewEl) return;
    const activeBlocks = previewEl.querySelectorAll('.tts-section-reading-active');
    activeBlocks.forEach(b => b.classList.remove('tts-section-reading-active'));

    const badges = previewEl.querySelectorAll('.tts-section-badge');
    badges.forEach(b => b.remove());
  }, []);

  const updateDomSectionHighlight = useCallback((
    previewEl: HTMLElement | null,
    paraInfo?: ParagraphInfo
  ) => {
    if (!previewEl) return;

    // 1. Clear previous active section highlights & badges
    clearDomSectionHighlight(previewEl);
    if (!paraInfo) return;

    // 2. Direct 1:1 DOM index match (eliminates duplicate-word jumping completely)
    const directEl = previewEl.querySelector<HTMLElement>(`[data-tts-idx="${paraInfo.index}"]`);
    if (directEl) {
      directEl.classList.add('tts-section-reading-active');
      const badge = document.createElement('span');
      badge.className = 'tts-section-badge';
      badge.innerHTML = '<span class="tts-badge-dot"></span>Reading';
      directEl.appendChild(badge);
      directEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    // 3. Fallback: Query renderable structural block nodes inside preview pane
    const blocks = Array.from(
      previewEl.querySelectorAll<HTMLElement>(
        'p, h1, h2, h3, h4, h5, h6, li, pre, tr, .study-callout-title, .bq-card'
      )
    );
    if (blocks.length === 0) return;

    let targetBlock: HTMLElement | null = null;

    // Helper to normalize text for matching (strips non-alphanumeric unicode characters & lowercase)
    const normalizeForMatching = (text: string): string => {
      if (!text) return '';
      return text
        .toLowerCase()
        .replace(/<[^>]*>/g, '')
        .replace(/[^\p{L}\p{N}]/gu, '')
        .trim();
    };

    const targetMatch = paraInfo.rawMatchText || paraInfo.cleanText || paraInfo.rawText || '';
    const normTarget = normalizeForMatching(targetMatch);
    const normClean = normalizeForMatching(paraInfo.cleanText || '');
    if (!normTarget && !normClean) return;

    let bestBlock: HTMLElement | null = null;
    let maxScore = -1;
    const paraIndex = paraInfo.index ?? 0;

    for (let i = 0; i < blocks.length; i++) {
      const el = blocks[i];
      const textContent = el.textContent || '';
      if (!textContent.trim()) continue;

      const normCand = normalizeForMatching(textContent);
      if (!normCand) continue;

      let score = 0;

      // 1. Exact Match against rawMatchText or cleanText
      if (normCand === normTarget) {
        score = 10000 + normCand.length;
      } else if (normClean && normCand === normClean) {
        score = 9500 + normCand.length;
      }
      // 2. Prefix / Inclusion Match
      else if (normCand.startsWith(normTarget) || normTarget.startsWith(normCand)) {
        score = 8000 - Math.abs(normCand.length - normTarget.length);
      } else if (normClean && (normCand.startsWith(normClean) || normClean.startsWith(normCand))) {
        score = 7500 - Math.abs(normCand.length - normClean.length);
      } else if (normCand.includes(normTarget) || normTarget.includes(normCand)) {
        score = 5000 - Math.abs(normCand.length - normTarget.length);
      } else if (normClean && (normCand.includes(normClean) || normClean.includes(normCand))) {
        score = 4500 - Math.abs(normCand.length - normClean.length);
      }
      // 3. Sub-slice Overlap (first 15 chars)
      else if (normTarget.length >= 8 && normCand.length >= 8 && normCand.slice(0, 12) === normTarget.slice(0, 12)) {
        score = 4000 + 12;
      }

      if (score > 0) {
        // Leaf Node Preference Bonus: Extra weight for specific child nodes (e.g. <p> inside <li> or <blockquote>)
        const hasChildCandidate = Array.from(el.children).some(child =>
          blocks.includes(child as HTMLElement)
        );
        if (!hasChildCandidate) {
          score += 500;
        }

        // Positional Proximity Weighting
        const candRatio = i / blocks.length;
        const paraRatio = paraIndex / Math.max(1, blocks.length);
        const dist = Math.abs(candRatio - paraRatio);
        score += Math.max(0, 100 - dist * 100);

        if (score > maxScore) {
          maxScore = score;
          bestBlock = el;
        }
      }
    }

    if (bestBlock) {
      targetBlock = bestBlock;
    }

    // Fallback: If index is in range, use index block
    if (!targetBlock && typeof paraInfo.index === 'number' && paraInfo.index >= 0 && paraInfo.index < blocks.length) {
      targetBlock = blocks[paraInfo.index];
    }

    // 3. Apply sleek, normal, simple UI section highlight
    if (targetBlock) {
      targetBlock.classList.add('tts-section-reading-active');

      // Create minimalist floating reading badge
      const badge = document.createElement('span');
      badge.className = 'tts-section-badge';
      badge.innerHTML = '<span class="tts-badge-dot"></span>Reading';
      targetBlock.appendChild(badge);

      // Smooth viewport auto-centering
      targetBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [clearDomSectionHighlight]);

  const currentScrollTopRef = useRef<number>(0);
  const undoDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isDuplicateTab = Boolean(file.isDuplicate || (file.tabId && file.tabId.includes('_dup_')));
  const fileKey = file.fullPath || file.id;

  const isRestoringRef = useRef<boolean>(true);

  // Restore scroll position & view mode when active file changes
  useLayoutEffect(() => {
    const newContent = file.content || '';
    lastSavedContentRef.current = newContent;
    setContent(newContent);
    setIsSaved(true);
    setCanUndo(false);
    setCanRedo(false);
    isRestoringRef.current = true;

    const saveSet = getSaveStateSettings();
    const saved: FileState = (!isDuplicateTab && saveSet.mdEnabled) ? getFileState(fileKey) : {};
    const targetScrollTop = saved.scrollTop;

    if (saved.viewMode && (saved.viewMode === 'preview' || saved.viewMode === 'edit' || saved.viewMode === 'split')) {
      setActiveMode(saved.viewMode as 'preview' | 'edit' | 'split');
    }

    if (targetScrollTop && targetScrollTop > 0) {
      const applyScroll = () => {
        sourceRef.current?.setScrollTop(targetScrollTop);
        if (previewRef.current) previewRef.current.scrollTop = targetScrollTop;
      };

      applyScroll();
      requestAnimationFrame(applyScroll);

      const t1 = setTimeout(applyScroll, 80);
      const t2 = setTimeout(() => {
        applyScroll();
        isRestoringRef.current = false;
      }, 220);

      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    } else {
      isRestoringRef.current = false;
    }
  }, [file.id, fileKey, isDuplicateTab]);

  // Save state on unmount / tab switch
  useEffect(() => {
    return () => {
      if (!isDuplicateTab) {
        saveFileState(fileKey, {
          scrollTop: currentScrollTopRef.current,
          viewMode: activeMode,
          activeLine,
        });
      }
    };
  }, [fileKey, isDuplicateTab, activeMode, activeLine]);

  // Sync content state only when file.content changes externally from disk/AI
  useEffect(() => {
    if (file.content !== undefined && file.content !== lastSavedContentRef.current) {
      lastSavedContentRef.current = file.content;
      setContent(file.content);
      setIsSaved(true);
    }
  }, [file.content]);

  const handleEditorScroll = useCallback(
    (scrollTop: number, scrollRatio: number) => {
      currentScrollTopRef.current = scrollTop;

      if (!isRestoringRef.current && !isDuplicateTab) {
        const saveSet = getSaveStateSettings();
        if (saveSet.strategy !== 'on_close_only') {
          debouncedSaveFileState(fileKey, {
            scrollTop,
            viewMode: activeMode,
            activeLine,
          });
        }
      }

      if (syncScroll && activeMode === 'split' && previewRef.current && syncSourceRef.current !== 'preview') {
        syncSourceRef.current = 'editor';
        const previewEl = previewRef.current;
        const max = previewEl.scrollHeight - previewEl.clientHeight;
        if (max > 0) {
          previewEl.scrollTop = scrollRatio * max;
        }
        if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
        syncTimerRef.current = setTimeout(() => {
          syncSourceRef.current = 'none';
        }, 60);
      }
    },
    [activeMode, activeLine, fileKey, isDuplicateTab, syncScroll],
  );

  // Intercept clicks on links inside preview pane
  const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const anchor = target.closest('a');

    if (anchor) {
      const href = anchor.getAttribute('href');
      if (href) {
        // 1. Handle internal heading / footnote anchors smoothly inside NoteStack
        if (href.startsWith('#')) {
          e.preventDefault();
          const targetId = href.substring(1);
          const targetEl = previewRef.current?.querySelector(`[id="${targetId}"]`);
          if (targetEl) {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          return;
        }

        // 2. Force HTTP/HTTPS/mailto links to open in the user's default external browser
        if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) {
          e.preventDefault();
          if (window.electronAPI?.openExternalUrl) {
            window.electronAPI.openExternalUrl(href);
          } else {
            window.open(href, '_blank', 'noopener,noreferrer');
          }
          return;
        }

        // 3. Handle Internal Markdown Note & Local File Links (e.g. 1.1_Fundamental_Network_Concepts.md)
        e.preventDefault();
        const rawHref = decodeURIComponent(href);

        if (onOpenFile) {
          onOpenFile(rawHref);
        }
      }
    }
  };

  const handlePreviewScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const previewEl = e.currentTarget;
    const scrollTop = previewEl.scrollTop;

    if (!isRestoringRef.current && !isDuplicateTab) {
      currentScrollTopRef.current = scrollTop;
      const saveSet = getSaveStateSettings();
      if (saveSet.strategy !== 'on_close_only') {
        debouncedSaveFileState(fileKey, { scrollTop, viewMode: activeMode });
      }
    }

    if (syncScroll && activeMode === 'split' && sourceRef.current && syncSourceRef.current !== 'editor') {
      syncSourceRef.current = 'preview';
      const max = previewEl.scrollHeight - previewEl.clientHeight;
      const scrollRatio = max > 0 ? scrollTop / max : 0;
      sourceRef.current.setScrollRatio(scrollRatio);
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        syncSourceRef.current = 'none';
      }, 60);
    }
  };

  // Sync view mode when header bar viewMode prop changes
  useEffect(() => {
    if (viewMode === 'edit' || viewMode === 'split' || viewMode === 'preview') {
      setActiveMode(viewMode);
    }
  }, [viewMode]);



  // Compute live rendered HTML & Outline
  const renderedHtml = useMemo(() => {
    return renderMarkdownToHtml(content, settings.bionicReading);
  }, [content, settings.bionicReading]);

  // Live instant Mermaid diagram renderer (renders automatically without refresh)
  useEffect(() => {
    if (!previewRef.current || isActive === false) return;

    // Immediate initial scan
    renderMermaidDiagramsInContainer(previewRef.current);

    // Debounced live typing trigger
    const timer = setTimeout(() => {
      if (previewRef.current) {
        renderMermaidDiagramsInContainer(previewRef.current);
      }
    }, 120);

    return () => clearTimeout(timer);
  }, [renderedHtml, activeMode, viewMode, settings.theme, isActive]);

  const wordCount = useMemo(() => {
    return content.trim() ? content.trim().split(/\s+/).length : 0;
  }, [content]);

  const tocItems = useMemo(() => {
    return extractTableOfContents(content);
  }, [content]);

  const taskProgress = useMemo(() => {
    return getTaskProgress(content);
  }, [content]);

  const lineCount = useMemo(() => {
    return content.split('\n').length;
  }, [content]);

  const scrollToHeading = useCallback((id: string, text: string, line?: number, tocIdx?: number) => {
    if (typeof tocIdx === 'number') {
      setActiveTocIndex(tocIdx);
    }
    requestAnimationFrame(() => {
      const cleanId = id.replace(/^#/, '').trim();
      const slug = cleanId.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '');

      // 1. Scroll Preview Pane to target heading (supporting duplicate heading names via occurrence order)
      if (previewRef.current) {
        let headingEl: HTMLElement | null = null;
        if (typeof tocIdx === 'number') {
          const sameIdIndices: number[] = [];
          tocItems.forEach((t, i) => {
            if (t.id === id || t.id === `heading-${slug}`) sameIdIndices.push(i);
          });
          const occurrence = Math.max(0, sameIdIndices.indexOf(tocIdx));
          const matchingEls = Array.from(
            previewRef.current.querySelectorAll(`[id="${cleanId}"], [id="heading-${cleanId}"], [id="${slug}"], [id="heading-${slug}"]`)
          ) as HTMLElement[];
          if (matchingEls.length > occurrence) {
            headingEl = matchingEls[occurrence];
          }
        }

        if (!headingEl) {
          headingEl = (
            previewRef.current.querySelector(`[id="${cleanId}"]`) ||
            previewRef.current.querySelector(`[id="heading-${cleanId}"]`) ||
            previewRef.current.querySelector(`[id="${slug}"]`) ||
            previewRef.current.querySelector(`[id="heading-${slug}"]`)
          ) as HTMLElement | null;
        }

        if (!headingEl) {
          const headings = previewRef.current.querySelectorAll('h1, h2, h3, h4, h5, h6, .study-heading-section');
          headings.forEach(h => {
            if (!headingEl && h.textContent && h.textContent.toLowerCase().trim().includes(text.toLowerCase().trim())) {
              headingEl = h as HTMLElement;
            }
          });
        }

        if (headingEl) {
          headingEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }

      // 2. Scroll Source Editor directly to exact heading line (or fallback text search)
      if (sourceRef.current) {
        if (typeof line === 'number' && line > 0) {
          sourceRef.current.scrollToLine(line);
        } else {
          const lines = content.split('\n');
          const cleanTargetText = text.toLowerCase().trim();
          const cleanIdText = cleanId.replace(/^heading-/, '').replace(/-/g, ' ').toLowerCase().trim();
          let targetLineIdx = -1;

          for (let i = 0; i < lines.length; i++) {
            const l = lines[i].toLowerCase();
            if (l.startsWith('#') && (l.includes(cleanTargetText) || (cleanIdText && l.includes(cleanIdText)))) {
              targetLineIdx = i;
              break;
            }
          }

          if (targetLineIdx !== -1) {
            sourceRef.current.scrollToLine(targetLineIdx + 1);
          }
        }
      }
    });
  }, [content, tocItems]);

  // Track active heading in Outline as the user scrolls Preview or moves cursor in Edit mode
  useEffect(() => {
    if (!showToc || tocItems.length === 0) return;

    if (activeMode === 'edit') {
      let currentIdx = 0;
      for (let i = 0; i < tocItems.length; i++) {
        if ((tocItems[i].line || 0) <= activeLine) {
          currentIdx = i;
        } else {
          break;
        }
      }
      setActiveTocIndex(currentIdx);
      return;
    }

    const container = previewRef.current;
    if (!container) return;

    const updateActiveOnScroll = () => {
      const headingEls = Array.from(container.querySelectorAll('h1, h2, h3, h4, h5, h6')) as HTMLElement[];
      if (headingEls.length === 0) return;
      const topThreshold = container.getBoundingClientRect().top + 90;
      let activeDomIdx = 0;
      for (let i = 0; i < headingEls.length; i++) {
        if (headingEls[i].getBoundingClientRect().top <= topThreshold) {
          activeDomIdx = i;
        } else {
          break;
        }
      }
      setActiveTocIndex(Math.min(activeDomIdx, tocItems.length - 1));
    };

    updateActiveOnScroll();
    container.addEventListener('scroll', updateActiveOnScroll, { passive: true });
    return () => container.removeEventListener('scroll', updateActiveOnScroll);
  }, [showToc, tocItems, activeMode, activeLine, renderedHtml]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      if (undoDebounceRef.current) clearTimeout(undoDebounceRef.current);
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, []);

  // Event listener for in-document markdown links ([Text](#heading-id)) & 1-Click Code Copy buttons
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;

      // Handle in-body anchor links like [Summary](#summary) or [Back to Top](#heading-1)
      const anchor = target.closest('a') as HTMLAnchorElement;
      if (anchor) {
        const href = anchor.getAttribute('href');
        if (href && href.includes('#')) {
          e.preventDefault();
          const targetHash = href.substring(href.indexOf('#') + 1).trim();
          if (targetHash) {
            scrollToHeading(targetHash, anchor.textContent || targetHash);
            return;
          }
        }
      }

      // Handle copy code button
      const copyBtn = target.closest('.copy-code-btn') as HTMLElement;
      if (copyBtn) {
        const rawCode = copyBtn.getAttribute('data-code');
        if (rawCode) {
          const decoded = decodeURIComponent(rawCode);
          navigator.clipboard.writeText(decoded);
          const originalText = copyBtn.innerHTML;
          copyBtn.innerHTML = '✓ Copied!';
          copyBtn.classList.add('copied');
          setTimeout(() => {
            copyBtn.innerHTML = originalText;
            copyBtn.classList.remove('copied');
          }, 2000);
        }
      }
    };

    const previewEl = previewRef.current;
    if (previewEl) {
      previewEl.addEventListener('click', handleDocumentClick);
    }
    document.addEventListener('click', handleDocumentClick);

    return () => {
      if (previewEl) previewEl.removeEventListener('click', handleDocumentClick);
      document.removeEventListener('click', handleDocumentClick);
    };
  }, [scrollToHeading]);

  // ── Undo/Redo Engine Triggers ──
  const handleUndo = useCallback(() => {
    sourceRef.current?.undo();
  }, []);

  const handleRedo = useCallback(() => {
    sourceRef.current?.redo();
  }, []);

  const handleManualSave = useCallback(() => {
    lastSavedContentRef.current = content;
    onContentChange(content);
    setIsSaved(true);
  }, [content, onContentChange]);

  const handleSourceChange = useCallback((nextText: string) => {
    setContent(nextText);
    setIsSaved(nextText === lastSavedContentRef.current);
  }, []);

  // ── Global Save Shortcut (Ctrl+S) ──
  useEffect(() => {
    if (!isActive) return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleManualSave();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isActive, handleManualSave]);

  const handleSplitPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture?.(e.pointerId);
    splitDragRef.current.active = true;
    target.classList.add('dragging');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, []);

  const handleSplitPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!splitDragRef.current.active || !workspaceRef.current || !editorPaneRef.current) return;
    const rect = workspaceRef.current.getBoundingClientRect();
    const tocEl = workspaceRef.current.querySelector('.outline-toc-sidebar') as HTMLElement | null;
    const tocWidth = tocEl ? tocEl.offsetWidth : 0;
    const availWidth = Math.max(200, rect.width - tocWidth);
    const relX = e.clientX - (rect.left + tocWidth);
    const pct = Math.max(20, Math.min(80, (relX / availWidth) * 100));
    splitDragRef.current.pct = pct;
    editorPaneRef.current.style.flex = `0 0 ${pct}%`;
    editorPaneRef.current.style.width = `${pct}%`;
  }, []);

  const handleSplitPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!splitDragRef.current.active) return;
    splitDragRef.current.active = false;
    e.currentTarget.classList.remove('dragging');
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    setSplitPercent(splitDragRef.current.pct);
  }, []);


  return (
    <div className="viewer-shell">
      {/* ── Sleek Uniform Toolbar Header Ribbon ────────────────────────────────────────── */}
      <div className="viewer-toolbar">
        {/* View Mode Switcher Segmented Control */}
        <div className="mode-pill-container">
          <button 
            className={`mode-pill ${activeMode === 'preview' ? 'active' : ''}`}
            onClick={() => setActiveMode('preview')}
            title="Preview Reader Mode"
          >
            <Eye size={12} /> Preview
          </button>

          <button 
            className={`mode-pill ${activeMode === 'split' ? 'active' : ''}`}
            onClick={() => setActiveMode('split')}
            title="Split Editor & Live Preview"
          >
            <Columns size={12} /> Split
          </button>

          <button 
            className={`mode-pill ${activeMode === 'edit' ? 'active' : ''}`}
            onClick={() => setActiveMode('edit')}
            title="Markdown Source Editor"
          >
            <Edit3 size={12} /> Edit
          </button>
        </div>

        {activeMode === 'split' && (
          <button
            type="button"
            className={`tool-btn ${syncScroll ? 'active' : ''}`}
            onClick={() => setSyncScroll((s) => !s)}
            title={syncScroll ? 'Scroll Sync: On (Click to disable)' : 'Scroll Sync: Off (Click to enable)'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '4px 10px',
              borderRadius: 6,
              fontSize: '0.73rem',
              fontWeight: 600,
              border: '1px solid var(--border-color)',
              background: syncScroll ? 'var(--bg-surface-elevated)' : 'transparent',
              color: syncScroll ? 'var(--text-main)' : 'var(--text-dim)',
              transition: 'all 0.15s ease'
            }}
          >
            {syncScroll ? <Link2 size={12} /> : <Unlink2 size={12} />}
            <span>Sync</span>
          </button>
        )}

        <span className="toolbar-sep" />

        {/* Undo / Redo / Save */}
        <div className="toolbar-group">
          <button className="tool-btn icon-only" onClick={handleUndo} disabled={!canUndo} title="Undo (Ctrl+Z)" style={{ opacity: canUndo ? 1 : 0.35 }}>
            <Undo2 size={13} />
          </button>
          <button className="tool-btn icon-only" onClick={handleRedo} disabled={!canRedo} title="Redo (Ctrl+Y)" style={{ opacity: canRedo ? 1 : 0.35 }}>
            <Redo2 size={13} />
          </button>
          <button className={`tool-btn save-btn ${isSaved ? 'saved' : 'pending'}`} onClick={handleManualSave} title="Save File (Ctrl+S)">
            {isSaved ? <Check size={13} /> : <Save size={13} />}
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>
        </div>

        {/* Right Study Utilities */}
        <div className="toolbar-right">
          {/* Font Size Adjuster Stepper */}
          <div className="font-size-stepper">
            <button className="font-btn" onClick={() => setFontSize(Math.max(12, fontSize - 1))} title="Decrease font size">A-</button>
            <span className="font-val">{fontSize}</span>
            <button className="font-btn" onClick={() => setFontSize(Math.min(26, fontSize + 1))} title="Increase font size">A+</button>
          </div>

          {/* Local Read Aloud Button */}
          <button
            className={`tool-btn ${showTtsPlayer ? 'active' : ''}`}
            onClick={() => setShowTtsPlayer(!showTtsPlayer)}
            title="Local System Read Aloud (100% Offline)"
          >
            <Volume2 size={13} style={{ color: showTtsPlayer ? '#10b981' : 'inherit' }} />
            <span>Read Aloud</span>
          </button>

          {tocItems.length > 0 && (
            <button 
              className={`tool-btn ${showToc ? 'active' : ''}`}
              onClick={() => setShowToc(!showToc)}
              title="Toggle Chapter Outline Sidebar"
            >
              <ListFilter size={13} style={{ color: showToc ? 'var(--primary)' : 'inherit' }} />
              <span>Outline</span>
            </button>
          )}
        </div>
      </div>

      {/* Embedded Local Read Aloud Player Card (Sleek Section Reading Indicator) */}
      {showTtsPlayer && (
        <TtsPlayerPanel
          file={file}
          previewRef={previewRef}
          renderedHtml={renderedHtml}
          onClose={() => {
            setShowTtsPlayer(false);
            clearDomSectionHighlight(previewRef.current);
          }}
          onParagraphChange={(paraInfo) => {
            updateDomSectionHighlight(previewRef.current, paraInfo);
          }}
        />
      )}

      {/* ── Main Workspace Body ────────────────────────────────────────── */}
      <div ref={workspaceRef} className="viewer-workspace">
        {/* Collapsible Outline TOC Sidebar */}
        {showToc && tocItems.length > 0 && (
          <aside className="outline-toc-sidebar">
            <div className="outline-toc-header">
              <Layers size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
              <span>Outline</span>
              <span className="outline-count">{tocItems.length}</span>
              <button
                type="button"
                className="outline-close-btn"
                onClick={() => setShowToc(false)}
                title="Close Outline"
                aria-label="Close Outline"
              >
                <X size={13} />
              </button>
            </div>

            {tocItems.length > 5 && (
              <div className="outline-filter-wrap">
                <Search size={12} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
                <input
                  type="text"
                  className="outline-filter-input"
                  placeholder="Filter headings..."
                  value={tocFilter}
                  onChange={(e) => setTocFilter(e.target.value)}
                />
                {tocFilter && (
                  <button
                    type="button"
                    className="outline-close-btn"
                    onClick={() => setTocFilter('')}
                    aria-label="Clear filter"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            )}

            <nav className="outline-toc-nav">
              {(() => {
                const q = tocFilter.trim().toLowerCase();
                const filtered = tocItems
                  .map((item, idx) => ({ item, idx }))
                  .filter(({ item }) => !q || item.text.toLowerCase().includes(q));

                if (filtered.length === 0) {
                  return (
                    <div style={{ padding: '16px 10px', fontSize: '0.75rem', color: 'var(--text-dim)', textAlign: 'center' }}>
                      No matching headings
                    </div>
                  );
                }

                return filtered.map(({ item, idx }) => (
                  <button
                    key={`${item.id}-${idx}`}
                    type="button"
                    onClick={() => scrollToHeading(item.id, item.text, item.line, idx)}
                    className={`toc-node toc-level-${item.level} ${activeTocIndex === idx ? 'active' : ''}`}
                    title={item.text}
                  >
                    <span className="toc-indicator" />
                    <span className="toc-label">{item.text}</span>
                  </button>
                ));
              })()}
            </nav>
          </aside>
        )}

        {/* Pro Clean Markdown Source Pane (CodeMirror 6) */}
        {(activeMode === 'edit' || activeMode === 'split') && (
          <div
            ref={editorPaneRef}
            className="editor-pane"
            style={{
              flex: activeMode === 'split' ? `0 0 ${splitPercent}%` : '1 1 auto',
              width: activeMode === 'split' ? `${splitPercent}%` : '100%',
              height: '100%',
              minWidth: 0,
            }}
          >
            <MarkdownSourceEditor
              ref={sourceRef}
              fileKey={fileKey}
              value={content}
              fontSize={fontSize}
              placeholder="Start writing notes in Markdown... (Supports math $$ formula $$, ==highlights==, callouts > [!NOTE], and code blocks)"
              onChange={handleSourceChange}
              onActiveLineChange={setActiveLine}
              onHistoryChange={(u, r) => {
                setCanUndo(u);
                setCanRedo(r);
              }}
              onScroll={handleEditorScroll}
            />
          </div>
        )}

        {/* Draggable Split Resizer */}
        {activeMode === 'split' && (
          <div
            className="md-split-resizer"
            onPointerDown={handleSplitPointerDown}
            onPointerMove={handleSplitPointerMove}
            onPointerUp={handleSplitPointerUp}
            onPointerCancel={handleSplitPointerUp}
            title="Drag to resize (double-click to reset 50/50)"
            onDoubleClick={() => setSplitPercent(50)}
          />
        )}

        {/* Rendered Preview Reader Pane */}
        {(activeMode === 'preview' || activeMode === 'split') && (
          <div
            ref={previewRef}
            onScroll={handlePreviewScroll}
            onClick={handlePreviewClick}
            className="preview-pane"
            style={{
              flex: 1,
              minWidth: 0,
            }}
          >
            <div 
              className="preview-paper"
              style={{ 
                maxWidth: `${Math.round((880 * Math.max(17, fontSize)) / 16)}px`, 
                fontSize: `${fontSize}px` 
              }}
            >
              {/* Study Task Progress Meter */}
              {taskProgress.total > 0 && (
                <div className="study-progress-card">
                  <div className="progress-info">
                    <CheckCircle2 size={15} style={{ color: 'var(--accent-emerald)' }} />
                    <span>Study Progress ({taskProgress.completed} of {taskProgress.total} tasks completed)</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-bar-fill" style={{ width: `${taskProgress.percent}%` }} />
                  </div>
                  <span className="progress-percent-label">{taskProgress.percent}%</span>
                </div>
              )}

              {/* Rendered HTML Container (Isolated with React.memo so selection state changes never reset Mermaid SVGs) */}
              <RenderedMarkdownContent html={renderedHtml} fontSize={fontSize} />
            </div>
          </div>
        )}
      </div>

      {/* ── Document Meter Footer ────────────────────────────────────────── */}
      <footer className="viewer-footer">
        <div className="footer-meta-left">
          <span className="file-tag">
            <FileText size={12} style={{ color: 'var(--primary)' }} /> {file.name}
          </span>
        </div>

        <div className="footer-meta-right">
          <span>{wordCount} words</span>
          <span className="dot-sep">•</span>
          <span>{lineCount} lines (Line {activeLine})</span>
          <span className="dot-sep">•</span>
          <span>{content.length} chars</span>
        </div>
      </footer>
    </div>
  );
};

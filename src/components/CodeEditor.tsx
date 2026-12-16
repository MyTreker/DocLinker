import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  Code2,
  Copy,
  Check,
  Save,
  Undo2,
  Redo2,
  Search,
  ListTree,
  WrapText,
  ChevronRight,
  Hash,
  X,
  Play,
  Terminal,
  AlertTriangle,
  AlertCircle,
  Info,
  Sparkles,
  Command,
  ChevronsDownUp,
  ChevronsUpDown,
  Palette,
  Trash2,
  Maximize2,
  Minimize2,
  RotateCw,
} from 'lucide-react';
import { Compartment, EditorState } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
  rectangularSelection,
  crosshairCursor,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  undo,
  redo,
  undoDepth,
  redoDepth,
  copyLineDown,
} from '@codemirror/commands';
import {
  foldGutter,
  foldKeymap,
  foldAll,
  unfoldAll,
  bracketMatching,
  indentOnInput,
  indentUnit,
} from '@codemirror/language';
import { search, searchKeymap, openSearchPanel, highlightSelectionMatches } from '@codemirror/search';
import { autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { lintGutter } from '@codemirror/lint';
import type { FileItem } from '../types';
import { getFileState, saveFileState, type FileState } from '../utils/stateMemory';
import { isTauriRuntime } from '../utils/craftViewers';
import {
  createOpenIdeaTheme,
  getLanguageExtension,
  getLanguageDisplayName,
  extractCodeSymbols,
  createOpenIdeaLinter,
  runIdeDiagnostics,
  formatCode,
  buildRunCommandForFile,
  runIdeCommand,
  CODE_THEMES,
  getCodeThemeMeta,
  type CodeThemeId,
  type CodeSymbol,
} from '../utils/openIdeaEditor';

interface CodeEditorProps {
  file: FileItem;
  onContentChange: (newContent: string) => void;
}

interface TerminalEntry {
  id: number;
  command: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
}

const MAX_CODE_TERM_PREVIEW_CHARS = 16_000;

interface CodeTerminalHistoryListProps {
  history: TerminalEntry[];
  ui: ReturnType<typeof getCodeThemeMeta>['ui'];
  onRerun: (command: string) => void;
}

const CodeTerminalHistoryList: React.FC<CodeTerminalHistoryListProps> = React.memo(
  ({ history, ui, onRerun }) => {
    const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

    return (
      <>
        {history.map((item) => {
          const isExpanded = !!expandedIds[item.id];
          const stdoutTruncated = !isExpanded && item.stdout.length > MAX_CODE_TERM_PREVIEW_CHARS;
          const stderrTruncated = !isExpanded && item.stderr.length > MAX_CODE_TERM_PREVIEW_CHARS;
          const visibleStdout = stdoutTruncated
            ? `... (${(item.stdout.length - MAX_CODE_TERM_PREVIEW_CHARS).toLocaleString()} earlier chars hidden)\n` +
              item.stdout.slice(-MAX_CODE_TERM_PREVIEW_CHARS)
            : item.stdout;
          const visibleStderr = stderrTruncated
            ? `... (${(item.stderr.length - MAX_CODE_TERM_PREVIEW_CHARS).toLocaleString()} earlier chars hidden)\n` +
              item.stderr.slice(-MAX_CODE_TERM_PREVIEW_CHARS)
            : item.stderr;

          return (
            <div
              key={item.id}
              style={{
                marginBottom: 10,
                paddingBottom: 8,
                borderBottom: `1px solid color-mix(in srgb, ${ui.border} 55%, transparent)`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <span style={{ color: ui.accent, fontWeight: 700 }}>❯</span>
                  <span style={{ color: ui.textBright, fontWeight: 600, wordBreak: 'break-all' }}>{item.command}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <span
                    style={{
                      fontSize: '0.67rem',
                      padding: '1px 6px',
                      borderRadius: 999,
                      background: item.exitCode === 0 ? 'rgba(74, 222, 128, 0.14)' : 'rgba(247, 84, 100, 0.16)',
                      color: item.exitCode === 0 ? '#4ade80' : '#f75464',
                      fontWeight: 600,
                    }}
                  >
                    {item.exitCode === 0 ? '✓ 0' : `✗ ${item.exitCode}`} · {item.durationMs}ms
                  </span>
                  <button
                    type="button"
                    className="btn-icon"
                    style={{ width: 20, height: 20 }}
                    title="Re-run command"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRerun(item.command);
                    }}
                  >
                    <RotateCw size={10} />
                  </button>
                </div>
              </div>
              {item.stdout && (
                <pre
                  style={{
                    margin: '5px 0 0 14px',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    color: ui.textBright,
                    userSelect: 'text',
                    WebkitUserSelect: 'text',
                  }}
                >
                  {visibleStdout}
                </pre>
              )}
              {item.stderr && (
                <pre
                  style={{
                    margin: '5px 0 0 14px',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    color: '#f75464',
                    userSelect: 'text',
                    WebkitUserSelect: 'text',
                  }}
                >
                  {visibleStderr}
                </pre>
              )}
              {(stdoutTruncated || stderrTruncated) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedIds((prev) => ({ ...prev, [item.id]: true }));
                  }}
                  style={{
                    margin: '4px 0 0 14px',
                    padding: '2px 8px',
                    fontSize: '0.68rem',
                    borderRadius: 6,
                    border: `1px solid ${ui.border}`,
                    background: 'transparent',
                    color: ui.accent,
                    cursor: 'pointer',
                  }}
                >
                  Show full output
                </button>
              )}
            </div>
          );
        })}
      </>
    );
  }
);

const SYMBOL_BADGE: Record<CodeSymbol['kind'], { label: string; color: string }> = {
  class: { label: 'C', color: '#cf8e6d' },
  interface: { label: 'I', color: '#6aab73' },
  struct: { label: 'S', color: '#2aacb8' },
  enum: { label: 'E', color: '#b3ae60' },
  function: { label: 'f', color: '#56a8f5' },
  method: { label: 'm', color: '#c77dbb' },
  const: { label: 'v', color: '#bcbec4' },
};

export const CodeEditor: React.FC<CodeEditorProps> = React.memo(({ file, onContentChange }) => {
  const [fontSize, setFontSize] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem('notestack_code_font_size'));
      return v >= 10 && v <= 26 ? v : 14;
    } catch {
      return 14;
    }
  });
  const [themeId, setThemeId] = useState<CodeThemeId>(() => {
    try {
      const saved = localStorage.getItem('notestack_code_theme') as CodeThemeId | null;
      return saved && CODE_THEMES.some((t) => t.id === saved) ? saved : 'openidea-dark';
    } catch {
      return 'openidea-dark';
    }
  });
  const [tabSize, setTabSize] = useState<2 | 4>(() => {
    try {
      return localStorage.getItem('notestack_code_tab_size') === '4' ? 4 : 2;
    } catch {
      return 2;
    }
  });
  const [wordWrap, setWordWrap] = useState<boolean>(() => {
    try {
      return localStorage.getItem('notestack_code_word_wrap') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const syncFromSettings = () => {
      try {
        const t = localStorage.getItem('notestack_code_theme') as CodeThemeId | null;
        if (t && CODE_THEMES.some((c) => c.id === t)) setThemeId(t);
        const fs = Number(localStorage.getItem('notestack_code_font_size'));
        if (fs >= 10 && fs <= 26) setFontSize(fs);
        const ts = localStorage.getItem('notestack_code_tab_size');
        if (ts === '2' || ts === '4') setTabSize(Number(ts) as 2 | 4);
        const ww = localStorage.getItem('notestack_code_word_wrap');
        if (ww === 'true' || ww === 'false') setWordWrap(ww === 'true');
      } catch {}
    };
    window.addEventListener('notestack:code-settings-changed', syncFromSettings);
    return () => window.removeEventListener('notestack:code-settings-changed', syncFromSettings);
  }, []);
  const [showStructure, setShowStructure] = useState<boolean>(false);
  const [bottomTab, setBottomTab] = useState<'none' | 'problems' | 'terminal'>('none');
  const [bottomHeight, setBottomHeight] = useState<number>(() => {
    try {
      const saved = parseInt(localStorage.getItem('nodir_code_terminal_height_v1') || '220', 10);
      if (Number.isFinite(saved)) return Math.max(110, Math.min(600, saved));
    } catch {}
    return 220;
  });
  const [isResizingBottom, setIsResizingBottom] = useState<boolean>(false);
  const [showGoToLine, setShowGoToLine] = useState<boolean>(false);
  const [goToLineInput, setGoToLineInput] = useState<string>('');
  const [showActions, setShowActions] = useState<boolean>(false);
  const [actionQuery, setActionQuery] = useState<string>('');
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(true);
  const [canUndo, setCanUndo] = useState<boolean>(false);
  const [canRedo, setCanRedo] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [termCommand, setTermCommand] = useState<string>('');
  const [termHistory, setTermHistory] = useState<TerminalEntry[]>([]);
  const [termCmdIdx, setTermCmdIdx] = useState<number>(-1);
  const [termCwd, setTermCwd] = useState<string | undefined>(undefined);
  const [termSuggestions, setTermSuggestions] = useState<string[]>([]);
  const [termSuggestionIdx, setTermSuggestionIdx] = useState<number>(-1);
  const termSuggestionPrefixRef = useRef<string>('');
  const [problemFilter, setProblemFilter] = useState<'all' | 'error' | 'warning' | 'info'>('all');
  const [cursorInfo, setCursorInfo] = useState<{ line: number; col: number; selected: number }>({
    line: 1,
    col: 1,
    selected: 0,
  });
  const [docLines, setDocLines] = useState<number>(() => (file.content ? file.content.split('\n').length : 1));
  const [codeSnapshot, setCodeSnapshot] = useState<string>(file.content || '');

  const editorHostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const goToInputRef = useRef<HTMLInputElement>(null);
  const actionInputRef = useRef<HTMLInputElement>(null);
  const termInputRef = useRef<HTMLInputElement>(null);
  const termScrollRef = useRef<HTMLDivElement>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollTopRef = useRef<number>(0);
  const isApplyingExternalRef = useRef<boolean>(false);
  const isSavedRef = useRef<boolean>(true);
  const showStructureRef = useRef<boolean>(showStructure);
  showStructureRef.current = showStructure;
  const bottomTabRef = useRef(bottomTab);
  bottomTabRef.current = bottomTab;
  const lastSavedContentRef = useRef<string>(file.content || '');
  const onContentChangeRef = useRef(onContentChange);
  onContentChangeRef.current = onContentChange;

  useEffect(() => {
    if ((showStructure || bottomTab === 'problems') && viewRef.current) {
      setCodeSnapshot(viewRef.current.state.doc.toString());
    }
  }, [showStructure, bottomTab]);

  const themeCompRef = useRef(new Compartment());
  const langCompRef = useRef(new Compartment());
  const lintCompRef = useRef(new Compartment());
  const wrapCompRef = useRef(new Compartment());
  const indentCompRef = useRef(new Compartment());

  const isDuplicateTab = Boolean(file.isDuplicate || (file.tabId && file.tabId.includes('_dup_')));
  const fileKey = file.fullPath || file.id;
  const languageExt = file.extension || file.type || 'txt';
  const languageName = useMemo(() => getLanguageDisplayName(languageExt), [languageExt]);
  const themeMeta = useMemo(() => getCodeThemeMeta(themeId), [themeId]);
  const ui = themeMeta.ui;
  const lineEnding = useMemo(() => ((file.content || '').slice(0, 4096).includes('\r\n') ? 'CRLF' : 'LF'), [file.content]);
  const lineCount = docLines;
  const symbols = useMemo(
    () => (showStructure ? extractCodeSymbols(codeSnapshot) : []),
    [codeSnapshot, showStructure],
  );
  const diagnostics = useMemo(
    () => (bottomTab === 'problems' ? runIdeDiagnostics(codeSnapshot, languageExt) : []),
    [codeSnapshot, languageExt, bottomTab],
  );

  const errorCount = useMemo(() => diagnostics.filter((d) => d.severity === 'error').length, [diagnostics]);
  const warnCount = useMemo(() => diagnostics.filter((d) => d.severity === 'warning').length, [diagnostics]);
  const infoCount = useMemo(() => diagnostics.filter((d) => d.severity === 'info').length, [diagnostics]);
  const filteredDiagnostics = useMemo(
    () => (problemFilter === 'all' ? diagnostics : diagnostics.filter((d) => d.severity === problemFilter)),
    [diagnostics, problemFilter],
  );

  const parentDir = useMemo(() => {
    if (!file.fullPath) return undefined;
    const idx = Math.max(file.fullPath.lastIndexOf('\\'), file.fullPath.lastIndexOf('/'));
    return idx > 0 ? file.fullPath.slice(0, idx) : undefined;
  }, [file.fullPath]);

  useEffect(() => {
    setTermCwd(parentDir);
  }, [parentDir]);

  useEffect(() => {
    if (bottomTab === 'terminal') {
      requestAnimationFrame(() => {
        termInputRef.current?.focus();
      });
    }
  }, [bottomTab]);

  useEffect(() => {
    if (termScrollRef.current) {
      termScrollRef.current.scrollTop = termScrollRef.current.scrollHeight;
    }
  }, [termHistory, bottomTab]);

  const canRunFile = useMemo(
    () => Boolean(isTauriRuntime() && file.fullPath && buildRunCommandForFile(file.fullPath, languageExt)),
    [file.fullPath, languageExt],
  );

  const activeSymbol = useMemo(() => {
    let found: CodeSymbol | null = null;
    for (const sym of symbols) {
      if (sym.line <= cursorInfo.line) {
        found = sym;
      } else {
        break;
      }
    }
    return found;
  }, [symbols, cursorInfo.line]);

  const pathBreadcrumbs = useMemo(() => {
    const raw = (file.path || file.name).replace(/\\/g, '/');
    const parts = raw.split('/').filter(Boolean);
    return parts.slice(-3);
  }, [file.path, file.name]);

  const jumpToLine = useCallback((lineNum: number, colNum = 1) => {
    const view = viewRef.current;
    if (!view) return;
    const clamped = Math.max(1, Math.min(lineNum, view.state.doc.lines));
    const lineInfo = view.state.doc.line(clamped);
    const pos = Math.min(lineInfo.from + Math.max(0, colNum - 1), lineInfo.to);
    view.dispatch({
      selection: { anchor: pos },
      effects: EditorView.scrollIntoView(pos, { y: 'center' }),
    });
    view.focus();
  }, []);

  const handleFormatCode = useCallback(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    const formatted = formatCode(current, languageExt, tabSize);
    if (formatted !== current) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: formatted },
      });
    }
    view.focus();
  }, [languageExt, tabSize]);

  const executeCommand = useCallback(
    async (command: string) => {
      const trimmed = command.trim();
      if (!trimmed) return;
      setBottomTab('terminal');
      setTermCmdIdx(-1);

      if (/^(clear|cls)$/i.test(trimmed)) {
        setTermHistory([]);
        return;
      }

      const activeCwd = termCwd || parentDir;

      if (/^pwd$/i.test(trimmed)) {
        setTermHistory((prev) => [
          ...prev.slice(-19),
          {
            id: Date.now(),
            command: trimmed,
            stdout: activeCwd || 'workspace',
            stderr: '',
            exitCode: 0,
            durationMs: 0,
          },
        ]);
        return;
      }

      const cdMatch = trimmed.match(/^cd(?:\s+(.+))?$/i);
      if (cdMatch) {
        const target = (cdMatch[1] || '').trim().replace(/^["']|["']$/g, '');
        if (!target || !isTauriRuntime()) {
          setTermHistory((prev) => [
            ...prev.slice(-19),
            {
              id: Date.now(),
              command: trimmed,
              stdout: activeCwd || 'workspace',
              stderr: '',
              exitCode: 0,
              durationMs: 0,
            },
          ]);
          return;
        }
        try {
          const checkRes = await runIdeCommand(`cd /d "${target}" && cd`, activeCwd);
          if (checkRes.exitCode === 0 && checkRes.stdout.trim()) {
            const nextDir = checkRes.stdout.trim().split(/\r?\n/)[0].trim();
            setTermCwd(nextDir);
            setTermHistory((prev) => [
              ...prev.slice(-19),
              {
                id: Date.now(),
                command: trimmed,
                stdout: nextDir,
                stderr: '',
                exitCode: 0,
                durationMs: checkRes.durationMs,
              },
            ]);
          } else {
            setTermHistory((prev) => [
              ...prev.slice(-19),
              {
                id: Date.now(),
                command: trimmed,
                stdout: '',
                stderr: checkRes.stderr || `Directory not found: ${target}`,
                exitCode: checkRes.exitCode || 1,
                durationMs: checkRes.durationMs,
              },
            ]);
          }
        } catch (err) {
          setTermHistory((prev) => [
            ...prev.slice(-19),
            { id: Date.now(), command: trimmed, stdout: '', stderr: String(err), exitCode: -1, durationMs: 0 },
          ]);
        }
        return;
      }

      if (!isTauriRuntime()) {
        setTermHistory((prev) => [
          ...prev.slice(-19),
          {
            id: Date.now(),
            command: trimmed,
            stdout: '',
            stderr: 'Shell commands require the noDir desktop app (Tauri runtime).',
            exitCode: -1,
            durationMs: 0,
          },
        ]);
        return;
      }

      setIsRunning(true);
      try {
        const res = await runIdeCommand(trimmed, activeCwd);
        setTermHistory((prev) => [
          ...prev.slice(-19),
          {
            id: Date.now(),
            command: trimmed,
            stdout: res.stdout,
            stderr: res.stderr,
            exitCode: res.exitCode,
            durationMs: res.durationMs,
          },
        ]);
      } catch (err) {
        setTermHistory((prev) => [
          ...prev.slice(-19),
          {
            id: Date.now(),
            command: trimmed,
            stdout: '',
            stderr: String(err),
            exitCode: -1,
            durationMs: 0,
          },
        ]);
      } finally {
        setIsRunning(false);
        requestAnimationFrame(() => {
          termInputRef.current?.focus();
        });
      }
    },
    [termCwd, parentDir],
  );

  const applyTerminalCompletion = useCallback(
    (candidate: string) => {
      const trimmedLeft = termCommand.replace(/\s+$/, '');
      const lastSpaceIdx = termCommand.lastIndexOf(' ');
      const prefixPart = lastSpaceIdx >= 0 ? termCommand.slice(0, lastSpaceIdx + 1) : '';
      const formatted = candidate.includes(' ') ? `"${candidate}"` : candidate;
      const nextVal = trimmedLeft === '' ? formatted : `${prefixPart}${formatted}`;
      setTermCommand(nextVal);
      setTermSuggestions([]);
      setTermSuggestionIdx(-1);
      requestAnimationFrame(() => termInputRef.current?.focus());
    },
    [termCommand],
  );

  const handleTerminalTabComplete = useCallback(
    async (reverse = false) => {
      if (termSuggestions.length > 0) {
        const nextIdx =
          termSuggestionIdx < 0
            ? reverse
              ? termSuggestions.length - 1
              : 0
            : reverse
              ? (termSuggestionIdx - 1 + termSuggestions.length) % termSuggestions.length
              : (termSuggestionIdx + 1) % termSuggestions.length;
        const chosen = termSuggestions[nextIdx];
        const formatted = chosen.includes(' ') ? `"${chosen}"` : chosen;
        setTermCommand(`${termSuggestionPrefixRef.current}${formatted}`);
        setTermSuggestionIdx(nextIdx);
        return;
      }

      const lastSpaceIdx = termCommand.lastIndexOf(' ');
      const prefixPart = lastSpaceIdx >= 0 ? termCommand.slice(0, lastSpaceIdx + 1) : '';
      const token = lastSpaceIdx >= 0 ? termCommand.slice(lastSpaceIdx + 1) : termCommand;
      const isFirstWord = lastSpaceIdx < 0;
      const activeCwd = termCwd || parentDir;

      const builtinCommands = [
        'cd', 'pwd', 'ls', 'dir', 'clear', 'cls', 'python', 'node', 'npm', 'npx',
        'cargo', 'rustc', 'git', 'gcc', 'g++', 'cat', 'echo', 'mkdir', 'rm',
      ];

      const candidates: string[] = [];
      if (isFirstWord && token && !token.includes('/') && !token.includes('\\')) {
        const lowerTok = token.toLowerCase();
        candidates.push(...builtinCommands.filter((c) => c.startsWith(lowerTok)));
      }

      if (isTauriRuntime() && activeCwd) {
        try {
          const pathMatches = await invoke<string[]>('complete_terminal_path', {
            cwd: activeCwd,
            prefix: token,
          });
          for (const m of pathMatches) {
            if (!candidates.includes(m)) candidates.push(m);
          }
        } catch {}
      }

      if (candidates.length === 0) {
        setTermSuggestions([]);
        setTermSuggestionIdx(-1);
        return;
      }

      if (candidates.length === 1) {
        const only = candidates[0];
        const formatted = only.includes(' ') ? `"${only}"` : only;
        setTermCommand(`${prefixPart}${formatted}`);
        setTermSuggestions([]);
        setTermSuggestionIdx(-1);
        return;
      }

      const top = candidates.slice(0, 18);
      termSuggestionPrefixRef.current = prefixPart;
      const firstIdx = reverse ? top.length - 1 : 0;
      const first = top[firstIdx];
      const formatted = first.includes(' ') ? `"${first}"` : first;
      setTermCommand(`${prefixPart}${formatted}`);
      setTermSuggestions(top);
      setTermSuggestionIdx(firstIdx);
    },
    [termCommand, termCwd, parentDir, termSuggestions, termSuggestionIdx],
  );

  const handleRunFile = useCallback(() => {
    if (!file.fullPath) return;
    handleSaveRef.current();
    const cmd = buildRunCommandForFile(file.fullPath, languageExt);
    if (cmd) {
      executeCommand(cmd);
    }
  }, [file.fullPath, languageExt, executeCommand]);

  const handleManualSave = useCallback(() => {
    const view = viewRef.current;
    const text = view ? view.state.doc.toString() : codeSnapshot;
    lastSavedContentRef.current = text;
    onContentChangeRef.current(text);
    isSavedRef.current = true;
    setIsSaved(true);
  }, [codeSnapshot]);

  const handleSaveRef = useRef(handleManualSave);
  handleSaveRef.current = handleManualSave;

  // Keep latest handlers in refs so CodeMirror keymaps always call fresh versions
  const runFileRef = useRef(handleRunFile);
  runFileRef.current = handleRunFile;
  const formatRef = useRef(handleFormatCode);
  formatRef.current = handleFormatCode;

  // Initialize CodeMirror 6 EditorView for the active file
  useEffect(() => {
    const host = editorHostRef.current;
    if (!host) return;

    const initialDoc = file.content || '';
    const isLargeFile = initialDoc.length > 200_000;
    lastSavedContentRef.current = initialDoc;
    isSavedRef.current = true;
    if (showStructureRef.current || bottomTabRef.current === 'problems') {
      setCodeSnapshot(initialDoc);
    } else {
      setCodeSnapshot('');
    }
    setIsSaved(true);
    setCanUndo(false);
    setCanRedo(false);
    setCursorInfo({ line: 1, col: 1, selected: 0 });

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged && !isApplyingExternalRef.current) {
        if (isSavedRef.current) {
          isSavedRef.current = false;
          setIsSaved(false);
        }
        if (snapshotTimerRef.current) clearTimeout(snapshotTimerRef.current);
        const targetView = update.view;
        snapshotTimerRef.current = setTimeout(() => {
          const text = targetView.state.doc.toString();
          if (showStructureRef.current || bottomTabRef.current === 'problems') {
            setCodeSnapshot(text);
          }
          const same = text === lastSavedContentRef.current;
          isSavedRef.current = same;
          setIsSaved(same);
        }, 600);
      }

      if (update.docChanged || update.selectionSet) {
        if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
        const targetView = update.view;
        const docChanged = update.docChanged;
        statusTimerRef.current = setTimeout(() => {
          const st = targetView.state;
          const sel = st.selection.main;
          const lineObj = st.doc.lineAt(sel.head);
          setCursorInfo({
            line: lineObj.number,
            col: sel.head - lineObj.from + 1,
            selected: Math.abs(sel.to - sel.from),
          });
          if (docChanged) {
            setDocLines(st.doc.lines);
            setCanUndo(undoDepth(st) > 0);
            setCanRedo(redoDepth(st) > 0);
          }
        }, 90);
      }
    });

    const customKeymap = keymap.of([
      {
        key: 'Mod-s',
        run: () => {
          handleSaveRef.current();
          return true;
        },
      },
      {
        key: 'Mod-g',
        run: () => {
          setShowGoToLine(true);
          setTimeout(() => goToInputRef.current?.focus(), 20);
          return true;
        },
      },
      {
        key: 'Mod-d',
        run: copyLineDown,
      },
      {
        key: 'Mod-Alt-l',
        run: () => {
          formatRef.current();
          return true;
        },
      },
      {
        key: 'Mod-Shift-a',
        run: () => {
          setShowActions((s) => !s);
          setActionQuery('');
          setTimeout(() => actionInputRef.current?.focus(), 20);
          return true;
        },
      },
      {
        key: 'Shift-F10',
        run: () => {
          runFileRef.current();
          return true;
        },
      },
      {
        key: 'Alt-6',
        run: () => {
          setBottomTab((t) => (t === 'problems' ? 'none' : 'problems'));
          return true;
        },
      },
      {
        key: 'Alt-7',
        run: () => {
          setShowStructure((s) => !s);
          return true;
        },
      },
      {
        key: 'Alt-F12',
        run: () => {
          setBottomTab((t) => (t === 'terminal' ? 'none' : 'terminal'));
          setTimeout(() => termInputRef.current?.focus(), 40);
          return true;
        },
      },
      indentWithTab,
    ]);

    const state = EditorState.create({
      doc: initialDoc,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        ...(isLargeFile ? [] : [foldGutter(), lintGutter()]),
        history(),
        drawSelection(),
        rectangularSelection(),
        crosshairCursor(),
        indentOnInput(),
        ...(isLargeFile ? [] : [bracketMatching(), closeBrackets(), autocompletion(), highlightSelectionMatches()]),
        search({ top: true }),
        themeCompRef.current.of(createOpenIdeaTheme(fontSize, themeId)),
        langCompRef.current.of(getLanguageExtension(languageExt)),
        lintCompRef.current.of(isLargeFile ? [] : createOpenIdeaLinter(languageExt)),
        wrapCompRef.current.of(wordWrap ? EditorView.lineWrapping : []),
        indentCompRef.current.of([
          EditorState.tabSize.of(tabSize),
          indentUnit.of(' '.repeat(tabSize)),
        ]),
        keymap.of([
          ...(isLargeFile ? [] : closeBracketsKeymap),
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
          ...(isLargeFile ? [] : foldKeymap),
          ...(isLargeFile ? [] : completionKeymap),
        ]),
        customKeymap,
        updateListener,
      ],
    });
    setDocLines(state.doc.lines);

    const view = new EditorView({ state, parent: host });
    viewRef.current = view;

    const onScroll = () => {
      if (!isDuplicateTab) {
        scrollTopRef.current = view.scrollDOM.scrollTop;
      }
    };
    view.scrollDOM.addEventListener('scroll', onScroll, { passive: true });

    const saved: FileState = isDuplicateTab ? {} : getFileState(fileKey);
    if (saved.scrollTop && saved.scrollTop > 0) {
      const targetTop = saved.scrollTop;
      requestAnimationFrame(() => {
        if (viewRef.current) {
          viewRef.current.scrollDOM.scrollTop = targetTop;
        }
      });
    }

    return () => {
      view.scrollDOM.removeEventListener('scroll', onScroll);
      if (!isDuplicateTab && scrollTopRef.current > 0) {
        saveFileState(fileKey, { scrollTop: scrollTopRef.current });
      }
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      if (snapshotTimerRef.current) {
        clearTimeout(snapshotTimerRef.current);
      }
      if (statusTimerRef.current) {
        clearTimeout(statusTimerRef.current);
      }
      view.destroy();
      viewRef.current = null;
    };
  }, [file.id, fileKey, isDuplicateTab]);

  // Reconfigure dynamic compartments without recreating EditorView
  useEffect(() => {
    viewRef.current?.dispatch({
      effects: themeCompRef.current.reconfigure(createOpenIdeaTheme(fontSize, themeId)),
    });
  }, [fontSize, themeId]);

  const handleThemeChange = useCallback((nextId: CodeThemeId) => {
    setThemeId(nextId);
    try {
      localStorage.setItem('notestack_code_theme', nextId);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: [
        langCompRef.current.reconfigure(getLanguageExtension(languageExt)),
        lintCompRef.current.reconfigure(createOpenIdeaLinter(languageExt)),
      ],
    });
  }, [languageExt]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: wrapCompRef.current.reconfigure(wordWrap ? EditorView.lineWrapping : []),
    });
  }, [wordWrap]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: indentCompRef.current.reconfigure([
        EditorState.tabSize.of(tabSize),
        indentUnit.of(' '.repeat(tabSize)),
      ]),
    });
  }, [tabSize]);

  // Sync external content updates (e.g. AI edits or disk reload)
  useEffect(() => {
    const view = viewRef.current;
    if (!view || file.content === undefined) return;
    if (file.content !== lastSavedContentRef.current) {
      lastSavedContentRef.current = file.content;
      const current = view.state.doc.toString();
      if (file.content !== current) {
        isApplyingExternalRef.current = true;
        view.dispatch({
          changes: { from: 0, to: current.length, insert: file.content },
        });
        setCodeSnapshot(file.content);
        isApplyingExternalRef.current = false;
      }
      setIsSaved(true);
    }
  }, [file.content]);

  const handleCopy = useCallback(() => {
    const text = viewRef.current ? viewRef.current.state.doc.toString() : codeSnapshot;
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  }, [codeSnapshot]);

  const handleGoToLineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(goToLineInput.trim(), 10);
    if (!Number.isNaN(num)) {
      jumpToLine(num);
    }
    setShowGoToLine(false);
    setGoToLineInput('');
  };

  const ideActions = useMemo(
    () => [
      ...(canRunFile ? [{ label: 'Run Current File', shortcut: 'Shift+F10', run: handleRunFile }] : []),
      { label: 'Format Code', shortcut: 'Ctrl+Alt+L', run: handleFormatCode },
      { label: 'Find & Replace', shortcut: 'Ctrl+F', run: () => viewRef.current && openSearchPanel(viewRef.current) },
      {
        label: 'Go to Line',
        shortcut: 'Ctrl+G',
        run: () => {
          setShowGoToLine(true);
          setTimeout(() => goToInputRef.current?.focus(), 20);
        },
      },
      { label: 'Toggle Structure Outline', shortcut: 'Alt+7', run: () => setShowStructure((s) => !s) },
      { label: 'Toggle Problems Panel', shortcut: 'Alt+6', run: () => setBottomTab((t) => (t === 'problems' ? 'none' : 'problems')) },
      ...(isTauriRuntime()
        ? [{ label: 'Toggle Terminal', shortcut: 'Alt+F12', run: () => setBottomTab((t) => (t === 'terminal' ? 'none' : 'terminal')) }]
        : []),
      { label: 'Fold All Blocks', shortcut: 'Ctrl+Shift+[', run: () => viewRef.current && foldAll(viewRef.current) },
      { label: 'Unfold All Blocks', shortcut: 'Ctrl+Shift+]', run: () => viewRef.current && unfoldAll(viewRef.current) },
      { label: 'Duplicate Line', shortcut: 'Ctrl+D', run: () => viewRef.current && copyLineDown(viewRef.current) },
      { label: 'Toggle Word Wrap', shortcut: '', run: () => setWordWrap((w) => !w) },
      { label: 'Switch Indent Width (2 / 4 Spaces)', shortcut: '', run: () => setTabSize((t) => (t === 2 ? 4 : 2)) },
      ...CODE_THEMES.map((t) => ({
        label: `Theme: ${t.name}`,
        shortcut: t.id === themeId ? 'Active' : '',
        run: () => handleThemeChange(t.id),
      })),
    ],
    [canRunFile, handleRunFile, handleFormatCode, themeId, handleThemeChange],
  );

  const filteredActions = useMemo(() => {
    const q = actionQuery.trim().toLowerCase();
    return q ? ideActions.filter((a) => a.label.toLowerCase().includes(q)) : ideActions;
  }, [ideActions, actionQuery]);

  return (
    <div className="code-editor-container" style={{ background: ui.bg, color: ui.text, position: 'relative' }}>
      {/* OpenIDEA Top Header + Breadcrumbs */}
      <div
        className="code-editor-header"
        style={{
          background: ui.surface,
          borderBottom: `1px solid ${ui.border}`,
          minHeight: 38,
          height: 'auto',
          padding: '5px 12px',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div className="code-header-left" style={{ gap: 6, minWidth: 0, flexWrap: 'wrap' }}>
          <Code2 size={15} style={{ color: ui.accent, flexShrink: 0 }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: ui.textMuted }}>
            {pathBreadcrumbs.map((seg, idx) => (
              <React.Fragment key={`${seg}-${idx}`}>
                {idx > 0 && <ChevronRight size={12} style={{ opacity: 0.55 }} />}
                <span
                  style={{
                    color: idx === pathBreadcrumbs.length - 1 ? ui.textBright : ui.textMuted,
                    fontWeight: idx === pathBreadcrumbs.length - 1 ? 600 : 400,
                  }}
                >
                  {seg}
                </span>
              </React.Fragment>
            ))}
            {activeSymbol && (
              <>
                <ChevronRight size={12} style={{ opacity: 0.55 }} />
                <span style={{ color: SYMBOL_BADGE[activeSymbol.kind].color, fontWeight: 600 }}>
                  {activeSymbol.name}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="code-header-right" style={{ gap: 5, flexWrap: 'wrap' }}>
          {canRunFile && (
            <button
              className="tool-btn"
              onClick={handleRunFile}
              disabled={isRunning}
              title="Run File (Shift+F10)"
              style={{ background: 'rgba(73, 156, 84, 0.2)', color: '#6aab73', borderColor: 'rgba(106, 171, 115, 0.4)' }}
            >
              <Play size={13} />
              <span>{isRunning ? 'Running...' : 'Run'}</span>
            </button>
          )}

          <div className="editor-history-controls" style={{ display: 'flex', gap: 4 }}>
            <button
              className="tool-btn"
              onClick={() => {
                if (viewRef.current) {
                  undo(viewRef.current);
                  viewRef.current.focus();
                }
              }}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              style={{ opacity: canUndo ? 1 : 0.4 }}
            >
              <Undo2 size={13} />
            </button>
            <button
              className="tool-btn"
              onClick={() => {
                if (viewRef.current) {
                  redo(viewRef.current);
                  viewRef.current.focus();
                }
              }}
              disabled={!canRedo}
              title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
              style={{ opacity: canRedo ? 1 : 0.4 }}
            >
              <Redo2 size={13} />
            </button>
          </div>

          <button
            className="tool-btn"
            onClick={() => viewRef.current && openSearchPanel(viewRef.current)}
            title="Find & Replace (Ctrl+F / Ctrl+H)"
          >
            <Search size={13} />
          </button>

          <button
            className="tool-btn"
            onClick={() => {
              setShowGoToLine((s) => !s);
              setTimeout(() => goToInputRef.current?.focus(), 20);
            }}
            title="Go to Line (Ctrl+G)"
          >
            <Hash size={13} />
          </button>

          <button className="tool-btn" onClick={handleFormatCode} title="Format Code (Ctrl+Alt+L)">
            <Sparkles size={13} />
          </button>

          <button className="tool-btn" onClick={() => viewRef.current && foldAll(viewRef.current)} title="Fold All">
            <ChevronsDownUp size={13} />
          </button>
          <button className="tool-btn" onClick={() => viewRef.current && unfoldAll(viewRef.current)} title="Unfold All">
            <ChevronsUpDown size={13} />
          </button>

          <button
            className="tool-btn"
            onClick={() => setBottomTab((t) => (t === 'problems' ? 'none' : 'problems'))}
            title="Problems & TODOs (Alt+6)"
            style={
              bottomTab === 'problems'
                ? { background: '#3574f0', color: '#ffffff', borderColor: '#3574f0' }
                : errorCount > 0
                  ? { color: '#f75464' }
                  : undefined
            }
          >
            <AlertTriangle size={13} />
            {diagnostics.length > 0 && <span style={{ fontSize: '0.7rem' }}>{diagnostics.length}</span>}
          </button>

          {isTauriRuntime() && (
            <button
              className="tool-btn"
              onClick={() => {
                setBottomTab((t) => (t === 'terminal' ? 'none' : 'terminal'));
                setTimeout(() => termInputRef.current?.focus(), 40);
              }}
              title="Terminal (Alt+F12)"
              style={bottomTab === 'terminal' ? { background: '#3574f0', color: '#ffffff', borderColor: '#3574f0' } : undefined}
            >
              <Terminal size={13} />
            </button>
          )}

          <button
            className="tool-btn"
            onClick={() => setShowStructure((s) => !s)}
            title="Structure Outline (Alt+7)"
            style={showStructure ? { background: '#3574f0', color: '#ffffff', borderColor: '#3574f0' } : undefined}
          >
            <ListTree size={13} />
          </button>

          <button
            className="tool-btn"
            onClick={() => setWordWrap((w) => !w)}
            title="Toggle Word Wrap"
            style={wordWrap ? { background: '#393b40', color: '#56a8f5' } : undefined}
          >
            <WrapText size={13} />
          </button>

          <button
            className="tool-btn"
            onClick={() => {
              setShowActions((s) => !s);
              setActionQuery('');
              setTimeout(() => actionInputRef.current?.focus(), 20);
            }}
            title="Actions Palette (Ctrl+Shift+A)"
          >
            <Command size={13} />
          </button>

          <div
            title="Editor Theme"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: ui.panel,
              border: `1px solid ${ui.border}`,
              borderRadius: 5,
              padding: '2px 6px',
            }}
          >
            <Palette size={12} style={{ color: ui.accent }} />
            <select
              value={themeId}
              onChange={(e) => handleThemeChange(e.target.value as CodeThemeId)}
              style={{
                background: 'transparent',
                color: ui.textBright,
                border: 'none',
                outline: 'none',
                fontSize: '0.74rem',
                cursor: 'pointer',
              }}
            >
              {CODE_THEMES.map((t) => (
                <option key={t.id} value={t.id} style={{ background: ui.surface, color: ui.textBright }}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="font-size-stepper">
            <button className="font-btn" onClick={() => setFontSize((prev) => Math.max(11, prev - 1))} title="Decrease font size">
              A-
            </button>
            <span className="font-val">{fontSize}</span>
            <button className="font-btn" onClick={() => setFontSize((prev) => Math.min(24, prev + 1))} title="Increase font size">
              A+
            </button>
          </div>

          <button className="tool-btn copy-code-btn" onClick={handleCopy} title="Copy Code">
            {isCopied ? <Check size={13} style={{ color: 'var(--accent-emerald)' }} /> : <Copy size={13} />}
            <span>{isCopied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleManualSave}
            className={`save-status-pill ${isSaved ? 'saved' : 'pending'}`}
            title="Save File (Ctrl+S)"
            style={{ cursor: 'pointer' }}
          >
            {isSaved ? <Check size={13} /> : <Save size={13} />}
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>

      {/* Go to Line Inline Bar */}
      {showGoToLine && (
        <form
          onSubmit={handleGoToLineSubmit}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 12px',
            background: ui.panel,
            borderBottom: `1px solid ${ui.border}`,
            fontSize: '0.78rem',
          }}
        >
          <span style={{ color: ui.textMuted }}>Go to Line (1–{lineCount}):</span>
          <input
            ref={goToInputRef}
            type="number"
            min={1}
            max={lineCount}
            value={goToLineInput}
            onChange={(e) => setGoToLineInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setShowGoToLine(false);
                viewRef.current?.focus();
              }
            }}
            placeholder="Line number..."
            style={{
              width: 110,
              background: ui.bg,
              color: ui.textBright,
              border: `1px solid ${ui.accent}`,
              borderRadius: 4,
              padding: '3px 8px',
              outline: 'none',
            }}
          />
          <button type="submit" className="tool-btn" style={{ background: '#3574f0', color: '#fff' }}>
            Jump
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={() => {
              setShowGoToLine(false);
              viewRef.current?.focus();
            }}
          >
            <X size={13} />
          </button>
        </form>
      )}

      {/* OpenIDEA Actions Palette (Ctrl+Shift+A) */}
      {showActions && (
        <div
          style={{
            position: 'absolute',
            top: 48,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 'min(460px, 92%)',
            background: ui.surface,
            border: `1px solid ${ui.border}`,
            borderRadius: 8,
            boxShadow: '0 14px 36px rgba(0,0,0,0.4)',
            zIndex: 50,
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: '8px 10px', borderBottom: `1px solid ${ui.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Command size={14} style={{ color: ui.accent }} />
            <input
              ref={actionInputRef}
              value={actionQuery}
              onChange={(e) => setActionQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setShowActions(false);
                  viewRef.current?.focus();
                } else if (e.key === 'Enter' && filteredActions[0]) {
                  filteredActions[0].run();
                  setShowActions(false);
                }
              }}
              placeholder="Search IDE actions..."
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: ui.textBright,
                fontSize: '0.82rem',
              }}
            />
            <button className="btn-icon" style={{ width: 20, height: 20 }} onClick={() => setShowActions(false)}>
              <X size={13} />
            </button>
          </div>
          <div style={{ maxHeight: 260, overflowY: 'auto' }}>
            {filteredActions.map((act) => (
              <button
                key={act.label}
                onClick={() => {
                  act.run();
                  setShowActions(false);
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '7px 12px',
                  background: 'transparent',
                  border: 'none',
                  color: ui.textBright,
                  cursor: 'pointer',
                  fontSize: '0.79rem',
                  textAlign: 'left',
                }}
              >
                <span>{act.label}</span>
                {act.shortcut && (
                  <span style={{ fontSize: '0.7rem', color: ui.textMuted, fontFamily: 'monospace' }}>{act.shortcut}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Editor + Optional OpenIDEA Structure Tool Window */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'hidden' }}>
        <div ref={editorHostRef} style={{ flex: 1, minWidth: 0, height: '100%', overflow: 'hidden' }} />

        {showStructure && (
          <div
            style={{
              width: 240,
              flexShrink: 0,
              background: ui.surface,
              borderLeft: `1px solid ${ui.border}`,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                padding: '7px 10px',
                borderBottom: `1px solid ${ui.border}`,
                fontSize: '0.75rem',
                fontWeight: 700,
                color: ui.textBright,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>Structure ({symbols.length})</span>
              <button className="btn-icon" style={{ width: 20, height: 20 }} onClick={() => setShowStructure(false)}>
                <X size={12} />
              </button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '4px 0' }}>
              {symbols.length === 0 ? (
                <div style={{ padding: 14, fontSize: '0.74rem', color: ui.textMuted }}>
                  No symbols detected in this file.
                </div>
              ) : (
                symbols.map((sym, idx) => {
                  const badge = SYMBOL_BADGE[sym.kind];
                  const isActive = activeSymbol?.line === sym.line && activeSymbol?.name === sym.name;
                  return (
                    <button
                      key={`${sym.name}-${sym.line}-${idx}`}
                      onClick={() => jumpToLine(sym.line)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                        padding: '5px 10px',
                        border: 'none',
                        background: isActive ? ui.selection : 'transparent',
                        color: isActive ? ui.textBright : ui.text,
                        cursor: 'pointer',
                        textAlign: 'left',
                        fontSize: '0.76rem',
                      }}
                    >
                      <span
                        style={{
                          width: 16,
                          height: 16,
                          borderRadius: 3,
                          background: 'rgba(255,255,255,0.06)',
                          color: badge.color,
                          fontWeight: 700,
                          fontSize: '0.68rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {badge.label}
                      </span>
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {sym.name}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: '#7a7e85' }}>:{sym.line}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom OpenIDEA Tool Window (Problems / Terminal) */}
      {bottomTab !== 'none' && (
        <div
          style={{
            height: bottomHeight,
            minHeight: 110,
            maxHeight: '75%',
            flexShrink: 0,
            background: ui.panel,
            borderTop: `1px solid ${isResizingBottom ? ui.accent : ui.border}`,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          {/* Vertical Resize Drag Handle */}
          <div
            role="separator"
            aria-orientation="horizontal"
            title="Drag to resize terminal (double-click to toggle size)"
            onMouseDown={(e) => {
              e.preventDefault();
              const startY = e.clientY;
              const startHeight = bottomHeight;
              let latestHeight = startHeight;
              setIsResizingBottom(true);
              document.body.style.cursor = 'row-resize';

              const onMouseMove = (moveEvent: MouseEvent) => {
                const maxH = Math.max(240, Math.floor(window.innerHeight * 0.72));
                latestHeight = Math.max(110, Math.min(maxH, startHeight + (startY - moveEvent.clientY)));
                setBottomHeight(latestHeight);
              };

              const onMouseUp = () => {
                setIsResizingBottom(false);
                document.body.style.cursor = '';
                window.removeEventListener('mousemove', onMouseMove);
                window.removeEventListener('mouseup', onMouseUp);
                try {
                  localStorage.setItem('nodir_code_terminal_height_v1', String(latestHeight));
                } catch {}
              };

              window.addEventListener('mousemove', onMouseMove);
              window.addEventListener('mouseup', onMouseUp);
            }}
            onDoubleClick={() => {
              const next = bottomHeight > 300 ? 220 : 380;
              setBottomHeight(next);
              try {
                localStorage.setItem('nodir_code_terminal_height_v1', String(next));
              } catch {}
            }}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 6,
              cursor: 'row-resize',
              zIndex: 10,
              background: isResizingBottom ? ui.accent : 'transparent',
              opacity: isResizingBottom ? 0.55 : 1,
              transition: 'background-color 0.12s ease',
            }}
          />
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '4px 10px',
              background: ui.surface,
              borderBottom: `1px solid ${ui.border}`,
              fontSize: '0.74rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                className="tool-btn"
                onClick={() => setBottomTab('problems')}
                style={bottomTab === 'problems' ? { background: '#3574f0', color: '#fff' } : undefined}
              >
                <AlertTriangle size={12} />
                <span>Problems ({diagnostics.length})</span>
              </button>
              <button
                className="tool-btn"
                onClick={() => setBottomTab('terminal')}
                style={bottomTab === 'terminal' ? { background: '#3574f0', color: '#fff' } : undefined}
              >
                <Terminal size={12} />
                <span>Terminal</span>
              </button>
              {bottomTab === 'terminal' && (
                <span
                  title={termCwd || parentDir || 'workspace'}
                  style={{
                    fontSize: '0.69rem',
                    fontFamily: 'var(--font-mono)',
                    color: ui.textMuted,
                    padding: '2px 7px',
                    borderRadius: 5,
                    background: ui.bg,
                    border: `1px solid ${ui.border}`,
                    maxWidth: 220,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {(termCwd || parentDir || 'workspace').split(/[\\/]/).filter(Boolean).pop() || 'workspace'}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {bottomTab === 'terminal' && termHistory.length > 0 && (
                <>
                  <button
                    className="btn-icon"
                    style={{ width: 22, height: 22 }}
                    title="Copy Terminal Output"
                    onClick={() => {
                      const text = termHistory
                        .map((item) => `$ ${item.command}\n${item.stdout || ''}${item.stderr || ''}`.trimEnd())
                        .join('\n\n');
                      navigator.clipboard?.writeText(text).catch(() => {});
                    }}
                  >
                    <Copy size={11} />
                  </button>
                  <button
                    className="btn-icon"
                    style={{ width: 22, height: 22 }}
                    title="Clear Terminal (Ctrl+L)"
                    onClick={() => setTermHistory([])}
                  >
                    <Trash2 size={11} />
                  </button>
                </>
              )}
              <button
                className="btn-icon"
                style={{ width: 22, height: 22 }}
                title={bottomHeight > 320 ? 'Restore Panel Size' : 'Maximize Panel'}
                onClick={() => {
                  const next = bottomHeight > 320 ? 220 : Math.max(360, Math.floor(window.innerHeight * 0.58));
                  setBottomHeight(next);
                  try {
                    localStorage.setItem('nodir_code_terminal_height_v1', String(next));
                  } catch {}
                }}
              >
                {bottomHeight > 320 ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
              </button>
              <button className="btn-icon" style={{ width: 22, height: 22 }} title="Close Panel" onClick={() => setBottomTab('none')}>
                <X size={12} />
              </button>
            </div>
          </div>

          {bottomTab === 'problems' ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: ui.bg }}>
              {diagnostics.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    borderBottom: `1px solid ${ui.border}`,
                    background: ui.surface,
                    fontSize: '0.7rem',
                  }}
                >
                  {(
                    [
                      { id: 'all', label: `All (${diagnostics.length})`, color: ui.textBright },
                      { id: 'error', label: `Errors (${errorCount})`, color: '#f75464' },
                      { id: 'warning', label: `Warnings (${warnCount})`, color: '#e5c07b' },
                      { id: 'info', label: `Info (${infoCount})`, color: '#56a8f5' },
                    ] as const
                  ).map((pill) => {
                    const active = problemFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setProblemFilter(pill.id)}
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          border: `1px solid ${active ? pill.color : ui.border}`,
                          background: active ? `color-mix(in srgb, ${pill.color} 15%, transparent)` : 'transparent',
                          color: active ? pill.color : ui.textMuted,
                          fontSize: '0.69rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>
              )}
              <div style={{ flex: 1, overflowY: 'auto', padding: '6px 8px' }}>
                {filteredDiagnostics.length === 0 ? (
                  <div
                    style={{
                      padding: '16px 12px',
                      fontSize: '0.77rem',
                      color: diagnostics.length === 0 ? '#6aab73' : ui.textMuted,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span>
                      {diagnostics.length === 0
                        ? `✓ No problems or TODOs detected in ${file.name}.`
                        : `No ${problemFilter} items in ${file.name}.`}
                    </span>
                  </div>
                ) : (
                  filteredDiagnostics.map((d, idx) => (
                    <button
                      key={`${d.line}-${d.col}-${idx}`}
                      onClick={() => jumpToLine(d.line, d.col)}
                      className="minimal-menu-item"
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '6px 10px',
                        borderRadius: 7,
                        background: 'transparent',
                        border: 'none',
                        color: ui.textBright,
                        cursor: 'pointer',
                        fontSize: '0.76rem',
                        textAlign: 'left',
                      }}
                    >
                      {d.severity === 'error' ? (
                        <AlertCircle size={13} style={{ color: '#f75464', flexShrink: 0 }} />
                      ) : d.severity === 'warning' ? (
                        <AlertTriangle size={13} style={{ color: '#e5c07b', flexShrink: 0 }} />
                      ) : (
                        <Info size={13} style={{ color: '#56a8f5', flexShrink: 0 }} />
                      )}
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {d.message}
                      </span>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          color: ui.textMuted,
                          background: ui.surface,
                          border: `1px solid ${ui.border}`,
                          borderRadius: 5,
                          padding: '1px 6px',
                          fontSize: '0.68rem',
                          flexShrink: 0,
                        }}
                      >
                        Ln {d.line} : Col {d.col}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div
              style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: ui.bg }}
              onClick={() => {
                if (!window.getSelection()?.toString()) {
                  termInputRef.current?.focus();
                }
              }}
            >
              <div
                ref={termScrollRef}
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '10px 14px',
                  fontFamily: "'JetBrains Mono', Consolas, monospace",
                  fontSize: '0.76rem',
                  lineHeight: 1.5,
                  userSelect: 'text',
                  WebkitUserSelect: 'text',
                }}
              >
                {termHistory.length === 0 ? (
                  <div style={{ color: ui.textMuted, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div>
                      <span style={{ color: ui.accent, fontWeight: 700 }}>❯</span>{' '}
                      Ready in <span style={{ color: ui.textBright }}>{termCwd || parentDir || 'workspace'}</span>
                    </div>
                    <div style={{ fontSize: '0.71rem', opacity: 0.8 }}>
                      Press <strong>Shift+F10</strong> to run file, or type any shell command (<code>cd</code>, <code>pwd</code>, <code>clear</code>, <code>Ctrl+L</code>).
                    </div>
                  </div>
                ) : (
                  <CodeTerminalHistoryList
                    history={termHistory}
                    ui={ui}
                    onRerun={executeCommand}
                  />
                )}
              </div>
              {termSuggestions.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '5px 12px',
                    borderTop: `1px solid ${ui.border}`,
                    background: ui.panel,
                    overflowX: 'auto',
                    scrollbarWidth: 'none',
                  }}
                >
                  <span style={{ fontSize: '0.67rem', color: ui.textMuted, flexShrink: 0 }}>Tab:</span>
                  {termSuggestions.map((cand, idx) => {
                    const isSelected = idx === termSuggestionIdx;
                    return (
                      <button
                        key={cand}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          applyTerminalCompletion(cand);
                        }}
                        style={{
                          padding: '2px 7px',
                          borderRadius: 5,
                          border: `1px solid ${isSelected ? ui.accent : ui.border}`,
                          background: isSelected ? `color-mix(in srgb, ${ui.accent} 20%, ${ui.surface})` : ui.surface,
                          color: cand.endsWith('/') ? '#f59e0b' : ui.textBright,
                          fontFamily: "'JetBrains Mono', Consolas, monospace",
                          fontSize: '0.7rem',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {cand}
                      </button>
                    );
                  })}
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const cmd = termCommand.trim();
                  setTermSuggestions([]);
                  setTermSuggestionIdx(-1);
                  if (cmd) {
                    setTermCommand('');
                    executeCommand(cmd);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 12px',
                  borderTop: `1px solid ${ui.border}`,
                  background: ui.surface,
                }}
              >
                <span style={{ color: ui.accent, fontFamily: "'JetBrains Mono', Consolas, monospace", fontWeight: 700, fontSize: '0.8rem' }}>
                  ❯
                </span>
                <input
                  ref={termInputRef}
                  value={termCommand}
                  onChange={(e) => {
                    setTermCommand(e.target.value);
                    if (termSuggestions.length > 0) {
                      setTermSuggestions([]);
                      setTermSuggestionIdx(-1);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab') {
                      e.preventDefault();
                      handleTerminalTabComplete(e.shiftKey);
                      return;
                    }
                    if (e.key === 'Escape' && termSuggestions.length > 0) {
                      e.preventDefault();
                      setTermSuggestions([]);
                      setTermSuggestionIdx(-1);
                      return;
                    }
                    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
                      e.preventDefault();
                      setTermHistory([]);
                      setTermSuggestions([]);
                      setTermSuggestionIdx(-1);
                      return;
                    }
                    if (e.key === 'ArrowUp' && termHistory.length > 0) {
                      e.preventDefault();
                      const nextIdx = termCmdIdx < 0 ? termHistory.length - 1 : Math.max(0, termCmdIdx - 1);
                      setTermCmdIdx(nextIdx);
                      setTermCommand(termHistory[nextIdx]?.command || '');
                    } else if (e.key === 'ArrowDown' && termCmdIdx >= 0) {
                      e.preventDefault();
                      const nextIdx = termCmdIdx + 1;
                      if (nextIdx >= termHistory.length) {
                        setTermCmdIdx(-1);
                        setTermCommand('');
                      } else {
                        setTermCmdIdx(nextIdx);
                        setTermCommand(termHistory[nextIdx]?.command || '');
                      }
                    }
                  }}
                  placeholder={`Type a command (${(termCwd || parentDir || 'workspace').split(/[\\/]/).filter(Boolean).pop() || 'workspace'})...`}
                  readOnly={isRunning}
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: ui.textBright,
                    fontFamily: "'JetBrains Mono', Consolas, monospace",
                    fontSize: '0.78rem',
                  }}
                />
                <button
                  type="submit"
                  className="tool-btn"
                  disabled={isRunning || !termCommand.trim()}
                  style={{
                    background: isRunning ? 'rgba(56, 189, 248, 0.16)' : undefined,
                    color: isRunning ? '#38bdf8' : undefined,
                  }}
                >
                  {isRunning ? 'Running...' : 'Run'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* OpenIDEA Bottom Status Bar */}
      <div
        style={{
          padding: '4px 12px',
          background: ui.surface,
          borderTop: `1px solid ${ui.border}`,
          fontSize: '0.72rem',
          color: ui.textMuted,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span
            onClick={() => {
              setShowGoToLine(true);
              setTimeout(() => goToInputRef.current?.focus(), 20);
            }}
            style={{ cursor: 'pointer', color: ui.textBright }}
            title="Go to Line (Ctrl+G)"
          >
            Ln {cursorInfo.line}, Col {cursorInfo.col}
          </span>
          {cursorInfo.selected > 0 && <span>({cursorInfo.selected} chars selected)</span>}
          <span>{lineCount} lines</span>
          <span
            onClick={() => setBottomTab((t) => (t === 'problems' ? 'none' : 'problems'))}
            style={{ cursor: 'pointer', color: errorCount > 0 ? '#f75464' : warnCount > 0 ? '#e5c07b' : ui.textMuted }}
            title="Toggle Problems (Alt+6)"
          >
            {errorCount} err, {warnCount} warn
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span>UTF-8</span>
          <span>{lineEnding}</span>
          <span
            onClick={() => setTabSize((t) => (t === 2 ? 4 : 2))}
            style={{ cursor: 'pointer' }}
            title="Click to toggle tab width"
          >
            Spaces: {tabSize}
          </span>
          <span
            onClick={() => setWordWrap((w) => !w)}
            style={{ cursor: 'pointer' }}
            title="Click to toggle word wrap"
          >
            Wrap: {wordWrap ? 'On' : 'Off'}
          </span>
          <span style={{ color: ui.accent, fontWeight: 600 }}>{languageName}</span>
        </div>
      </div>
    </div>
  );
});

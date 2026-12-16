import { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import { Compartment, EditorState } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
  placeholder as cmPlaceholder,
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
} from '@codemirror/commands';
import {
  HighlightStyle,
  syntaxHighlighting,
  bracketMatching,
  indentOnInput,
} from '@codemirror/language';
import { markdown } from '@codemirror/lang-markdown';
import { search, searchKeymap } from '@codemirror/search';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { tags } from '@lezer/highlight';

export interface MarkdownSourceHandle {
  focus: () => void;
  insertFormatting: (prefix: string, suffix?: string) => void;
  undo: () => void;
  redo: () => void;
  scrollToLine: (lineNumber: number) => void;
  getScrollRatio: () => number;
  setScrollRatio: (ratio: number) => void;
  getScrollTop: () => number;
  setScrollTop: (top: number) => void;
}

interface MarkdownSourceEditorProps {
  fileKey: string;
  value: string;
  fontSize: number;
  placeholder?: string;
  onChange: (nextValue: string) => void;
  onActiveLineChange?: (line: number) => void;
  onHistoryChange?: (canUndo: boolean, canRedo: boolean) => void;
  onScroll?: (scrollTop: number, scrollRatio: number) => void;
}

const markdownHighlightStyle = HighlightStyle.define([
  { tag: tags.heading1, color: 'var(--primary)', fontWeight: '800', fontSize: '1.25em' },
  { tag: tags.heading2, color: 'var(--primary)', fontWeight: '700', fontSize: '1.14em' },
  { tag: [tags.heading3, tags.heading4, tags.heading5, tags.heading6], color: 'var(--primary)', fontWeight: '700' },
  { tag: tags.strong, fontWeight: '700', color: 'var(--text-main)' },
  { tag: tags.emphasis, fontStyle: 'italic', color: 'var(--text-main)' },
  { tag: tags.strikethrough, textDecoration: 'line-through', color: 'var(--text-dim)' },
  { tag: [tags.monospace, tags.processingInstruction], color: 'var(--accent-emerald, #10b981)' },
  { tag: [tags.link, tags.url], color: 'var(--accent-cyan, #38bdf8)', textDecoration: 'underline' },
  { tag: tags.quote, color: 'var(--text-muted)', fontStyle: 'italic' },
  { tag: [tags.list, tags.punctuation, tags.meta], color: 'var(--text-dim)' },
]);

function buildMarkdownTheme(fontSize: number) {
  return EditorView.theme({
    '&': {
      height: '100%',
      width: '100%',
      backgroundColor: 'var(--bg-main)',
      color: 'var(--text-main)',
      fontSize: `${fontSize}px`,
      fontFamily: "var(--font-mono, 'JetBrains Mono', 'Fira Code', Consolas, monospace)",
    },
    '.cm-scroller': {
      overflow: 'auto',
      lineHeight: '1.7',
      fontFamily: 'inherit',
    },
    '.cm-content': {
      padding: '24px 28px 160px 12px',
      caretColor: 'var(--primary)',
      maxWidth: '900px',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: 'var(--primary)',
      borderLeftWidth: '2px',
    },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, &.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'rgba(59, 130, 246, 0.28)',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(128, 128, 128, 0.06)',
    },
    '.cm-gutters': {
      backgroundColor: 'var(--bg-main)',
      color: 'var(--text-dim)',
      borderRight: '1px solid var(--border-color)',
      userSelect: 'none',
      paddingRight: '4px',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(128, 128, 128, 0.08)',
      color: 'var(--text-main)',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 10px 0 12px',
      minWidth: '38px',
    },
    '.cm-panels': {
      backgroundColor: 'var(--bg-surface)',
      color: 'var(--text-main)',
      borderBottom: '1px solid var(--border-color)',
    },
    '.cm-textfield': {
      backgroundColor: 'var(--bg-main)',
      color: 'var(--text-main)',
      border: '1px solid var(--border-color)',
      borderRadius: '5px',
      padding: '3px 8px',
      outline: 'none',
    },
    '.cm-button': {
      backgroundColor: 'var(--bg-surface-elevated)',
      backgroundImage: 'none',
      color: 'var(--text-main)',
      border: '1px solid var(--border-color)',
      borderRadius: '5px',
      padding: '3px 8px',
      cursor: 'pointer',
    },
  });
}

export const MarkdownSourceEditor = forwardRef<MarkdownSourceHandle, MarkdownSourceEditorProps>(
  ({ fileKey, value, fontSize, placeholder, onChange, onActiveLineChange, onHistoryChange, onScroll }, ref) => {
    const hostRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);
    const themeCompRef = useRef(new Compartment());
    const isApplyingExternalRef = useRef<boolean>(false);

    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const onActiveLineRef = useRef(onActiveLineChange);
    onActiveLineRef.current = onActiveLineChange;
    const onHistoryRef = useRef(onHistoryChange);
    onHistoryRef.current = onHistoryChange;
    const onScrollRef = useRef(onScroll);
    onScrollRef.current = onScroll;

    const wrapOrInsert = (prefix: string, suffix = '') => {
      const view = viewRef.current;
      if (!view) return;
      const sel = view.state.selection.main;
      const selectedText = view.state.sliceDoc(sel.from, sel.to);
      const insertText = `${prefix}${selectedText}${suffix}`;
      const cursorPos = selectedText
        ? sel.from + insertText.length
        : sel.from + prefix.length;
      view.dispatch({
        changes: { from: sel.from, to: sel.to, insert: insertText },
        selection: { anchor: cursorPos },
      });
      view.focus();
    };

    useImperativeHandle(ref, () => ({
      focus: () => viewRef.current?.focus(),
      insertFormatting: wrapOrInsert,
      undo: () => {
        if (viewRef.current) {
          undo(viewRef.current);
          viewRef.current.focus();
        }
      },
      redo: () => {
        if (viewRef.current) {
          redo(viewRef.current);
          viewRef.current.focus();
        }
      },
      scrollToLine: (lineNumber: number) => {
        const view = viewRef.current;
        if (!view) return;
        const clamped = Math.max(1, Math.min(lineNumber, view.state.doc.lines));
        const line = view.state.doc.line(clamped);
        view.dispatch({
          selection: { anchor: line.from },
          effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
        });
        view.focus();
      },
      getScrollRatio: () => {
        const scroller = viewRef.current?.scrollDOM;
        if (!scroller) return 0;
        const max = scroller.scrollHeight - scroller.clientHeight;
        return max > 0 ? scroller.scrollTop / max : 0;
      },
      setScrollRatio: (ratio: number) => {
        const scroller = viewRef.current?.scrollDOM;
        if (!scroller) return;
        const max = scroller.scrollHeight - scroller.clientHeight;
        if (max > 0) {
          scroller.scrollTop = Math.max(0, Math.min(1, ratio)) * max;
        }
      },
      getScrollTop: () => viewRef.current?.scrollDOM.scrollTop ?? 0,
      setScrollTop: (top: number) => {
        if (viewRef.current?.scrollDOM) {
          viewRef.current.scrollDOM.scrollTop = top;
        }
      },
    }));

    useEffect(() => {
      const host = hostRef.current;
      if (!host) return;

      const updateListener = EditorView.updateListener.of((update) => {
        if (update.docChanged && !isApplyingExternalRef.current) {
          onChangeRef.current(update.state.doc.toString());
        }
        if (update.docChanged || update.selectionSet) {
          const head = update.state.selection.main.head;
          const lineNum = update.state.doc.lineAt(head).number;
          onActiveLineRef.current?.(lineNum);
          onHistoryRef.current?.(undoDepth(update.state) > 0, redoDepth(update.state) > 0);
        }
      });

      const mdShortcuts = keymap.of([
        {
          key: 'Mod-b',
          run: () => {
            wrapOrInsert('**', '**');
            return true;
          },
        },
        {
          key: 'Mod-i',
          run: () => {
            wrapOrInsert('*', '*');
            return true;
          },
        },
        indentWithTab,
      ]);

      const state = EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          EditorView.lineWrapping,
          markdown(),
          syntaxHighlighting(markdownHighlightStyle),
          search({ top: true }),
          placeholder ? cmPlaceholder(placeholder) : [],
          themeCompRef.current.of(buildMarkdownTheme(fontSize)),
          keymap.of([
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...searchKeymap,
            ...historyKeymap,
          ]),
          mdShortcuts,
          updateListener,
        ],
      });

      const view = new EditorView({ state, parent: host });
      viewRef.current = view;

      const handleDomScroll = () => {
        const scroller = view.scrollDOM;
        const max = scroller.scrollHeight - scroller.clientHeight;
        const ratio = max > 0 ? scroller.scrollTop / max : 0;
        onScrollRef.current?.(scroller.scrollTop, ratio);
      };
      view.scrollDOM.addEventListener('scroll', handleDomScroll, { passive: true });

      return () => {
        view.scrollDOM.removeEventListener('scroll', handleDomScroll);
        view.destroy();
        viewRef.current = null;
      };
    }, [fileKey]);

    useEffect(() => {
      viewRef.current?.dispatch({
        effects: themeCompRef.current.reconfigure(buildMarkdownTheme(fontSize)),
      });
    }, [fontSize]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const current = view.state.doc.toString();
      if (value !== current) {
        isApplyingExternalRef.current = true;
        view.dispatch({
          changes: { from: 0, to: current.length, insert: value },
        });
        isApplyingExternalRef.current = false;
      }
    }, [value]);

    return <div ref={hostRef} style={{ width: '100%', height: '100%', overflow: 'hidden' }} />;
  },
);

MarkdownSourceEditor.displayName = 'MarkdownSourceEditor';

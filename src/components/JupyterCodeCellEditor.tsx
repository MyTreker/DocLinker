import React, { useEffect, useRef } from 'react';
import { EditorState, Compartment, Prec } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightSpecialChars,
  drawSelection
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  syntaxHighlighting,
  HighlightStyle,
  indentOnInput,
  bracketMatching
} from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { python } from '@codemirror/lang-python';
import { markdown } from '@codemirror/lang-markdown';
import { tags } from '@lezer/highlight';

interface JupyterCodeCellEditorProps {
  value: string;
  language: 'python' | 'markdown';
  autoFocus?: boolean;
  onChange: (value: string) => void;
  onRunCell?: (advance: boolean) => void;
  onFocus?: () => void;
}

const jnbHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--hl-keyword)', fontWeight: '600' },
  { tag: [tags.name, tags.deleted, tags.character, tags.macroName], color: 'var(--text-main)' },
  { tag: [tags.function(tags.variableName), tags.labelName], color: 'var(--hl-function)' },
  { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: 'var(--hl-builtin)' },
  { tag: [tags.definition(tags.name), tags.separator], color: 'var(--text-main)' },
  { tag: [tags.typeName, tags.className, tags.number, tags.changed, tags.annotation, tags.modifier, tags.self, tags.namespace], color: 'var(--hl-number)' },
  { tag: [tags.operator, tags.operatorKeyword, tags.url, tags.escape, tags.regexp, tags.link], color: 'var(--hl-type)' },
  { tag: [tags.meta, tags.comment], color: 'var(--hl-comment)', fontStyle: 'italic' },
  { tag: tags.strong, fontWeight: 'bold', color: 'var(--text-main)' },
  { tag: tags.emphasis, fontStyle: 'italic', color: 'var(--text-main)' },
  { tag: tags.heading, color: 'var(--hl-function)', fontWeight: 'bold' },
  { tag: [tags.atom, tags.bool, tags.special(tags.variableName)], color: 'var(--hl-builtin)' },
  { tag: [tags.processingInstruction, tags.string, tags.inserted], color: 'var(--hl-string)' },
  { tag: tags.invalid, color: 'var(--accent-rose)' }
]);

const jnbTheme = EditorView.theme({
  '&': {
    backgroundColor: 'transparent',
    color: 'var(--text-main)',
    fontSize: '0.84rem',
    fontFamily: 'var(--font-mono)'
  },
  '.cm-content': {
    padding: '8px 0',
    caretColor: 'var(--text-main)',
    minHeight: '34px'
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: 'var(--text-main) !important',
    borderLeftWidth: '2px !important'
  },
  '.cm-line': {
    padding: '0 10px'
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    color: 'var(--text-dim)',
    border: 'none',
    minWidth: '32px',
    fontSize: '0.73rem',
    userSelect: 'none'
  },
  '.cm-gutterElement': {
    padding: '0 6px 0 8px'
  },
  '.cm-activeLine': {
    backgroundColor: 'var(--bg-surface-hover)'
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'transparent',
    color: 'var(--text-muted)'
  },
  '&.cm-focused': {
    outline: 'none'
  },
  '.cm-selectionBackground, ::selection': {
    backgroundColor: 'rgba(99, 102, 241, 0.25) !important'
  }
});

export const JupyterCodeCellEditor: React.FC<JupyterCodeCellEditorProps> = ({
  value,
  language,
  autoFocus = false,
  onChange,
  onRunCell,
  onFocus
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langCompartment = useRef(new Compartment());

  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRunCell);
  const onFocusRef = useRef(onFocus);
  onChangeRef.current = onChange;
  onRunRef.current = onRunCell;
  onFocusRef.current = onFocus;

  useEffect(() => {
    if (!hostRef.current) return;

    const runKeymap = Prec.highest(
      keymap.of([
        {
          key: 'Shift-Enter',
          run: () => {
            onRunRef.current?.(true);
            return true;
          }
        },
        {
          key: 'Mod-Enter',
          run: () => {
            onRunRef.current?.(false);
            return true;
          }
        }
      ])
    );

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightSpecialChars(),
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        highlightActiveLine(),
        syntaxHighlighting(jnbHighlightStyle),
        jnbTheme,
        langCompartment.current.of(language === 'markdown' ? markdown() : python()),
        runKeymap,
        keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
          if (update.focusChanged && update.view.hasFocus) {
            onFocusRef.current?.();
          }
        })
      ]
    });

    const view = new EditorView({
      state,
      parent: hostRef.current
    });

    viewRef.current = view;
    if (autoFocus) {
      requestAnimationFrame(() => view.focus());
    }

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: langCompartment.current.reconfigure(language === 'markdown' ? markdown() : python())
    });
  }, [language]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value }
      });
    }
  }, [value]);

  return <div ref={hostRef} className="jnb-cm-host" />;
};

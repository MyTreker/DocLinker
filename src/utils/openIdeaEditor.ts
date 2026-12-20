import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { linter, type Diagnostic } from '@codemirror/lint';
import { invoke } from '@tauri-apps/api/core';
import { tags } from '@lezer/highlight';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { rust } from '@codemirror/lang-rust';
import { java } from '@codemirror/lang-java';
import { cpp } from '@codemirror/lang-cpp';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { sql } from '@codemirror/lang-sql';
import { markdown } from '@codemirror/lang-markdown';
import { xml } from '@codemirror/lang-xml';
import { yaml } from '@codemirror/lang-yaml';
import { go } from '@codemirror/lang-go';
import { StreamLanguage } from '@codemirror/language';
import { csharp } from '@codemirror/legacy-modes/mode/clike';
import { lua } from '@codemirror/legacy-modes/mode/lua';

export interface CodeSymbol {
  name: string;
  kind: 'class' | 'interface' | 'struct' | 'enum' | 'function' | 'method' | 'const';
  line: number;
}

export type CodeThemeId =
  | 'openidea-dark'
  | 'openidea-light'
  | 'one-dark'
  | 'dracula'
  | 'tokyo-night'
  | 'github-light';

export interface CodeThemeUiColors {
  bg: string;
  surface: string;
  panel: string;
  border: string;
  text: string;
  textMuted: string;
  textBright: string;
  accent: string;
  selection: string;
  activeLine: string;
  isDark: boolean;
}

export interface CodeThemeMeta {
  id: CodeThemeId;
  name: string;
  ui: CodeThemeUiColors;
}

interface TokenPalette {
  keyword: string;
  func: string;
  type: string;
  string: string;
  number: string;
  comment: string;
  docComment: string;
  property: string;
  tag: string;
  meta: string;
  regexp: string;
  invalid: string;
}

const THEME_SPECS: Record<CodeThemeId, { name: string; ui: CodeThemeUiColors; tokens: TokenPalette }> = {
  'openidea-dark': {
    name: 'OpenIDEA Dark',
    ui: {
      bg: '#1e1f22',
      surface: '#2b2d30',
      panel: '#26282e',
      border: '#393b40',
      text: '#bcbec4',
      textMuted: '#7a7e85',
      textBright: '#dfe1e5',
      accent: '#56a8f5',
      selection: '#214283',
      activeLine: '#26282e',
      isDark: true,
    },
    tokens: {
      keyword: '#cf8e6d',
      func: '#56a8f5',
      type: '#bcbec4',
      string: '#6aab73',
      number: '#2aacb8',
      comment: '#7a7e85',
      docComment: '#5f826b',
      property: '#c77dbb',
      tag: '#d5b778',
      meta: '#b3ae60',
      regexp: '#42c3d4',
      invalid: '#f75464',
    },
  },
  'openidea-light': {
    name: 'OpenIDEA Light',
    ui: {
      bg: '#ffffff',
      surface: '#f7f8fa',
      panel: '#f0f2f5',
      border: '#dfe1e5',
      text: '#1f2328',
      textMuted: '#6e7681',
      textBright: '#090b0e',
      accent: '#3574f0',
      selection: '#d3e3fd',
      activeLine: '#f5f8fe',
      isDark: false,
    },
    tokens: {
      keyword: '#0033b3',
      func: '#00627a',
      type: '#1f2328',
      string: '#067d17',
      number: '#1750eb',
      comment: '#8c8c8c',
      docComment: '#5a7d5a',
      property: '#871094',
      tag: '#0033b3',
      meta: '#9e880d',
      regexp: '#00627a',
      invalid: '#cf222e',
    },
  },
  'one-dark': {
    name: 'One Dark Pro',
    ui: {
      bg: '#282c34',
      surface: '#21252b',
      panel: '#2c313a',
      border: '#3b4048',
      text: '#abb2bf',
      textMuted: '#636d83',
      textBright: '#e6edf3',
      accent: '#61afef',
      selection: '#3e4451',
      activeLine: '#2c313c',
      isDark: true,
    },
    tokens: {
      keyword: '#c678dd',
      func: '#61afef',
      type: '#e5c07b',
      string: '#98c379',
      number: '#d19a66',
      comment: '#5c6370',
      docComment: '#7f848e',
      property: '#e06c75',
      tag: '#e06c75',
      meta: '#e5c07b',
      regexp: '#56b6c2',
      invalid: '#f44747',
    },
  },
  dracula: {
    name: 'Dracula',
    ui: {
      bg: '#282a36',
      surface: '#21222c',
      panel: '#303341',
      border: '#44475a',
      text: '#f8f8f2',
      textMuted: '#6272a4',
      textBright: '#ffffff',
      accent: '#bd93f9',
      selection: '#44475a',
      activeLine: '#313442',
      isDark: true,
    },
    tokens: {
      keyword: '#ff79c6',
      func: '#50fa7b',
      type: '#8be9fd',
      string: '#f1fa8c',
      number: '#bd93f9',
      comment: '#6272a4',
      docComment: '#6272a4',
      property: '#8be9fd',
      tag: '#ff79c6',
      meta: '#ffb86c',
      regexp: '#ff5555',
      invalid: '#ff5555',
    },
  },
  'tokyo-night': {
    name: 'Tokyo Night',
    ui: {
      bg: '#1a1b26',
      surface: '#16161e',
      panel: '#1f2335',
      border: '#292e42',
      text: '#a9b1d6',
      textMuted: '#565f89',
      textBright: '#c0caf5',
      accent: '#7aa2f7',
      selection: '#283457',
      activeLine: '#24283b',
      isDark: true,
    },
    tokens: {
      keyword: '#bb9af7',
      func: '#7aa2f7',
      type: '#2ac3de',
      string: '#9ece6a',
      number: '#ff9e64',
      comment: '#565f89',
      docComment: '#6172b0',
      property: '#73daca',
      tag: '#f7768e',
      meta: '#e0af68',
      regexp: '#b4f9f8',
      invalid: '#f7768e',
    },
  },
  'github-light': {
    name: 'GitHub Light',
    ui: {
      bg: '#ffffff',
      surface: '#f6f8fa',
      panel: '#eef1f4',
      border: '#d0d7de',
      text: '#24292f',
      textMuted: '#6e7781',
      textBright: '#1f2328',
      accent: '#0969da',
      selection: '#ddf4ff',
      activeLine: '#f6f8fa',
      isDark: false,
    },
    tokens: {
      keyword: '#cf222e',
      func: '#8250df',
      type: '#953800',
      string: '#0a3069',
      number: '#0550ae',
      comment: '#6e7781',
      docComment: '#57606a',
      property: '#0550ae',
      tag: '#116329',
      meta: '#953800',
      regexp: '#0a3069',
      invalid: '#cf222e',
    },
  },
};

export const CODE_THEMES: CodeThemeMeta[] = (Object.keys(THEME_SPECS) as CodeThemeId[]).map((id) => ({
  id,
  name: THEME_SPECS[id].name,
  ui: THEME_SPECS[id].ui,
}));

export function getCodeThemeMeta(id: CodeThemeId): CodeThemeMeta {
  const spec = THEME_SPECS[id] || THEME_SPECS['github-light'];
  return { id: THEME_SPECS[id] ? id : 'github-light', name: spec.name, ui: spec.ui };
}

/**
 * Builds the CodeMirror 6 theme + syntax highlighting extensions for the chosen IDE theme.
 */
export function createOpenIdeaTheme(fontSize: number, themeId: CodeThemeId = 'github-light'): Extension {
  const spec = THEME_SPECS[themeId] || THEME_SPECS['github-light'];
  const { ui, tokens } = spec;

  const editorTheme = EditorView.theme(
    {
      '&': {
        height: '100%',
        backgroundColor: ui.bg,
        color: ui.text,
        fontSize: `${fontSize}px`,
        fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace",
      },
      '.cm-scroller': {
        overflow: 'auto',
        lineHeight: '1.6',
        fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace",
      },
      '.cm-content': {
        caretColor: ui.textBright,
        padding: '12px 0 120px 0',
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: ui.textBright,
        borderLeftWidth: '2px',
      },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: ui.selection,
      },
      '.cm-selectionMatch': {
        backgroundColor: ui.isDark ? 'rgba(52, 95, 148, 0.45)' : 'rgba(53, 116, 240, 0.16)',
        outline: `1px solid ${ui.accent}55`,
      },
      '.cm-activeLine': {
        backgroundColor: ui.activeLine,
      },
      '.cm-gutters': {
        backgroundColor: ui.bg,
        color: ui.textMuted,
        borderRight: `1px solid ${ui.border}`,
        paddingRight: '4px',
        userSelect: 'none',
      },
      '.cm-activeLineGutter': {
        backgroundColor: ui.activeLine,
        color: ui.textBright,
      },
      '.cm-lineNumbers .cm-gutterElement': {
        padding: '0 10px 0 14px',
        minWidth: '42px',
      },
      '.cm-foldGutter .cm-gutterElement': {
        padding: '0 4px',
        cursor: 'pointer',
        color: ui.textMuted,
      },
      '.cm-foldGutter .cm-gutterElement:hover': {
        color: ui.textBright,
      },
      '&.cm-focused .cm-matchingBracket, &.cm-focused .cm-nonmatchingBracket': {
        backgroundColor: ui.selection,
        outline: `1px solid ${ui.accent}`,
        color: ui.textBright,
      },
      '.cm-panels': {
        backgroundColor: ui.surface,
        color: ui.text,
        borderBottom: `1px solid ${ui.border}`,
      },
      '.cm-panels.cm-panels-top': {
        borderBottom: `1px solid ${ui.border}`,
      },
      '.cm-search': {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '6px',
        padding: '8px 12px',
        fontSize: '12px',
      },
      '.cm-textfield': {
        backgroundColor: ui.bg,
        color: ui.textBright,
        border: `1px solid ${ui.border}`,
        borderRadius: '4px',
        padding: '3px 8px',
        outline: 'none',
      },
      '.cm-textfield:focus': {
        borderColor: ui.accent,
      },
      '.cm-button': {
        backgroundColor: ui.panel,
        backgroundImage: 'none',
        color: ui.textBright,
        border: `1px solid ${ui.border}`,
        borderRadius: '4px',
        padding: '3px 9px',
        cursor: 'pointer',
      },
      '.cm-button:hover': {
        borderColor: ui.accent,
      },
      '.cm-tooltip': {
        backgroundColor: ui.surface,
        border: `1px solid ${ui.border}`,
        borderRadius: '6px',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
        color: ui.text,
      },
      '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
        backgroundColor: ui.selection,
        color: ui.textBright,
      },
    },
    { dark: ui.isDark },
  );

  const highlight = HighlightStyle.define([
    { tag: [tags.keyword, tags.operatorKeyword, tags.modifier, tags.controlKeyword], color: tokens.keyword },
    { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: tokens.func },
    { tag: [tags.definition(tags.variableName), tags.definition(tags.function(tags.variableName))], color: tokens.func },
    { tag: [tags.typeName, tags.className, tags.namespace], color: tokens.type, fontWeight: '600' },
    { tag: [tags.string, tags.special(tags.string)], color: tokens.string },
    { tag: [tags.number, tags.integer, tags.float], color: tokens.number },
    { tag: [tags.bool, tags.null, tags.atom], color: tokens.keyword },
    { tag: [tags.comment, tags.lineComment, tags.blockComment], color: tokens.comment, fontStyle: 'italic' },
    { tag: [tags.docComment], color: tokens.docComment, fontStyle: 'italic' },
    { tag: [tags.propertyName, tags.attributeName], color: tokens.property },
    { tag: [tags.tagName], color: tokens.tag },
    { tag: [tags.meta, tags.annotation], color: tokens.meta },
    { tag: [tags.operator, tags.punctuation], color: ui.text },
    { tag: [tags.regexp], color: tokens.regexp },
    { tag: [tags.invalid], color: tokens.invalid, textDecoration: 'underline' },
  ]);

  return [editorTheme, syntaxHighlighting(highlight)];
}

export const openIdeaHighlighting: Extension = [];

export function getLanguageExtension(extOrType: string): Extension {
  const ext = extOrType.toLowerCase().replace(/^\./, '');
  switch (ext) {
    case 'js':
    case 'mjs':
    case 'cjs':
      return javascript();
    case 'jsx':
      return javascript({ jsx: true });
    case 'ts':
    case 'mts':
    case 'cts':
      return javascript({ typescript: true });
    case 'tsx':
      return javascript({ typescript: true, jsx: true });
    case 'py':
    case 'pyw':
    case 'python':
      return python();
    case 'rs':
    case 'rust':
      return rust();
    case 'java':
      return java();
    case 'go':
      return go();
    case 'cs':
    case 'csharp':
      return StreamLanguage.define(csharp);
    case 'lua':
      return StreamLanguage.define(lua);
    case 'c':
    case 'h':
    case 'cpp':
    case 'cc':
    case 'cxx':
    case 'hpp':
    case 'hh':
      return cpp();
    case 'html':
    case 'htm':
      return html();
    case 'css':
    case 'scss':
    case 'less':
      return css();
    case 'json':
    case 'jsonc':
      return json();
    case 'sql':
      return sql();
    case 'md':
    case 'markdown':
      return markdown();
    case 'xml':
    case 'svg':
      return xml();
    case 'yml':
    case 'yaml':
      return yaml();
    default:
      return [];
  }
}

export function getLanguageDisplayName(extOrType: string): string {
  const ext = extOrType.toLowerCase().replace(/^\./, '');
  const map: Record<string, string> = {
    js: 'JavaScript',
    mjs: 'JavaScript',
    cjs: 'JavaScript',
    jsx: 'JSX',
    ts: 'TypeScript',
    mts: 'TypeScript',
    cts: 'TypeScript',
    tsx: 'TSX',
    py: 'Python',
    python: 'Python',
    rs: 'Rust',
    rust: 'Rust',
    java: 'Java',
    go: 'Go',
    cs: 'C#',
    csharp: 'C#',
    lua: 'Lua',
    c: 'C',
    h: 'C Header',
    cpp: 'C++',
    cc: 'C++',
    cxx: 'C++',
    hpp: 'C++ Header',
    html: 'HTML',
    htm: 'HTML',
    css: 'CSS',
    scss: 'SCSS',
    json: 'JSON',
    sql: 'SQL',
    md: 'Markdown',
    xml: 'XML',
    svg: 'SVG',
    yml: 'YAML',
    yaml: 'YAML',
    sh: 'Shell',
    bash: 'Bash',
    ps1: 'PowerShell',
    toml: 'TOML',
  };
  return map[ext] || (ext ? ext.toUpperCase() : 'Plain Text');
}

/**
 * Lightweight symbol extractor for the OpenIDEA Structure panel & active breadcrumb.
 */
export function extractCodeSymbols(code: string): CodeSymbol[] {
  if (!code) return [];
  const symbols: CodeSymbol[] = [];
  const lines = code.split('\n');
  const maxLines = Math.min(lines.length, 6000);

  for (let i = 0; i < maxLines; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('*')) {
      continue;
    }

    const line = i + 1;

    // Class / Interface / Struct / Enum / Trait
    let m = trimmed.match(/^(?:export\s+)?(?:default\s+)?(?:abstract\s+)?(?:pub(?:\([^)]*\))?\s+)?(?:public\s+|private\s+|protected\s+)?(class|interface|struct|enum|trait)\s+([A-Za-z_][A-Za-z0-9_]*)/);
    if (m) {
      const kind = m[1] === 'trait' ? 'interface' : (m[1] as CodeSymbol['kind']);
      symbols.push({ name: m[2], kind, line });
      continue;
    }

    // Rust impl
    m = trimmed.match(/^impl(?:<[^>]+>)?\s+(?:[A-Za-z0-9_:]+\s+for\s+)?([A-Za-z_][A-Za-z0-9_]*)/);
    if (m) {
      symbols.push({ name: `impl ${m[1]}`, kind: 'struct', line });
      continue;
    }

    // JS/TS/Rust/Python function
    m = trimmed.match(/^(?:export\s+)?(?:default\s+)?(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?(?:unsafe\s+)?(?:function|fn|def)\s+([A-Za-z_][A-Za-z0-9_]*)\s*[<(]/);
    if (m) {
      symbols.push({ name: m[1], kind: 'function', line });
      continue;
    }

    // TS/JS const Arrow Function / Component
    m = trimmed.match(/^(?:export\s+)?const\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?::[^=]+)?=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_][A-Za-z0-9_]*)\s*=>/);
    if (m) {
      symbols.push({ name: m[1], kind: 'function', line });
      continue;
    }

    // TS/JS/Java/C++ method inside class
    m = trimmed.match(/^(?:public|private|protected|static|async|override|\s)*([A-Za-z_][A-Za-z0-9_]*)\s*\([^)]*\)\s*(?::\s*[^{]+)?\{$/);
    if (m && !['if', 'for', 'while', 'switch', 'catch', 'constructor'].includes(m[1])) {
      symbols.push({ name: m[1], kind: 'method', line });
    }
  }

  return symbols;
}

export interface IdeDiagnostic {
  from: number;
  to: number;
  line: number;
  col: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export interface IdeCommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
}

function offsetToLineCol(text: string, offset: number): { line: number; col: number } {
  const clamped = Math.max(0, Math.min(offset, text.length));
  const before = text.slice(0, clamped);
  const lines = before.split('\n');
  return { line: lines.length, col: lines[lines.length - 1].length + 1 };
}

/**
 * Lightweight real-time diagnostics for JSON syntax, unmatched brackets, and TODO/FIXME markers.
 */
export function runIdeDiagnostics(code: string, extOrType: string): IdeDiagnostic[] {
  const diagnostics: IdeDiagnostic[] = [];
  if (!code) return diagnostics;

  const ext = extOrType.toLowerCase().replace(/^\./, '');

  // 1. JSON validation
  if (ext === 'json') {
    try {
      JSON.parse(code);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const posMatch = msg.match(/position\s+(\d+)/i);
      const offset = posMatch ? Math.min(Number(posMatch[1]), Math.max(0, code.length - 1)) : 0;
      const { line, col } = offsetToLineCol(code, offset);
      diagnostics.push({
        from: offset,
        to: Math.min(code.length, offset + 1),
        line,
        col,
        severity: 'error',
        message: msg,
      });
    }
  }

  // 2. Unmatched bracket check (skipping strings and line comments)
  const skipBracketLangs = new Set(['md', 'markdown', 'txt', 'html', 'htm', 'xml', 'svg']);
  if (!skipBracketLangs.has(ext) && code.length <= 200_000) {
    const stack: { ch: string; pos: number }[] = [];
    const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
    const closers: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
    let inSingle = false;
    let inDouble = false;
    let inBacktick = false;
    let inLineComment = false;
    let inBlockComment = false;

    for (let i = 0; i < code.length; i++) {
      const ch = code[i];
      const next = code[i + 1];
      const prev = code[i - 1];

      if (inLineComment) {
        if (ch === '\n') inLineComment = false;
        continue;
      }
      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i++;
        }
        continue;
      }
      if (inSingle) {
        if (ch === "'" && prev !== '\\') inSingle = false;
        continue;
      }
      if (inDouble) {
        if (ch === '"' && prev !== '\\') inDouble = false;
        continue;
      }
      if (inBacktick) {
        if (ch === '`' && prev !== '\\') inBacktick = false;
        continue;
      }

      if (ch === '/' && next === '/') {
        inLineComment = true;
        i++;
        continue;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i++;
        continue;
      }
      if (ch === '#' && (ext === 'py' || ext === 'python' || ext === 'sh' || ext === 'bash' || ext === 'yaml' || ext === 'yml' || ext === 'toml')) {
        inLineComment = true;
        continue;
      }
      if (ch === "'") {
        inSingle = true;
        continue;
      }
      if (ch === '"') {
        inDouble = true;
        continue;
      }
      if (ch === '`' && (ext === 'js' || ext === 'jsx' || ext === 'ts' || ext === 'tsx')) {
        inBacktick = true;
        continue;
      }

      if (pairs[ch]) {
        stack.push({ ch, pos: i });
      } else if (closers[ch]) {
        const top = stack[stack.length - 1];
        if (!top || top.ch !== closers[ch]) {
          const { line, col } = offsetToLineCol(code, i);
          diagnostics.push({
            from: i,
            to: i + 1,
            line,
            col,
            severity: 'error',
            message: `Unmatched '${ch}'`,
          });
        } else {
          stack.pop();
        }
      }
    }

    for (const unclosed of stack.slice(-5)) {
      const { line, col } = offsetToLineCol(code, unclosed.pos);
      diagnostics.push({
        from: unclosed.pos,
        to: unclosed.pos + 1,
        line,
        col,
        severity: 'error',
        message: `Unclosed '${unclosed.ch}'`,
      });
    }
  }

  // 3. TODO / FIXME / BUG / HACK annotations
  const todoRegex = /\b(TODO|FIXME|HACK|BUG)\b:?[^\n]*/g;
  let match: RegExpExecArray | null;
  let todoCount = 0;
  while ((match = todoRegex.exec(code)) !== null && todoCount < 30) {
    const { line, col } = offsetToLineCol(code, match.index);
    diagnostics.push({
      from: match.index,
      to: match.index + match[0].length,
      line,
      col,
      severity: match[1] === 'FIXME' || match[1] === 'BUG' ? 'warning' : 'info',
      message: match[0].trim(),
    });
    todoCount++;
  }

  return diagnostics;
}

export function createOpenIdeaLinter(extOrType: string): Extension {
  return linter((view) => {
    const text = view.state.doc.toString();
    return runIdeDiagnostics(text, extOrType).map(
      (d): Diagnostic => ({
        from: d.from,
        to: Math.max(d.from + 1, Math.min(d.to, view.state.doc.length)),
        severity: d.severity,
        message: d.message,
      }),
    );
  });
}

/**
 * IntelliJ-style Format Code (Ctrl+Alt+L).
 */
export function formatCode(code: string, extOrType: string, tabSize: number): string {
  const ext = extOrType.toLowerCase().replace(/^\./, '');
  if (ext === 'json') {
    try {
      return JSON.stringify(JSON.parse(code), null, tabSize) + '\n';
    } catch {
      return code;
    }
  }

  const spaces = ' '.repeat(tabSize);
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let blankRun = 0;

  for (const line of lines) {
    const cleaned = line.replace(/\t/g, spaces).replace(/[ \t]+$/g, '');
    if (cleaned === '') {
      blankRun++;
      if (blankRun <= 2) out.push('');
    } else {
      blankRun = 0;
      out.push(cleaned);
    }
  }

  while (out.length > 0 && out[out.length - 1] === '') {
    out.pop();
  }
  return out.join('\n') + '\n';
}

export function buildRunCommandForFile(filePath: string, extOrType: string): string | null {
  const ext = extOrType.toLowerCase().replace(/^\./, '');
  const quoted = `"${filePath}"`;
  const dotIdx = filePath.lastIndexOf('.');
  const stem = dotIdx > 0 ? filePath.slice(0, dotIdx) : filePath;
  const exe = `"${stem}.exe"`;

  switch (ext) {
    case 'py':
    case 'pyw':
    case 'python':
      return `python ${quoted}`;
    case 'js':
    case 'mjs':
    case 'cjs':
      return `node ${quoted}`;
    case 'ts':
    case 'mts':
      return `npx --yes tsx ${quoted}`;
    case 'ps1':
      return `powershell -ExecutionPolicy Bypass -File ${quoted}`;
    case 'sh':
    case 'bash':
      return `bash ${quoted}`;
    case 'java':
      return `java ${quoted}`;
    case 'c':
      return `gcc ${quoted} -o ${exe} && ${exe}`;
    case 'cpp':
    case 'cc':
    case 'cxx':
      return `g++ ${quoted} -o ${exe} && ${exe}`;
    case 'rs':
    case 'rust':
      return `rustc ${quoted} -o ${exe} && ${exe}`;
    case 'go':
      return `go run ${quoted}`;
    case 'cs':
    case 'csharp':
      // Single-file C# (top-level statements / .NET 6+): `dotnet run <file>` is
      // not supported; compile into a temp project dir then run the dll.
      return `dotnet run --project ${quoted}`;
    case 'lua':
      return `lua ${quoted}`;
    default:
      return null;
  }
}

export async function runIdeCommand(command: string, cwd?: string): Promise<IdeCommandResult> {
  return invoke<IdeCommandResult>('run_ide_command', { command, cwd });
}

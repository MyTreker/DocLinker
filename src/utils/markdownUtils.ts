import { marked } from 'marked';
import katex from 'katex';
import type { Flashcard, TableOfContentsItem } from '../types';
import { highlightCodeSyntax } from './syntaxHighlighter';
import { parseCalloutOrBlockquote, getCalloutConfig, type CalloutConfig } from './calloutEngine';
export { getCalloutConfig, type CalloutConfig };

// Standardized Markdown Renderer (GitHub Flavored Markdown & Obsidian Specs)
const renderer = new marked.Renderer();

// ─── Code Blocks (Terminal Design & Mermaid Diagram Cards) ───────────
renderer.code = function({ text = '', lang }: { text?: string; lang?: string }) {
  const safeText = text || '';
  const language = (lang || 'code').toLowerCase().trim();

  if (language === 'mermaid') {
    return `
      <div class="mermaid-diagram-card mermaid-minimal-card" data-mermaid="${encodeURIComponent(safeText)}">
        <div class="mermaid-minimal-actions">
          <div class="mermaid-toolbar-actions"></div>
          <button class="copy-code-btn eqn-copy-btn code-minimal-copy mermaid-action-btn" data-code="${encodeURIComponent(safeText)}" title="Copy Mermaid Code">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
          </button>
        </div>
        <div class="mermaid-container">
          <div class="mermaid-loading" style="padding: 20px; text-align: center; color: var(--text-muted); font-size: 0.8rem;">Rendering diagram...</div>
        </div>
      </div>
    `;
  }

  const highlightedCode = highlightCodeSyntax(safeText, lang || 'code');
  const langLabel = lang ? language.toUpperCase() : '';

  return `
    <div class="code-minimal-card">
      <div class="code-minimal-actions">
        ${langLabel ? `<span class="code-minimal-lang">${langLabel}</span>` : ''}
        <button class="copy-code-btn eqn-copy-btn code-minimal-copy" data-code="${encodeURIComponent(safeText)}" title="Copy Code">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
        </button>
      </div>
      <pre class="code-minimal-pre"><code>${highlightedCode}</code></pre>
    </div>
  `;
};

renderer.table = function(token: any) {
  const headerHtml = token.header
    ? `<thead><tr>${token.header.map((cell: any) => `<th${cell.align ? ` style="text-align:${cell.align}"` : ''}>${this.parser.parseInline(cell.tokens)}</th>`).join('')}</tr></thead>`
    : '';
  const bodyHtml = token.rows && token.rows.length > 0
    ? `<tbody>${token.rows.map((row: any[]) => `<tr>${row.map((cell: any) => `<td${cell.align ? ` style="text-align:${cell.align}"` : ''}>${this.parser.parseInline(cell.tokens)}</td>`).join('')}</tr>`).join('')}</tbody>`
    : '';
  return `<div class="gh-table-wrap"><table>${headerHtml}${bodyHtml}</table></div>`;
};

renderer.heading = function({ text = '', depth }: { text?: string; depth: number }) {
  const safeText = text || 'heading';
  const cleanText = safeText
    .replace(/NOTESTACKMATHINLINE\d+END/g, '')
    .replace(/NOTESTACKMATHBLOCK\d+END/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[*_~`=]/g, '')
    .trim();
  const slug = cleanText.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '');
  const headingId = `heading-${slug}`;

  return `
    <div class="study-heading-section study-h${depth}-section" id="${headingId}">
      <h${depth} class="study-heading study-h${depth}" id="${slug}">${safeText}</h${depth}>
    </div>
  `;
};

// ─── Task Lists / Checkboxes ────────────────────────────────────────────────
renderer.checkbox = function({ checked }: { checked: boolean }) {
  const cls = checked ? 'study-checkbox checked' : 'study-checkbox';
  return `<input type="checkbox" class="${cls}" ${checked ? 'checked' : ''} disabled />`;
};

// ─── Horizontal Rule (Solid Separator Line) ──────────────────────────────────
renderer.hr = function() {
  return `<hr class="solid-separator" />`;
};

// ─── Callout & Blockquote Parser (Obsidian & GitHub Flavored Spec) ───────────
renderer.blockquote = function({ text }: { text: string }) {
  return parseCalloutOrBlockquote(text, false);
};

// Disable 4-space indented code blocks so indented lists and math never become false code blocks
marked.use({
  renderer,
  gfm: true,
  breaks: true,
  tokenizer: {
    code() {
      return undefined;
    }
  } as any
});

// ─── Bionic Reading Engine (DOM Text-Node Traversal) ────────────────────────
export function applyBionicReading(htmlText: string): string {
  if (!htmlText) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return htmlText;
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<body>${htmlText}</body>`, 'text/html');

    const bionifyWord = (word: string): string => {
      if (word.length <= 1 || /^[^a-zA-Z0-9]+$/.test(word)) {
        return word;
      }
      const match = word.match(/^([^a-zA-Z0-9]*)([a-zA-Z0-9]+)([^a-zA-Z0-9]*)$/);
      if (!match) return word;

      const [, prefix, coreWord, suffix] = match;
      const len = coreWord.length;
      if (len === 0) return word;

      const mid = len === 1 ? 1 : Math.ceil(len * 0.5);
      const lead = coreWord.slice(0, mid);
      const rest = coreWord.slice(mid);

      return `${prefix}<b class="bionic-lead">${lead}</b>${rest}${suffix}`;
    };

    const bionifyTextString = (text: string): string => {
      return text.split(/(\s+)/).map(token => {
        if (!token.trim()) return token;
        return bionifyWord(token);
      }).join('');
    };

    const shouldSkipElement = (element: Element): boolean => {
      const tagName = element.tagName.toLowerCase();
      if (['pre', 'code', 'script', 'style', 'svg', 'math', 'button', 'input', 'textarea'].includes(tagName)) {
        return true;
      }
      if (element.classList && (
        element.classList.contains('katex') ||
        element.classList.contains('eqn-card') ||
        element.classList.contains('eqn-inline') ||
        element.classList.contains('code-minimal-card') ||
        element.classList.contains('code-terminal') ||
        element.classList.contains('copy-code-btn')
      )) {
        return true;
      }
      return false;
    };

    const walkNodes = (node: Node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        if (shouldSkipElement(node as Element)) {
          return;
        }
        const children = Array.from(node.childNodes);
        for (const child of children) {
          walkNodes(child);
        }
      } else if (node.nodeType === Node.TEXT_NODE) {
        const text = node.nodeValue;
        if (text && text.trim().length > 0) {
          const bionifiedHtml = bionifyTextString(text);
          if (bionifiedHtml !== text) {
            const tempSpan = doc.createElement('span');
            tempSpan.innerHTML = bionifiedHtml;
            const parent = node.parentNode;
            if (parent) {
              while (tempSpan.firstChild) {
                parent.insertBefore(tempSpan.firstChild, node);
              }
              parent.removeChild(node);
            }
          }
        }
      }
    };

    walkNodes(doc.body);
    return doc.body.innerHTML;
  } catch (e) {
    console.error('Error applying bionic reading:', e);
    return htmlText;
  }
}

// ─── Pre-compiled Optimized Static Regex Patterns ───────────────────────────
const RE_FENCED_CODE = /(```[\s\S]*?```)/g;
const RE_INLINE_CODE = /(`[^`\n]+?`)/g;
const RE_DISPLAY_MATH = /\$\$([\s\S]+?)\$\$/g;
const RE_CURRENCY = /(^|[\s(])\$(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+)(?=$|[\s.,!?;:)]|\s)/g;
const RE_INLINE_MATH = /(^|[^\\\$])\$([^\s\$\n](?:[^\$\n]*?[^\s\$\n])?)\$/g;
const RE_FOOTNOTE_DEF = /^\[\^([^\]]+)\]:\s*(.+)$/gm;
const RE_FOOTNOTE_REF = /\[\^([^\]]+)\]/g;
const RE_SUPERSCRIPT = /\^([^\^\n]+?)\^/g;
const RE_SUBSCRIPT = /(^|[^~])~([^~\n]+?)~(?!~)/g;
const RE_HIGHLIGHT = /==([^=\n]+?)==/g;
const RE_CALLOUT_NORM = /^([ \t]*)\[!([A-Za-z]+)\](?:\s+([^\n]+))?/gm;
const RE_RESTORE_CODEBLOCK = /\u0000CODEBLOCK(\d+)\u0000/g;
const RE_RESTORE_CURRENCY = /\u0000CURRENCY(\d+)\u0000/g;
const RE_RESTORE_MATHBLOCK = /<p>\s*NOTESTACKMATHBLOCK(\d+)END\s*<\/p>|NOTESTACKMATHBLOCK(\d+)END/g;
const RE_RESTORE_MATHINLINE = /NOTESTACKMATHINLINE(\d+)END/g;

// Web Copy Sanitizer Regexes
const RE_ARROW_DUP_1 = /→\s*\r?\n?\s*→/g;
const RE_ARROW_DUP_2 = /(\w+)\s*\r?\n?\s*([→⇒=><+-])\s*\r?\n?\s*\1\2/g;
const RE_ARROW_BLOCK = /((?:^[ \t]*[\w<=>+\-*/()]+\r?\n)+)([ \t]*[\w<=>+\-*/()]{2,})/gm;
const RE_PAREN_MATH_1 = /\(\s*\r?\n\s*(\$?[^()\r\n]+\$?)\s*\r?\n\s*\)/g;
const RE_PAREN_MATH_2 = /\(\s*\r?\n\s*(\$?[^()\r\n]+\$?)\s*\r?\n\s*,/g;
const RE_OPERATOR_ISOLATED = /(\d+|\w+)\s*\r?\n+\s*([<=>])\s*\r?\n+\s*(\d+|\w+)/g;
const RE_TRAILING_ARROW = /(\d+|\w+)→/g;
const RE_MULTI_NEWLINE = /\n{3,}/g;

// ─── Web Copy-Paste Artifact Sanitizer ──────────────────────────────────────
// Cleans up broken multi-line DOM text nodes & duplicated KaTeX/MathJax copy-paste tokens
export function sanitizeWebCopyArtifacts(rawText: string): string {
  if (!rawText) return rawText;

  let text = rawText;

  // 1. Fix duplicated arrow artifacts
  text = text.replace(RE_ARROW_DUP_1, '→');

  // 2. Fix token + arrow duplicates
  text = text.replace(RE_ARROW_DUP_2, '$1 $2');

  // 3. Fix multi-line math token duplicates
  text = text.replace(RE_ARROW_BLOCK, (match, multiLines, condensed) => {
    const tokens = multiLines.split(/\r?\n/).map((s: string) => s.trim()).filter(Boolean);
    const joined = tokens.join('');
    const cleanCondensed = condensed.trim();

    if (joined === cleanCondensed || joined.replace(/\s+/g, '') === cleanCondensed.replace(/\s+/g, '')) {
      if (/[<=>]/.test(cleanCondensed)) {
        return `$${cleanCondensed}$`;
      }
      return cleanCondensed;
    }
    return match;
  });

  // 4. Clean up inline parentheses with line breaks around math expressions
  text = text.replace(RE_PAREN_MATH_1, '($1)');
  text = text.replace(RE_PAREN_MATH_2, '($1,');

  // 5. Fix isolated lines containing operators between numbers/variables
  text = text.replace(RE_OPERATOR_ISOLATED, (_match, p1, p2, p3) => '$' + p1 + ' ' + p2 + ' ' + p3 + '$');

  // 6. Clean up trailing attached arrows
  text = text.replace(RE_TRAILING_ARROW, '$1 →');

  // 7. Normalize excessive blank lines
  text = text.replace(RE_MULTI_NEWLINE, '\n\n');

  return text;
}

// ─── High-Performance In-Memory HTML & AST Render Cache ──────────────────────
const RENDER_CACHE_MAX_SIZE = 500;
const markdownRenderCache = new Map<string, string>();
const tocCache = new Map<string, TableOfContentsItem[]>();
const taskProgressCache = new Map<string, { total: number; completed: number; percent: number }>();
const readingTimeCache = new Map<string, number>();

/**
 * Clears all in-memory Markdown render caches.
 */
export function clearMarkdownRenderCache(): void {
  markdownRenderCache.clear();
  tocCache.clear();
  taskProgressCache.clear();
  readingTimeCache.clear();
}

// ─── Main Render Pipeline ────────────────────────────────────────────────────
export function renderMarkdownToHtml(markdownText: string, bionicMode: boolean = false): string {
  if (!markdownText) return '<p class="md-empty-note">Empty note. Type something or click Edit to start taking notes...</p>';

  // Check LRU render cache (0ms hit for unchanged markdown content)
  const cacheKey = `${markdownText.length}:${bionicMode ? 1 : 0}:${markdownText}`;
  if (markdownRenderCache.has(cacheKey)) {
    return markdownRenderCache.get(cacheKey)!;
  }

  // ⚡ Fast Path: Plain text markdown with no special math or syntax extensions
  const hasSpecialExtensions = /[$=^~]|```|\[\^|\[!/.test(markdownText);
  if (!hasSpecialExtensions && !bionicMode) {
    try {
      const plainHtml = marked.parse(markdownText) as string;
      if (markdownRenderCache.size >= RENDER_CACHE_MAX_SIZE) {
        const oldestKey = markdownRenderCache.keys().next().value;
        if (oldestKey) markdownRenderCache.delete(oldestKey);
      }
      markdownRenderCache.set(cacheKey, plainHtml);
      return plainHtml;
    } catch {
      // Fallback to full pipeline
    }
  }

  let processed = sanitizeWebCopyArtifacts(markdownText);

  // Clean isolated empty bullet lines like `\n  - \n` or `\n* \n`
  processed = processed.replace(/^[ \t]*[-*+][ \t]*$/gm, '');

  // 1. Protect Fenced Code Blocks (``` ... ```) and Inline Code (` ... `)
  const codePlaceholders: string[] = [];
  
  // Protect Fenced Code Blocks
  processed = processed.replace(RE_FENCED_CODE, (match) => {
    const idx = codePlaceholders.length;
    codePlaceholders.push(match);
    return `\u0000CODEBLOCK${idx}\u0000`;
  });

  // Protect Inline Code
  processed = processed.replace(RE_INLINE_CODE, (match) => {
    const idx = codePlaceholders.length;
    codePlaceholders.push(match);
    return `\u0000CODEBLOCK${idx}\u0000`;
  });

  const mathBlocks: string[] = [];
  const mathInlines: string[] = [];

  // 2. Extract Display Math $$ ... $$ → Placeholder Token (preserving list & paragraph indentation)
  processed = processed.replace(/^([ \t]*)\$\$([\s\S]+?)\$\$/gm, (_, indent, math) => {
    const index = mathBlocks.length;
    try {
      const mathHtml = katex.renderToString(math.trim(), { displayMode: true, throwOnError: false });
      const cardHtml = `
        <div class="eqn-card">
          <div class="eqn-card-render">${mathHtml}</div>
          <button class="copy-code-btn eqn-copy-btn" data-code="${encodeURIComponent(math.trim())}" title="Copy LaTeX">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 3px;"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            <span>Copy</span>
          </button>
        </div>
      `;
      mathBlocks.push(cardHtml);
    } catch (e) {
      mathBlocks.push(`<pre class="katex-error">${math}</pre>`);
    }
    return `${indent}NOTESTACKMATHBLOCK${index}END`;
  });

  processed = processed.replace(RE_DISPLAY_MATH, (_, math) => {
    const index = mathBlocks.length;
    try {
      const mathHtml = katex.renderToString(math.trim(), { displayMode: true, throwOnError: false });
      const cardHtml = `
        <div class="eqn-card">
          <div class="eqn-card-render">${mathHtml}</div>
          <button class="copy-code-btn eqn-copy-btn" data-code="${encodeURIComponent(math.trim())}" title="Copy LaTeX">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 3px;"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            <span>Copy</span>
          </button>
        </div>
      `;
      mathBlocks.push(cardHtml);
    } catch (e) {
      mathBlocks.push(`<pre class="katex-error">${math}</pre>`);
    }
    return `NOTESTACKMATHBLOCK${index}END`;
  });

  // 3. Protect standalone currency values
  const currencyPlaceholders: string[] = [];
  processed = processed.replace(RE_CURRENCY, (_match, prefix, amount) => {
    const idx = currencyPlaceholders.length;
    currencyPlaceholders.push(`$${amount}`);
    return `${prefix}\u0000CURRENCY${idx}\u0000`;
  });

  // 4. Extract Inline Math $ ... $
  processed = processed.replace(RE_INLINE_MATH, (_match, prefix, math) => {
    const index = mathInlines.length;
    try {
      const rendered = katex.renderToString(math.trim(), { displayMode: false, throwOnError: false });
      mathInlines.push(`<span class="eqn-inline">${rendered}</span>`);
    } catch (e) {
      mathInlines.push(`<code>${math}</code>`);
    }
    return `${prefix}NOTESTACKMATHINLINE${index}END`;
  });

  // Restore Currency Placeholders
  processed = processed.replace(RE_RESTORE_CURRENCY, (_, id) => {
    return currencyPlaceholders[parseInt(id, 10)] || '';
  });

  // 5. Process Footnote Definitions [^1]: Explanation Text
  const footnotes: { id: string; content: string }[] = [];
  processed = processed.replace(RE_FOOTNOTE_DEF, (_, id, content) => {
    footnotes.push({ id, content: content.trim() });
    return '';
  });

  // 6. Process Inline Footnote References [^1]
  processed = processed.replace(RE_FOOTNOTE_REF, (_, id) => {
    return `<sup class="footnote-ref-wrap"><a href="#fn-${id}" id="fnref-${id}" class="footnote-ref">[${id}]</a></sup>`;
  });

  // Process Superscript ^text^ & Subscript ~text~ & Highlight ==text==
  processed = processed.replace(RE_SUPERSCRIPT, '<sup>$1</sup>');
  processed = processed.replace(RE_SUBSCRIPT, '$1<sub>$2</sub>');
  processed = processed.replace(RE_HIGHLIGHT, '<mark class="study-highlight">$1</mark>');

  // Normalize standalone callout lines `[!TYPE] text` into blockquotes `> [!TYPE] text`
  processed = processed.replace(RE_CALLOUT_NORM, (_m, indent, type, text) => {
    return `${indent}> [!${type}]${text ? ' ' + text : ''}`;
  });

  // Restore Protected Code Blocks before Marked parses Markdown
  processed = processed.replace(RE_RESTORE_CODEBLOCK, (_, id) => {
    return codePlaceholders[parseInt(id, 10)] || '';
  });

  let rawHtml = '';
  try {
    rawHtml = marked.parse(processed) as string;
  } catch (err) {
    console.error("Marked parsing error:", err);
    rawHtml = `<pre>${processed}</pre>`;
  }

  // Restore Display Math Blocks
  rawHtml = rawHtml.replace(RE_RESTORE_MATHBLOCK, (_, id1, id2) => {
    const idx = parseInt(id1 !== undefined ? id1 : id2, 10);
    return mathBlocks[idx] || '';
  });

  // Restore Inline Math
  rawHtml = rawHtml.replace(RE_RESTORE_MATHINLINE, (_, id) => {
    const idx = parseInt(id, 10);
    return mathInlines[idx] || '';
  });

  // Append Footnotes section if footnotes exist
  if (footnotes.length > 0) {
    const fnItems = footnotes.map(fn => `
      <li id="fn-${fn.id}" class="footnote-item">
        <span class="footnote-text">${fn.content}</span>
        <a href="#fnref-${fn.id}" class="footnote-backref" title="Back to content">↩</a>
      </li>
    `).join('');
    rawHtml += `
      <hr class="solid-separator" />
      <section class="footnotes-section">
        <h4 class="footnotes-title">Footnotes</h4>
        <ol class="footnotes-list">
          ${fnItems}
        </ol>
      </section>
    `;
  }

  if (bionicMode) {
    rawHtml = applyBionicReading(rawHtml);
  }

  // Store in LRU cache to avoid re-rendering unchanged markdown
  if (markdownRenderCache.size >= RENDER_CACHE_MAX_SIZE) {
    const oldestKey = markdownRenderCache.keys().next().value;
    if (oldestKey) markdownRenderCache.delete(oldestKey);
  }
  markdownRenderCache.set(cacheKey, rawHtml);

  return rawHtml;
}



export function getTaskProgress(markdownText: string): { total: number; completed: number; percent: number } {
  if (!markdownText) return { total: 0, completed: 0, percent: 0 };
  if (taskProgressCache.has(markdownText)) {
    return taskProgressCache.get(markdownText)!;
  }

  const matches = markdownText.match(/- \[(x| )\]/gi) || [];
  const total = matches.length;
  let result = { total: 0, completed: 0, percent: 0 };

  if (total > 0) {
    const completed = (markdownText.match(/- \[x\]/gi) || []).length;
    const percent = Math.round((completed / total) * 100);
    result = { total, completed, percent };
  }

  if (taskProgressCache.size >= RENDER_CACHE_MAX_SIZE) {
    const oldestKey = taskProgressCache.keys().next().value;
    if (oldestKey) taskProgressCache.delete(oldestKey);
  }
  taskProgressCache.set(markdownText, result);

  return result;
}

export function extractTableOfContents(markdownText: string): TableOfContentsItem[] {
  if (!markdownText) return [];
  if (tocCache.has(markdownText)) {
    return tocCache.get(markdownText)!;
  }

  const lines = markdownText.split('\n');
  const toc: TableOfContentsItem[] = [];
  let inFence = false;
  let fenceChar = '';

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      const ch = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = ch;
      } else if (ch === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      return;
    }
    if (inFence) return;

    const match = rawLine.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (match) {
      const level = match[1].length;
      const rawTitle = match[2].trim();
      const cleanLineText = rawTitle
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/<[^>]+>/g, '')
        .replace(/\$\$[\s\S]*?\$\$/g, '')
        .replace(/\$([^\$\n]+)\$/g, '')
        .replace(/[*_~`=]/g, '')
        .trim();

      if (!cleanLineText) return;
      const slug = cleanLineText.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '');
      const id = `heading-${slug}`;
      toc.push({ id, text: cleanLineText, level, line: idx + 1 });
    }
  });

  if (tocCache.size >= RENDER_CACHE_MAX_SIZE) {
    const oldestKey = tocCache.keys().next().value;
    if (oldestKey) tocCache.delete(oldestKey);
  }
  tocCache.set(markdownText, toc);

  return toc;
}

export function generateFlashcardsFromNote(noteTitle: string, markdownText: string): Flashcard[] {
  if (!markdownText) return [];
  const cards: Flashcard[] = [];
  const lines = markdownText.split('\n');

  let currentHeading = noteTitle;
  let currentContent: string[] = [];

  lines.forEach((line) => {
    if (line.startsWith('#')) {
      if (currentContent.length > 0 && currentHeading) {
        const text = currentContent.join(' ').trim();
        if (text.length > 20) {
          cards.push({
            id: `card-${cards.length + 1}`,
            question: `What are the key concepts of "${currentHeading}"?`,
            answer: text.substring(0, 300) + (text.length > 300 ? '...' : ''),
            sourceNote: noteTitle
          });
        }
      }
      currentHeading = line.replace(/^#+\s*/, '').trim();
      currentContent = [];
    } else if (line.trim() && !line.startsWith('![')) {
      const qaMatch = line.match(/^(Q|Question|Term):\s*(.+?)\s*[-–—:]\s*(A|Answer|Def|Definition):\s*(.+)$/i);
      if (qaMatch) {
        cards.push({
          id: `card-qa-${cards.length + 1}`,
          question: qaMatch[2].trim(),
          answer: qaMatch[4].trim(),
          sourceNote: noteTitle
        });
      } else {
        currentContent.push(line.trim());
      }
    }
  });

  if (currentContent.length > 0 && currentHeading && cards.length < 5) {
    const text = currentContent.join(' ').trim();
    if (text.length > 20) {
      cards.push({
        id: `card-${cards.length + 1}`,
        question: `Explain: ${currentHeading}`,
        answer: text.substring(0, 300) + (text.length > 300 ? '...' : ''),
        sourceNote: noteTitle
      });
    }
  }

  return cards;
}

export function calculateReadingTime(text: string): number {
  if (!text) return 0;
  if (readingTimeCache.has(text)) {
    return readingTimeCache.get(text)!;
  }

  const words = text.trim().split(/\s+/).length;
  const minutes = Math.ceil(words / 200);

  if (readingTimeCache.size >= RENDER_CACHE_MAX_SIZE) {
    const oldestKey = readingTimeCache.keys().next().value;
    if (oldestKey) readingTimeCache.delete(oldestKey);
  }
  readingTimeCache.set(text, minutes);

  return minutes;
}

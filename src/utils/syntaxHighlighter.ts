// High-Performance Multilingual Syntax Tokenizer & Colorizer for NoteStack
// Optimized with Raw-Text Tokenization, Safe Entity Escaping & LRU Cache

const MAX_CACHE_SIZE = 80;
const highlightCache = new Map<string, string>();

function escapeHtml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Pre-compiled Language Keywords Map
const keywordsMap: Record<string, string[]> = {
  js: ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'import', 'from', 'export', 'class', 'extends', 'super', 'this', 'new', 'typeof', 'instanceof', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'yield', 'delete', 'void', 'in', 'of'],
  ts: ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'import', 'from', 'export', 'class', 'extends', 'super', 'this', 'new', 'typeof', 'instanceof', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'yield', 'delete', 'void', 'in', 'of', 'type', 'interface', 'implements', 'namespace', 'declare', 'abstract', 'readonly', 'enum', 'public', 'private', 'protected', 'as', 'keyof', 'is'],
  jsx: ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'import', 'from', 'export', 'class', 'async', 'await'],
  tsx: ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'import', 'from', 'export', 'class', 'interface', 'type', 'async', 'await'],
  py: ['def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'try', 'except', 'finally', 'raise', 'import', 'from', 'as', 'with', 'pass', 'lambda', 'async', 'await', 'yield', 'global', 'nonlocal', 'assert', 'del', 'in', 'is', 'and', 'or', 'not'],
  python: ['def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'try', 'except', 'finally', 'raise', 'import', 'from', 'as', 'with', 'pass', 'lambda', 'async', 'await', 'yield', 'global', 'nonlocal', 'assert', 'del', 'in', 'is', 'and', 'or', 'not'],
  java: ['public', 'private', 'protected', 'class', 'interface', 'extends', 'implements', 'void', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'try', 'catch', 'finally', 'throw', 'throws', 'new', 'this', 'super', 'final', 'static', 'abstract', 'synchronized', 'package', 'import'],
  cpp: ['#include', '#define', '#ifdef', '#ifndef', '#endif', 'using', 'namespace', 'template', 'typename', 'class', 'struct', 'public', 'private', 'protected', 'virtual', 'override', 'const', 'constexpr', 'auto', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'try', 'catch', 'throw', 'new', 'delete'],
  c: ['#include', '#define', '#ifdef', '#ifndef', '#endif', 'struct', 'typedef', 'const', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'static', 'extern', 'sizeof'],
  rs: ['fn', 'let', 'mut', 'const', 'pub', 'struct', 'enum', 'impl', 'trait', 'use', 'mod', 'match', 'if', 'else', 'for', 'while', 'loop', 'return', 'async', 'await', 'where', 'type', 'ref', 'move', 'unsafe', 'crate', 'self', 'Super'],
  rust: ['fn', 'let', 'mut', 'const', 'pub', 'struct', 'enum', 'impl', 'trait', 'use', 'mod', 'match', 'if', 'else', 'for', 'while', 'loop', 'return', 'async', 'await', 'where', 'type', 'ref', 'move', 'unsafe', 'crate', 'self', 'Super'],
  go: ['package', 'import', 'func', 'type', 'struct', 'interface', 'return', 'if', 'else', 'for', 'range', 'switch', 'case', 'default', 'select', 'go', 'chan', 'defer', 'map', 'var', 'const'],
  html: ['DOCTYPE', 'html', 'head', 'body', 'div', 'span', 'script', 'style', 'link', 'meta', 'header', 'main', 'footer', 'section', 'nav', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'a', 'img', 'table', 'tr', 'td', 'th', 'ul', 'ol', 'li', 'button', 'input', 'textarea', 'form', 'label', 'iframe', 'canvas', 'svg'],
  css: ['margin', 'padding', 'background', 'color', 'border', 'width', 'height', 'display', 'position', 'flex', 'grid', 'font-family', 'font-size', 'font-weight', 'line-height', 'overflow', 'opacity', 'border-radius', 'box-shadow', 'transition', 'transform', 'align-items', 'justify-content', 'z-index', 'top', 'bottom', 'left', 'right'],
  sql: ['SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'UPDATE', 'DELETE', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'GROUP', 'BY', 'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'CREATE', 'TABLE', 'ALTER', 'DROP', 'INDEX', 'VIEW', 'AND', 'OR', 'NOT', 'NULL', 'IS', 'IN', 'BETWEEN', 'LIKE', 'AS', 'UNION', 'ALL', 'DISTINCT', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX'],
  sh: ['if', 'then', 'else', 'elif', 'fi', 'for', 'while', 'do', 'done', 'case', 'esac', 'function', 'return', 'exit', 'export', 'set', 'unset', 'local', 'source', 'alias'],
  bash: ['if', 'then', 'else', 'elif', 'fi', 'for', 'while', 'do', 'done', 'case', 'esac', 'function', 'return', 'exit', 'export', 'set', 'unset', 'local', 'source', 'alias']
};

const defaultKeywords = ['const', 'let', 'var', 'function', 'def', 'class', 'return', 'if', 'else', 'for', 'while', 'try', 'catch', 'import', 'from', 'export', 'public', 'private', 'protected', 'async', 'await', 'struct', 'enum', 'fn', 'use', 'mod', 'package'];

// Statically compiled regex map per language
const compiledKeywordRegexMap: Record<string, RegExp> = {};
for (const [langKey, kList] of Object.entries(keywordsMap)) {
  const flags = langKey === 'sql' ? 'gi' : 'g';
  compiledKeywordRegexMap[langKey] = new RegExp(`\\b(${kList.join('|')})\\b`, flags);
}
const defaultKeywordRegex = new RegExp(`\\b(${defaultKeywords.join('|')})\\b`, 'g');

// Pre-compiled Types & Built-ins Regexes
const types = [
  'string', 'number', 'boolean', 'any', 'void', 'int', 'float', 'double', 'char', 'bool',
  'list', 'dict', 'set', 'tuple', 'map', 'Array', 'Object', 'Promise', 'String', 'Integer',
  'Boolean', 'Float', 'Double', 'usize', 'u8', 'u16', 'u32', 'u64', 'i8', 'i16', 'i32', 'i64',
  'f32', 'f64', 'Vec', 'Option', 'Result', 'File', 'Element', 'HTMLElement', 'Node', 'Vector'
];
const staticTypeRegex = new RegExp(`\\b(${types.join('|')})\\b`, 'g');

const builtins = [
  'console', 'Math', 'JSON', 'Promise', 'React', 'useState', 'useEffect', 'useRef',
  'useMemo', 'useCallback', 'useContext', 'fs', 'path', 'os', 'sys', 'std', 'fmt',
  'io', 'np', 'pd', 'plt', 'torch', 'express', 'document', 'window', 'process', 'System',
  'out', 'println', 'printf', 'len', 'range', 'print', 'type', 'isinstance'
];
const staticBuiltinRegex = new RegExp(`\\b(${builtins.join('|')})\\b`, 'g');

// Accurate RAW-string matching regexes (never match broken HTML entities!)
const staticCommentRegex = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*|<!--[\s\S]*?-->)/g;
// Match double quotes, single quotes (with escape character support), and backticks
const staticStringRegex = /("(\\.|[^"\\])*"|'(\\.|[^'\\])*'|`(\\.|[^`\\])*`)/g;
const staticFunctionRegex = /\b([a-zA-Z_$][a-zA-Z0-9_$]*)(?=\s*\()/g;
const staticNumberRegex = /\b(true|false|null|undefined|None|True|False|self|this|\d+\.?\d*|0x[0-9a-fA-F]+)\b/g;
const staticTokenPlaceholderRegex = /\u0000TK(\d+)\u0000/g;

export function highlightCodeSyntax(code: string, lang: string = 'code'): string {
  if (!code) return '';

  const cleanLang = (lang || '').toLowerCase().trim();
  const cacheKey = `${cleanLang}:${code}`;

  // Quick Cache Check
  if (highlightCache.has(cacheKey)) {
    return highlightCache.get(cacheKey)!;
  }

  // Token store array (indexed by number)
  const tokenHtmlMap: string[] = [];

  const storeToken = (cls: string, rawVal: string): string => {
    const idx = tokenHtmlMap.length;
    tokenHtmlMap.push(`<span class="${cls}">${escapeHtml(rawVal)}</span>`);
    return `\u0000TK${idx}\u0000`;
  };

  // Perform tokenization on RAW UNESCAPED code to prevent entity collisions
  let working = code;

  // 1. Comments: //, /* */, #, <!-- -->
  working = working.replace(staticCommentRegex, (match) => storeToken('hl-comment', match));

  // 2. Strings: "...", '...', `...` (with escape character support)
  working = working.replace(staticStringRegex, (match) => storeToken('hl-string', match));

  // 3. Keywords
  const keywordRegex = compiledKeywordRegexMap[cleanLang] || defaultKeywordRegex;
  working = working.replace(keywordRegex, (match) => storeToken('hl-keyword', match));

  // 4. Built-in Types
  working = working.replace(staticTypeRegex, (match) => storeToken('hl-type', match));

  // 5. Built-in Modules & Libraries
  working = working.replace(staticBuiltinRegex, (match) => storeToken('hl-builtin', match));

  // 6. Function Declarations & Calls
  working = working.replace(staticFunctionRegex, (match) => storeToken('hl-function', match));

  // 7. Numbers, Booleans, Literals
  working = working.replace(staticNumberRegex, (match) => storeToken('hl-number', match));

  // 8. Safely Escape Remaining Un-tokenized Characters (&, <, >)
  const escapedWorking = escapeHtml(working);

  // 9. Lightning-Fast Single-Pass Token Restoration: O(N)
  const result = escapedWorking.replace(staticTokenPlaceholderRegex, (_, idxStr) => {
    const idx = parseInt(idxStr, 10);
    return tokenHtmlMap[idx] || '';
  });

  // Store in LRU cache
  if (highlightCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = highlightCache.keys().next().value;
    if (oldestKey) highlightCache.delete(oldestKey);
  }
  highlightCache.set(cacheKey, result);

  return result;
}

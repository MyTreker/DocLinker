export interface CodeFileBadgeInfo {
  label: string;
  color: string;
  bg: string;
  title: string;
}

export const CODE_EXTENSIONS = new Set<string>([
  'js', 'mjs', 'cjs', 'jsx',
  'ts', 'mts', 'cts', 'tsx',
  'py', 'pyw', 'pyi',
  'c', 'h', 'cpp', 'cc', 'cxx', 'hpp', 'hh', 'hxx',
  'rs', 'go', 'java', 'kt', 'kts', 'cs', 'swift', 'dart', 'zig',
  'rb', 'php', 'lua', 'r', 'scala', 'pl',
  'html', 'htm', 'css', 'scss', 'sass', 'less', 'vue', 'svelte', 'astro',
  'json', 'jsonc', 'json5', 'yaml', 'yml', 'toml', 'xml', 'ini', 'cfg', 'conf', 'env', 'properties', 'lock',
  'sql', 'graphql', 'gql', 'prisma', 'proto',
  'sh', 'bash', 'zsh', 'ps1', 'bat', 'cmd',
  'txt', 'log', 'tex', 'bib',
  'gitignore', 'gitattributes', 'gitmodules', 'gitkeep', 'gitconfig',
  'dockerignore', 'editorconfig', 'npmrc', 'nvmrc', 'eslintrc', 'prettierrc', 'browserslistrc',
]);

export const SPECIAL_CODE_FILENAMES = new Set<string>([
  'dockerfile',
  'makefile',
  'cmakelists.txt',
  'rakefile',
  'gemfile',
  'procfile',
  'license',
  'codeowners',
  '.gitignore',
  '.gitattributes',
  '.gitmodules',
  '.gitkeep',
  '.gitconfig',
  '.dockerignore',
  '.editorconfig',
  '.npmrc',
  '.nvmrc',
  '.eslintrc',
  '.prettierrc',
  '.browserslistrc',
  '.env',
]);

export function isSpecialCodeFileName(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  if (SPECIAL_CODE_FILENAMES.has(lower)) return true;
  if (lower.startsWith('.env.')) return true;
  if (lower.startsWith('.eslintrc.') || lower.startsWith('.prettierrc.')) return true;
  if (lower.startsWith('dockerfile.')) return true;
  return false;
}

export function getCodeFileBadge(fileName: string, extension?: string): CodeFileBadgeInfo {
  const lowerName = fileName.toLowerCase();
  const ext = (extension || (lowerName.includes('.') ? lowerName.split('.').pop()! : '')).toLowerCase();

  // Git files
  if (
    lowerName === '.gitignore' ||
    lowerName === '.gitattributes' ||
    lowerName === '.gitmodules' ||
    lowerName === '.gitkeep' ||
    lowerName === '.gitconfig' ||
    ext.startsWith('git')
  ) {
    return { label: 'GIT', color: '#f97316', bg: 'rgba(249, 115, 22, 0.16)', title: 'Git Config' };
  }

  // Env & Docker & Make
  if (lowerName === '.env' || lowerName.startsWith('.env.') || ext === 'env') {
    return { label: 'ENV', color: '#eab308', bg: 'rgba(234, 179, 8, 0.16)', title: 'Environment File' };
  }
  if (lowerName === 'dockerfile' || lowerName.startsWith('dockerfile.') || lowerName === '.dockerignore') {
    return { label: 'DKR', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)', title: 'Docker' };
  }
  if (lowerName === 'makefile' || lowerName === 'cmakelists.txt' || lowerName === 'rakefile') {
    return { label: 'MK', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.16)', title: 'Build Script' };
  }

  switch (ext) {
    case 'tsx':
      return { label: 'TSX', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)', title: 'React TypeScript' };
    case 'jsx':
      return { label: 'JSX', color: '#61dafb', bg: 'rgba(97, 218, 251, 0.16)', title: 'React JavaScript' };
    case 'ts':
    case 'mts':
    case 'cts':
      return { label: 'TS', color: '#60a5fa', bg: 'rgba(59, 130, 246, 0.16)', title: 'TypeScript' };
    case 'js':
    case 'mjs':
    case 'cjs':
      return { label: 'JS', color: '#facc15', bg: 'rgba(250, 204, 21, 0.15)', title: 'JavaScript' };
    case 'json':
    case 'jsonc':
    case 'json5':
      return { label: '{}', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.16)', title: 'JSON' };
    case 'c':
      return { label: 'C', color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.16)', title: 'C Source' };
    case 'h':
    case 'hh':
      return { label: 'H', color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.16)', title: 'C/C++ Header' };
    case 'cpp':
    case 'cc':
    case 'cxx':
    case 'hpp':
    case 'hxx':
      return { label: 'C++', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.18)', title: 'C++ Source' };
    case 'py':
    case 'pyw':
    case 'pyi':
      return { label: 'PY', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)', title: 'Python' };
    case 'rs':
      return { label: 'RS', color: '#fb923c', bg: 'rgba(251, 146, 60, 0.16)', title: 'Rust' };
    case 'go':
      return { label: 'GO', color: '#22d3ee', bg: 'rgba(34, 211, 238, 0.16)', title: 'Go' };
    case 'java':
      return { label: 'JV', color: '#f87171', bg: 'rgba(248, 113, 113, 0.16)', title: 'Java' };
    case 'kt':
    case 'kts':
      return { label: 'KT', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.16)', title: 'Kotlin' };
    case 'cs':
      return { label: 'C#', color: '#4ade80', bg: 'rgba(74, 222, 128, 0.16)', title: 'C#' };
    case 'lua':
      return { label: 'LUA', color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.16)', title: 'Lua' };
    case 'swift':
      return { label: 'SW', color: '#fb7185', bg: 'rgba(251, 113, 133, 0.16)', title: 'Swift' };
    case 'dart':
      return { label: 'DT', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)', title: 'Dart' };
    case 'rb':
      return { label: 'RB', color: '#f43f5e', bg: 'rgba(244, 63, 94, 0.16)', title: 'Ruby' };
    case 'php':
      return { label: 'PHP', color: '#818cf8', bg: 'rgba(129, 140, 248, 0.16)', title: 'PHP' };
    case 'lua':
      return { label: 'LUA', color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.16)', title: 'Lua' };
    case 'html':
    case 'htm':
      return { label: '<>', color: '#f97316', bg: 'rgba(249, 115, 22, 0.16)', title: 'HTML' };
    case 'css':
    case 'scss':
    case 'sass':
    case 'less':
      return { label: '#', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)', title: 'Stylesheet' };
    case 'vue':
      return { label: 'VUE', color: '#4ade80', bg: 'rgba(74, 222, 128, 0.16)', title: 'Vue' };
    case 'svelte':
      return { label: 'SV', color: '#fb7185', bg: 'rgba(251, 113, 133, 0.16)', title: 'Svelte' };
    case 'astro':
      return { label: 'AST', color: '#f97316', bg: 'rgba(249, 115, 22, 0.16)', title: 'Astro' };
    case 'sql':
      return { label: 'SQL', color: '#34d399', bg: 'rgba(52, 211, 153, 0.16)', title: 'SQL' };
    case 'sh':
    case 'bash':
    case 'zsh':
    case 'ps1':
    case 'bat':
    case 'cmd':
      return { label: '>_', color: '#4ade80', bg: 'rgba(74, 222, 128, 0.16)', title: 'Shell Script' };
    case 'yaml':
    case 'yml':
      return { label: 'YML', color: '#f472b6', bg: 'rgba(244, 114, 182, 0.16)', title: 'YAML' };
    case 'toml':
      return { label: 'TML', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.16)', title: 'TOML' };
    case 'xml':
      return { label: 'XML', color: '#fb923c', bg: 'rgba(251, 146, 60, 0.16)', title: 'XML' };
    case 'graphql':
    case 'gql':
      return { label: 'GQL', color: '#e879f9', bg: 'rgba(232, 121, 249, 0.16)', title: 'GraphQL' };
    case 'prisma':
      return { label: 'PRM', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)', title: 'Prisma' };
    case 'proto':
      return { label: 'PB', color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.16)', title: 'Protobuf' };
    case 'lock':
      return { label: 'LCK', color: '#64748b', bg: 'rgba(100, 116, 139, 0.16)', title: 'Lockfile' };
    case 'ini':
    case 'cfg':
    case 'conf':
    case 'properties':
    case 'editorconfig':
    case 'npmrc':
    case 'nvmrc':
    case 'eslintrc':
    case 'prettierrc':
    case 'browserslistrc':
      return { label: 'CFG', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.16)', title: 'Config' };
    case 'txt':
    case 'log':
      return { label: 'TXT', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.15)', title: 'Text' };
    default:
      return { label: '</>', color: '#4ade80', bg: 'rgba(74, 222, 128, 0.15)', title: 'Code' };
  }
}

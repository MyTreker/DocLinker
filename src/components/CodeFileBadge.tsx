import React from 'react';
import { getCodeFileBadge } from '../utils/codeFileMeta';

interface CodeFileBadgeProps {
  fileName: string;
  extension?: string;
  size?: number;
}

export const CodeFileBadge: React.FC<CodeFileBadgeProps> = ({ fileName, extension, size = 15 }) => {
  const lowerName = fileName.toLowerCase();
  const ext = (extension || (lowerName.includes('.') ? lowerName.split('.').pop()! : '')).toLowerCase();
  const badge = getCodeFileBadge(fileName, extension);

  // React JSX / TSX: crisp 3-orbit atom SVG
  if (ext === 'tsx' || ext === 'jsx') {
    const color = ext === 'tsx' ? '#38bdf8' : '#61dafb';
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }} aria-label={badge.title}>
        <title>{badge.title}</title>
        <circle cx="12" cy="12" r="2.1" fill={color} />
        <ellipse cx="12" cy="12" rx="10" ry="4.1" stroke={color} strokeWidth="1.6" />
        <ellipse cx="12" cy="12" rx="10" ry="4.1" stroke={color} strokeWidth="1.6" transform="rotate(60 12 12)" />
        <ellipse cx="12" cy="12" rx="10" ry="4.1" stroke={color} strokeWidth="1.6" transform="rotate(120 12 12)" />
      </svg>
    );
  }

  // Git files: Git branch SVG
  if (
    lowerName.startsWith('.git') ||
    ext.startsWith('git')
  ) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#f05032" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-label={badge.title}>
        <title>{badge.title}</title>
        <line x1="6" y1="3" x2="6" y2="15" />
        <circle cx="18" cy="6" r="3" />
        <circle cx="6" cy="18" r="3" />
        <path d="M18 9a9 9 0 0 1-9 9" />
      </svg>
    );
  }

  // JSON: crisp curly braces { }
  if (ext === 'json' || ext === 'jsonc' || ext === 'json5') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-label={badge.title}>
        <title>{badge.title}</title>
        <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1" />
        <path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
      </svg>
    );
  }

  // HTML / XML: crisp < / > angle brackets
  if (ext === 'html' || ext === 'htm' || ext === 'xml' || ext === 'plist' || ext === 'csproj') {
    const color = ext === 'xml' ? '#fb923c' : '#e34f26';
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-label={badge.title}>
        <title>{badge.title}</title>
        <polyline points="8 7 3 12 8 17" />
        <polyline points="16 7 21 12 16 17" />
        <line x1="13.5" y1="5" x2="10.5" y2="19" />
      </svg>
    );
  }

  // CSS / SCSS / Sass / Less: crisp # hash
  if (ext === 'css' || ext === 'scss' || ext === 'sass' || ext === 'less') {
    const color = ext === 'scss' || ext === 'sass' ? '#ec4899' : '#38bdf8';
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-label={badge.title}>
        <title>{badge.title}</title>
        <line x1="4" y1="9" x2="20" y2="9" />
        <line x1="4" y1="15" x2="20" y2="15" />
        <line x1="10" y1="3" x2="8" y2="21" />
        <line x1="16" y1="3" x2="14" y2="21" />
      </svg>
    );
  }

  // Shell / Terminal scripts
  if (['sh', 'bash', 'zsh', 'ps1', 'bat', 'cmd'].includes(ext)) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-label={badge.title}>
        <title>{badge.title}</title>
        <rect x="2" y="4" width="20" height="16" rx="3" strokeOpacity="0.45" />
        <polyline points="6 9 10 12 6 15" />
        <line x1="12" y1="15" x2="17" y2="15" />
      </svg>
    );
  }

  // SQL: database cylinder
  if (ext === 'sql' || ext === 'prisma') {
    const color = ext === 'prisma' ? '#38bdf8' : '#34d399';
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-label={badge.title}>
        <title>{badge.title}</title>
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
        <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
      </svg>
    );
  }

  // Env files: key icon
  if (lowerName === '.env' || lowerName.startsWith('.env.') || ext === 'env') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#eab308" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-label={badge.title}>
        <title>{badge.title}</title>
        <circle cx="7.5" cy="15.5" r="4.5" />
        <path d="m21 2-9.6 9.6" />
        <path d="m15.5 7.5 3 3L22 7l-3-3" />
      </svg>
    );
  }

  // Lockfiles: padlock
  if (ext === 'lock') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-label={badge.title}>
        <title>{badge.title}</title>
        <rect x="4" y="11" width="16" height="10" rx="2.5" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
    );
  }

  // Rust: cog/gear SVG
  if (ext === 'rs') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fb923c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-label={badge.title}>
        <title>{badge.title}</title>
        <circle cx="12" cy="12" r="3.2" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09c-.658.003-1.25.396-1.51 1Z" />
      </svg>
    );
  }

  // Config / YAML / TOML: sliders SVG
  if (['yaml', 'yml', 'toml', 'ini', 'cfg', 'conf', 'properties', 'editorconfig', 'npmrc', 'nvmrc', 'eslintrc', 'prettierrc', 'browserslistrc'].includes(ext)) {
    const color = ext === 'yaml' || ext === 'yml' ? '#f472b6' : '#94a3b8';
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-label={badge.title}>
        <title>{badge.title}</title>
        <line x1="4" y1="7" x2="20" y2="7" />
        <line x1="4" y1="17" x2="20" y2="17" />
        <circle cx="9" cy="7" r="2.2" fill="var(--bg-main)" />
        <circle cx="15" cy="17" r="2.2" fill="var(--bg-main)" />
      </svg>
    );
  }

  // Sharp SVG monogram tile for TS, JS, C, H, C++, PY, GO, JV, KT, C#, etc.
  const isLightTile = ext === 'js' || ext === 'mjs' || ext === 'cjs';
  const tileFill = isLightTile ? '#f7df1e' : badge.bg;
  const tileStroke = isLightTile ? '#f7df1e' : badge.color;
  const textColor = isLightTile ? '#111827' : badge.color;
  const fontSize = badge.label.length >= 3 ? 7.8 : badge.label.length === 2 ? 9.4 : 11.2;

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }} aria-label={badge.title}>
      <title>{badge.title}</title>
      <rect
        x="1.5"
        y="1.5"
        width="21"
        height="21"
        rx="5"
        fill={tileFill}
        stroke={tileStroke}
        strokeOpacity="0.48"
        strokeWidth="1.4"
      />
      <text
        x="12"
        y="12.6"
        textAnchor="middle"
        dominantBaseline="central"
        fill={textColor}
        fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
        fontWeight="800"
        fontSize={fontSize}
        letterSpacing="-0.5"
      >
        {badge.label}
      </text>
    </svg>
  );
};

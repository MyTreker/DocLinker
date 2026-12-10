// ─── Unified Obsidian & GitHub Flavored Callout Engine ─────────────────────────
// Provides rich icon badges, semantic color palettes, and editorial blockquotes for NoteStack

export interface CalloutConfig {
  typeKey: string;
  icon: string;
  title: string;
  borderColor: string;
  titleColor: string;
  bgColor: string;
  cardBorder: string;
  iconBg: string;
}

/**
 * Returns configuration, semantic colors, and SVG icon for a given callout type.
 */
export function getCalloutConfig(type: string): CalloutConfig {
  const t = (type || '').toLowerCase().trim();

  // 1. Caution / Danger / Error / Failure / Bug
  if (['caution', 'danger', 'error', 'failure', 'bug', 'critical'].includes(t)) {
    return {
      typeKey: 'caution',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`,
      title: t === 'bug' ? 'BUG DETECTED' : t === 'danger' ? 'DANGER' : 'CRITICAL CAUTION',
      borderColor: 'var(--accent-rose, #f43f5e)',
      titleColor: 'var(--accent-rose, #f43f5e)',
      bgColor: 'rgba(244, 63, 94, 0.08)',
      cardBorder: 'rgba(244, 63, 94, 0.22)',
      iconBg: 'rgba(244, 63, 94, 0.14)'
    };
  }

  // 2. Warning / Attention / Warn
  if (['warning', 'warn', 'attention'].includes(t)) {
    return {
      typeKey: 'warning',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
      title: 'WARNING',
      borderColor: 'var(--accent-amber, #f59e0b)',
      titleColor: 'var(--accent-amber, #f59e0b)',
      bgColor: 'rgba(245, 158, 11, 0.08)',
      cardBorder: 'rgba(245, 158, 11, 0.22)',
      iconBg: 'rgba(245, 158, 11, 0.14)'
    };
  }

  // 3. Success / Done / Check / Complete
  if (['success', 'done', 'check', 'complete', 'solved'].includes(t)) {
    return {
      typeKey: 'success',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
      title: 'SUCCESS',
      borderColor: 'var(--accent-emerald, #10b981)',
      titleColor: 'var(--accent-emerald, #10b981)',
      bgColor: 'rgba(16, 185, 129, 0.08)',
      cardBorder: 'rgba(16, 185, 129, 0.22)',
      iconBg: 'rgba(16, 185, 129, 0.14)'
    };
  }

  // 4. Tip / Hint / Insight / Best Practice
  if (['tip', 'hint', 'insight', 'bestpractice'].includes(t)) {
    return {
      typeKey: 'tip',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"></path><path d="M9 18h6"></path><path d="M10 22h4"></path></svg>`,
      title: 'KEY INSIGHT & TIP',
      borderColor: 'var(--accent-emerald, #10b981)',
      titleColor: 'var(--accent-emerald, #10b981)',
      bgColor: 'rgba(16, 185, 129, 0.08)',
      cardBorder: 'rgba(16, 185, 129, 0.22)',
      iconBg: 'rgba(16, 185, 129, 0.14)'
    };
  }

  // 5. Important / Key
  if (['important', 'key'].includes(t)) {
    return {
      typeKey: 'important',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>`,
      title: 'IMPORTANT CONCEPT',
      borderColor: 'var(--accent-purple, #a855f7)',
      titleColor: 'var(--accent-purple, #a855f7)',
      bgColor: 'rgba(168, 85, 247, 0.08)',
      cardBorder: 'rgba(168, 85, 247, 0.22)',
      iconBg: 'rgba(168, 85, 247, 0.14)'
    };
  }

  // 6. Definition / Abstract / Summary / TLDR
  if (['definition', 'abstract', 'summary', 'tldr'].includes(t)) {
    return {
      typeKey: 'definition',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>`,
      title: t.toUpperCase(),
      borderColor: 'var(--accent-cyan, #06b6d4)',
      titleColor: 'var(--accent-cyan, #06b6d4)',
      bgColor: 'rgba(6, 182, 212, 0.08)',
      cardBorder: 'rgba(6, 182, 212, 0.22)',
      iconBg: 'rgba(6, 182, 212, 0.14)'
    };
  }

  // 7. Theorem / Proposition / Proof
  if (['theorem', 'proposition', 'proof'].includes(t)) {
    return {
      typeKey: 'theorem',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="m16.2 7.8-2 6.3-6.4 2.1 2-6.3z"></path></svg>`,
      title: 'THEOREM & RULE',
      borderColor: 'var(--accent-purple, #8b5cf6)',
      titleColor: 'var(--accent-purple, #8b5cf6)',
      bgColor: 'rgba(139, 92, 246, 0.08)',
      cardBorder: 'rgba(139, 92, 246, 0.22)',
      iconBg: 'rgba(139, 92, 246, 0.14)'
    };
  }

  // 8. Formula / Math
  if (['formula', 'math'].includes(t)) {
    return {
      typeKey: 'formula',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"></rect><path d="M8 12h8"></path><path d="M12 8v8"></path></svg>`,
      title: 'FORMULA',
      borderColor: 'var(--primary, #3b82f6)',
      titleColor: 'var(--primary, #3b82f6)',
      bgColor: 'rgba(59, 130, 246, 0.08)',
      cardBorder: 'rgba(59, 130, 246, 0.22)',
      iconBg: 'rgba(59, 130, 246, 0.14)'
    };
  }

  // 9. Worked Example
  if (['example', 'sample'].includes(t)) {
    return {
      typeKey: 'example',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v7.5"></path><path d="M14 2v6"></path><path d="M8.5 2h7"></path><path d="M14 9.5a5 5 0 1 1-4 0v-7.5"></path></svg>`,
      title: 'WORKED EXAMPLE',
      borderColor: 'var(--accent-teal, #14b8a6)',
      titleColor: 'var(--accent-teal, #14b8a6)',
      bgColor: 'rgba(20, 184, 166, 0.08)',
      cardBorder: 'rgba(20, 184, 166, 0.22)',
      iconBg: 'rgba(20, 184, 166, 0.14)'
    };
  }

  // 10. Question / FAQ / Help
  if (['question', 'faq', 'help'].includes(t)) {
    return {
      typeKey: 'question',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
      title: 'QUESTION / FAQ',
      borderColor: 'var(--accent-amber, #eab308)',
      titleColor: 'var(--accent-amber, #eab308)',
      bgColor: 'rgba(234, 179, 8, 0.08)',
      cardBorder: 'rgba(234, 179, 8, 0.22)',
      iconBg: 'rgba(234, 179, 8, 0.14)'
    };
  }

  // 11. Quote / Cite
  if (['quote', 'cite'].includes(t)) {
    return {
      typeKey: 'quote',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"></path><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"></path></svg>`,
      title: 'QUOTE',
      borderColor: 'var(--text-muted, #64748b)',
      titleColor: 'var(--text-muted, #64748b)',
      bgColor: 'rgba(100, 116, 139, 0.08)',
      cardBorder: 'rgba(100, 116, 139, 0.22)',
      iconBg: 'rgba(100, 116, 139, 0.14)'
    };
  }

  // Default: Note / Info / Notice
  return {
    typeKey: 'note',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`,
    title: 'NOTE',
    borderColor: 'var(--primary, #3b82f6)',
    titleColor: 'var(--primary, #3b82f6)',
    bgColor: 'rgba(59, 130, 246, 0.08)',
    cardBorder: 'rgba(59, 130, 246, 0.22)',
    iconBg: 'rgba(59, 130, 246, 0.14)'
  };
}

/**
 * Formats basic inline markdown tokens (bold, italic, code, highlight) inside callouts and quotes.
 */
export function formatInlineMarkdown(str: string): string {
  if (!str) return '';
  return str
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/==([^=\n]+?)==/g, '<mark class="study-highlight">$1</mark>');
}

/**
 * Builds standard editorial quote card HTML recursively for nested blockquotes.
 */
export function buildBlockquoteHtml(rawLines: string[], depth: number = 0): string {
  const myLines: string[] = [];
  const nestedLines: string[] = [];
  let collectingNested = false;

  for (const line of rawLines) {
    const nestedMatch = line.match(/^>\s?(.*)/);
    if (nestedMatch) {
      collectingNested = true;
      nestedLines.push(nestedMatch[1]);
    } else {
      if (collectingNested) {
        collectingNested = false;
      }
      myLines.push(line);
    }
  }

  // Convert lines into paragraphs and list items
  const paragraphs = myLines.join('\n').split(/\n{2,}/);
  let bodyHtml = paragraphs
    .map(p => p.trim())
    .filter(p => p.length > 0)
    .map(p => {
      const lines = p.split('\n');
      const isList = lines.every(l => /^\s*[-*+]\s+/.test(l));
      if (isList) {
        const lis = lines
          .map(l => l.replace(/^\s*[-*+]\s+/, ''))
          .map(l => `<li>${formatInlineMarkdown(l)}</li>`)
          .join('');
        return `<ul>${lis}</ul>`;
      }
      return `<p>${formatInlineMarkdown(p.replace(/\n/g, '<br />'))}</p>`;
    })
    .join('\n');

  if (nestedLines.length > 0) {
    bodyHtml += buildBlockquoteHtml(nestedLines, depth + 1);
  }

  const depthClass = depth === 0 ? '' : depth === 1 ? ' bq-nested-l2' : ' bq-nested-l3';
  const quoteIcon = depth === 0
    ? `<svg class="bq-quote-icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" opacity="0.12"><path d="M6 17h3l2-4V7H5v6h3zm8 0h3l2-4V7h-6v6h3z"/></svg>`
    : '';

  return `
    <blockquote class="bq-card${depthClass}">
      ${quoteIcon}
      <div class="bq-body">${bodyHtml}</div>
    </blockquote>
  `;
}

/**
 * Main parser: Parses either an Obsidian/GitHub Callout `[!TYPE]` or an editorial blockquote.
 */
export function parseCalloutOrBlockquote(text: string, isAiChat: boolean = false): string {
  const safeText = (text || '').trim();

  // 1. Check for callout syntax [!TYPE]
  const rawCalloutRegex = /^\s*(?:<p>\s*)?\[!([A-Za-z]+)\](?:\s*([^\n<]*))?(?:<\/p>)?\s*/i;
  const match = safeText.match(rawCalloutRegex);

  if (match) {
    const rawType = match[1];
    const config = getCalloutConfig(rawType);

    if (config) {
      const sameLineText = (match[2] || '').trim();
      const bodyRaw = safeText.substring(match[0].length).trim();

      let displayTitle = config.title;
      let bodyContent = '';

      if (bodyRaw.length > 0) {
        if (sameLineText) displayTitle = sameLineText;
        bodyContent = bodyRaw;
      } else if (sameLineText) {
        displayTitle = sameLineText;
      }

      // Format bodyContent HTML cleanly
      bodyContent = bodyContent.replace(/^\s*<p>\s*/i, '').replace(/\s*<\/p>\s*$/i, '').trim();

      if (bodyContent) {
        if (!bodyContent.startsWith('<p>') && !bodyContent.startsWith('<ul') && !bodyContent.startsWith('<ol') && !bodyContent.startsWith('<div') && !bodyContent.startsWith('<h')) {
          const rawLines = bodyContent.split('\n');
          const isBulletList = rawLines.every(l => /^\s*[-*+]\s+/.test(l));
          if (isBulletList) {
            const lis = rawLines
              .map(l => l.replace(/^\s*[-*+]\s+/, ''))
              .map(l => `<li>${formatInlineMarkdown(l)}</li>`)
              .join('');
            bodyContent = `<ul>${lis}</ul>`;
          } else {
            const paras = bodyContent.split(/\n{2,}/);
            bodyContent = paras
              .map(p => `<p>${formatInlineMarkdown(p.replace(/\n/g, '<br />'))}</p>`)
              .join('');
          }
        } else {
          bodyContent = formatInlineMarkdown(bodyContent);
        }
      }

      displayTitle = formatInlineMarkdown(displayTitle);
      const aiClass = isAiChat ? ' ai-callout' : '';

      return `
        <div class="study-callout study-callout-${config.typeKey}${aiClass}" style="--callout-color: ${config.borderColor}; --callout-bg: ${config.bgColor}; --callout-border: ${config.cardBorder};">
          <div class="study-callout-bar" style="background: ${config.borderColor};"></div>
          <div class="study-callout-content">
            <div class="study-callout-header">
              <div class="study-callout-icon-wrapper" style="color: ${config.titleColor}; background: ${config.iconBg};">
                ${config.icon}
              </div>
              <span class="study-callout-title" style="color: ${config.titleColor};">${displayTitle}</span>
            </div>
            ${bodyContent ? `<div class="study-callout-body">${bodyContent}</div>` : ''}
          </div>
        </div>
      `;
    }
  }

  // 2. Standard Editorial Blockquote
  const lines = safeText.split('\n');
  return buildBlockquoteHtml(lines, 0);
}

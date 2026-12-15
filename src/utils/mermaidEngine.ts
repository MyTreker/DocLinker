import mermaid from 'mermaid';
import { setupInteractiveMermaidCard } from './mermaidZoom';

let isInitialized = false;

// Global In-Memory SVG Cache Map (Code Hash -> SVG String)
const mermaidSvgCache = new Map<string, string>();

/**
 * Simple fast string hash for SVG caching
 */
function hashCode(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return `m_cache_${Math.abs(hash)}`;
}

/**
 * Initialize Mermaid library with loose security & dark theme
 */
export function initMermaid() {
  if (isInitialized) return;
  try {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'dark',
      securityLevel: 'loose',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      flowchart: { useMaxWidth: false, htmlLabels: true },
      sequence: { useMaxWidth: false },
      gantt: { useMaxWidth: false },
      er: { useMaxWidth: false }
    });
    isInitialized = true;
  } catch (e) {
    console.error('Mermaid init error:', e);
  }
}

// Queue for sequential rendering to avoid Mermaid v11 concurrency locks
let renderQueue: Promise<void> = Promise.resolve();

/**
 * Safely queue a Mermaid diagram render operation with live caching and non-destructive typing fallbacks
 */
export function queueMermaidRender(
  cardEl: HTMLElement,
  rawCode: string
): Promise<void> {
  let decodedCode = rawCode;
  try {
    decodedCode = decodeURIComponent(rawCode).trim();
  } catch {
    decodedCode = rawCode.trim();
  }

  if (!decodedCode) return renderQueue;

  const cacheKey = hashCode(decodedCode);
  const lastRendered = cardEl.getAttribute('data-rendered-code');
  const hasSvg = Boolean(cardEl.querySelector('svg'));

  // 1. Instant 0ms Cache Hit: If already rendered or stored in cache, inject immediately
  if (hasSvg && lastRendered === decodedCode) {
    return renderQueue;
  }

  let container = cardEl.querySelector('.mermaid-container') as HTMLElement | null;
  if (!container) {
    container = document.createElement('div');
    container.className = 'mermaid-container';
    cardEl.appendChild(container);
  }

  if (mermaidSvgCache.has(cacheKey)) {
    const cachedSvg = mermaidSvgCache.get(cacheKey)!;
    container.innerHTML = cachedSvg;
    cardEl.setAttribute('data-rendered-code', decodedCode);
    cardEl.removeAttribute('data-typing-status');
    setupInteractiveMermaidCard(cardEl, decodedCode);
    return renderQueue;
  }

  renderQueue = renderQueue.then(async () => {
    try {
      initMermaid();

      // Check if code syntax is valid before attempting full render
      let isValid = true;
      try {
        await mermaid.parse(decodedCode, { suppressErrors: true });
      } catch {
        isValid = false;
      }

      if (!isValid) {
        // Non-destructive typing fallback: If user is actively typing an incomplete line,
        // keep the previous valid SVG rendered without erasing it!
        const existingSvg = container?.querySelector('svg');
        if (existingSvg) {
          cardEl.setAttribute('data-typing-status', 'typing');
          let statusBadge = cardEl.querySelector('.mermaid-typing-badge') as HTMLElement | null;
          if (!statusBadge) {
            statusBadge = document.createElement('span');
            statusBadge.className = 'mermaid-typing-badge';
            statusBadge.innerText = '⚡ Typing diagram...';
            statusBadge.style.cssText = 'position: absolute; top: 8px; right: 12px; font-size: 0.7rem; color: #a5b4fc; background: rgba(99, 102, 241, 0.2); border: 1px solid rgba(129, 140, 248, 0.4); border-radius: 10px; padding: 2px 8px; pointer-events: none; z-index: 10; animation: fadeIn 0.2s ease;';
            cardEl.style.position = 'relative';
            cardEl.appendChild(statusBadge);
          }
          return;
        }

        // If no previous valid SVG exists, display clean code block until completed
        if (container) {
          container.innerHTML = `<pre class="mermaid-error" style="color: #cbd5e1; font-size: 0.8rem; padding: 12px; font-family: monospace; white-space: pre-wrap; margin: 0; background: rgba(15, 23, 42, 0.6); border-radius: 6px;">${decodedCode}</pre>`;
        }
        return;
      }

      // Syntax is valid: render new SVG
      const uniqueId = `mermaid_diag_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const { svg } = await mermaid.render(uniqueId, decodedCode);
      
      if (container) {
        container.innerHTML = svg;
        mermaidSvgCache.set(cacheKey, svg);
        cardEl.setAttribute('data-rendered-code', decodedCode);
        cardEl.removeAttribute('data-typing-status');
        const badge = cardEl.querySelector('.mermaid-typing-badge');
        if (badge) badge.remove();

        setupInteractiveMermaidCard(cardEl, decodedCode);
      }
    } catch (err) {
      console.error('Mermaid render error:', err);
    }
  });

  return renderQueue;
}

/**
 * Scans a container element for any .mermaid-diagram-card nodes and renders them sequentially
 */
export function renderMermaidDiagramsInContainer(container: HTMLElement) {
  if (!container) return;
  const cards = container.querySelectorAll('.mermaid-diagram-card');
  cards.forEach((card) => {
    const el = card as HTMLElement;
    const rawCode = el.getAttribute('data-mermaid') || el.getAttribute('data-mermaid-code');
    if (rawCode) {
      queueMermaidRender(el, rawCode);
    }
  });
}

/**
 * Local System Speech Synthesis Engine (100% Offline, Zero API Key)
 * Uses native Web Speech Synthesis API (window.speechSynthesis)
 * Hooks into OS native voice synthesizer (macOS AVFoundation, Windows SAPI5, Linux speech-dispatcher/eSpeak)
 */

// ─────────────────────────── Strip Markdown & Text Normalization ───────────────────────────
export function stripMarkdownForSpeech(markdown: string): string {
  if (!markdown) return '';

  let clean = markdown
    // 1. Remove Mermaid graphs, diagrams, and all fenced code blocks (```mermaid ... ```, ```math ... ```, ```javascript ... ```)
    .replace(/```(?:mermaid|math|latex|dot|plantuml|diagram|[a-zA-Z0-9_-]*)?[\s\S]*?```/gi, '')
    // 2. Remove LaTeX Display Math ($$ ... $$) and Bracket Math (\[ ... \])
    .replace(/\$\$[\s\S]*?\$\$/g, '')
    .replace(/\\\[[\s\S]*?\\\]/g, '')
    // 3. Remove Inline LaTeX Math (\( ... \)) and Single Dollar Math ($ ... $)
    .replace(/\\\([\s\S]*?\\\)/g, '')
    .replace(/\$[^\$\n\r]+\$/g, '')
    // 4. Clean Markdown Tables: convert table rows into clean comma/period separated sentences
    .replace(/^\|.*\|$/gm, (match) => {
      if (/^\|[\s\-:|]+\|$/.test(match)) return '';
      const cells = match.split('|').map(c => c.trim()).filter(Boolean);
      return cells.length > 0 ? cells.join(', ') + '.' : '';
    })
    // 5. Remove standalone URLs (https://...)
    .replace(/https?:\/\/[^\s)]+/g, '')
    // 6. Clean Markdown Links [label](url) -> label
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // 7. Clean Image Tags ![caption](url) -> caption
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    // 8. Inline code backticks `code` -> code
    .replace(/`([^`]+)`/g, '$1')
    // 9. Headers (# Header) -> Header. (Ensure period pause!)
    .replace(/^[#]{1,6}\s+(.+)$/gm, '$1.')
    // 10. Task list items (- [x] text) -> text.
    .replace(/^[-*+]\s+\[[ xX]\]\s+(.+)$/gm, '$1.')
    // 11. Bullet list items (- item) -> item. (Ensure period pause per list item!)
    .replace(/^[-*+]\s+(.+)$/gm, '$1.')
    // 12. Numbered list items (1. item) -> item.
    .replace(/^\d+\.\s+(.+)$/gm, '$1.')
    // 13. Blockquotes (> quote) -> quote
    .replace(/^>\s+/gm, '')
    // 14. Remove bold/italics markers (*bold*, _italic_, **bold**)
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1')
    // 15. Remove horizontal rules (---, ***)
    .replace(/^[-*_]{3,}$/gm, '')
    // 16. Remove raw HTML tags
    .replace(/<[^>]*>/g, '');

  // 17. Pro-Grade Text Normalization & Symbol Expansion
  clean = clean
    // Currency ($50, $50.99 -> 50 dollars, 50.99 dollars)
    .replace(/\$([0-9]+(?:\.[0-9]{1,2})?)/g, '$1 dollars')
    .replace(/\$/g, ' dollars ')
    // Percentage (50% -> 50 percent)
    .replace(/([0-9]+(?:\.[0-9]+)?)\s*%/g, '$1 percent')
    .replace(/%/g, ' percent ')
    // Common English Abbreviations
    .replace(/\be\.g\.,?\s*/gi, 'for example, ')
    .replace(/\bi\.e\.,?\s*/gi, 'that is, ')
    .replace(/\bvs\.\s*/gi, 'versus ')
    .replace(/\bvs\b/gi, 'versus')
    .replace(/\betc\.\s*/gi, 'et cetera. ')
    .replace(/\betc\b/gi, 'et cetera')
    .replace(/\bw\/o\b/gi, 'without ')
    .replace(/\bw\/\b/gi, 'with ')
    .replace(/\bapprox\.\s*/gi, 'approximately ')
    .replace(/\bapprox\b/gi, 'approximately')
    // Mathematical & Technical Symbols
    .replace(/&/g, ' and ')
    .replace(/@/g, ' at ')
    .replace(/#(\d+)/g, 'number $1')
    .replace(/#/g, ' number ')
    .replace(/=/g, ' equals ')
    .replace(/\+/g, ' plus ')
    .replace(/\//g, ' or ');

  // 18. Clean Punctuation Spacing & Natural Breath Pauses
  return clean
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, '. ')
    // Ensure space after punctuation if missing (e.g. "hello,world" -> "hello, world")
    .replace(/([.,;:!?])(?=[^\s\d.,;:!?])/g, '$1 ')
    // Clean duplicate periods or consecutive punctuation
    .replace(/\.\s*\./g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

// ─────────────────────────── Sentence Segmentation Engine ───────────────────────────
export interface SentenceSegment {
  text: string;
  charOffset: number;
}

export function splitIntoSentencesWithOffsets(text: string, lang: string = 'en'): SentenceSegment[] {
  if (!text || !text.trim()) return [];

  // 1. Use Native Intl.Segmenter if available in OS/Browser environment
  if (typeof Intl !== 'undefined' && (Intl as any).Segmenter) {
    try {
      const segmenter = new (Intl as any).Segmenter(lang, { granularity: 'sentence' });
      const segments = Array.from(segmenter.segment(text)) as any[];
      const result: SentenceSegment[] = [];

      for (const seg of segments) {
        const rawSeg = seg.segment;
        const trimmed = rawSeg.trim();
        if (trimmed.length > 0) {
          const leadingSpace = rawSeg.search(/\S/);
          const charOffset = seg.index + (leadingSpace >= 0 ? leadingSpace : 0);
          result.push({ text: trimmed, charOffset });
        }
      }
      if (result.length > 0) return result;
    } catch (e) {
      // Fall back to regex if segmenter fails
    }
  }

  // 2. High-Precision Regex Sentence Boundary Fallback
  const result: SentenceSegment[] = [];
  const regex = /[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const rawSeg = match[0];
    const trimmed = rawSeg.trim();
    if (trimmed.length > 0) {
      const leadingSpace = rawSeg.search(/\S/);
      const charOffset = match.index + (leadingSpace >= 0 ? leadingSpace : 0);
      result.push({ text: trimmed, charOffset });
    }
  }

  if (result.length === 0 && text.trim().length > 0) {
    result.push({ text: text.trim(), charOffset: text.search(/\S/) });
  }

  return result;
}

export function stripMarkdownForDomMatch(markdown: string): string {
  if (!markdown) return '';
  return markdown
    .replace(/```[\s\S]*?```/gi, '')
    .replace(/\$\$[\s\S]*?\$\$/g, '')
    .replace(/\$[^\$\n\r]+\$/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^[#]{1,6}\s+(.+)$/gm, '$1')
    .replace(/^[-*+]\s+\[[ xX]\]\s+(.+)$/gm, '$1')
    .replace(/^[-*+]\s+(.+)$/gm, '$1')
    .replace(/^\d+\.\s+(.+)$/gm, '$1')
    .replace(/^>\s+/gm, '')
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1')
    .replace(/^[-*_]{3,}$/gm, '')
    .replace(/<[^>]*>/g, '')
    .trim();
}

export interface ParagraphInfo {
  index: number;
  rawText: string;
  cleanText: string;
  rawMatchText: string;
  charStart: number;
  charEnd: number;
  sentences?: SentenceSegment[];
}

function stripLeadingSubtopicNumber(rawText: string): string {
  if (!rawText) return '';
  // Strip optional leading bullet/emoji symbols and any section/subtopic numbers like "1.", "1.2", "1.2.3:", "1)", "(2)", "1 -"
  const stripped = rawText
    .replace(/^\s*(?:[\p{So}\p{Sk}•▪▫▸▹◦‣⁃\-–—*]+\s*)?(?:(?:\(\d+(?:\.\d+)*\)|\d+(?:\.\d+)*)(?:\s*[-–—:.)]+|\s+))+/u, '')
    .trim();
  return stripped.length > 0 ? stripped : rawText.trim();
}

export function normalizeTextForSpeech(rawText: string, stripLeadingNumbering: boolean = false): string {
  if (!rawText) return '';
  const text = stripLeadingNumbering ? stripLeadingSubtopicNumber(rawText) : rawText;
  return text
    .replace(/\$([0-9]+(?:\.[0-9]{1,2})?)/g, '$1 dollars')
    .replace(/\$/g, ' dollars ')
    .replace(/([0-9]+(?:\.[0-9]+)?)\s*%/g, '$1 percent')
    .replace(/%/g, ' percent ')
    .replace(/\be\.g\.,?\s*/gi, 'for example, ')
    .replace(/\bi\.e\.,?\s*/gi, 'that is, ')
    .replace(/\bvs\.\s*/gi, 'versus ')
    .replace(/\bvs\b/gi, 'versus')
    .replace(/\betc\.\s*/gi, 'et cetera. ')
    .replace(/\betc\b/gi, 'et cetera')
    .replace(/\bw\/o\b/gi, 'without ')
    .replace(/\bw\/\b/gi, 'with ')
    .replace(/\bapprox\.\s*/gi, 'approximately ')
    .replace(/\bapprox\b/gi, 'approximately')
    .replace(/&/g, ' and ')
    .replace(/@/g, ' at ')
    .replace(/#(\d+)/g, 'number $1')
    .replace(/#/g, ' number ')
    .replace(/=/g, ' equals ')
    .replace(/\+/g, ' plus ')
    .replace(/\//g, ' or ')
    .replace(/([.,;:!?])(?=[^\s\d.,;:!?])/g, '$1 ')
    .replace(/\.\s*\./g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractParagraphsFromDom(containerEl: HTMLElement | null): {
  paragraphs: ParagraphInfo[];
  elements: HTMLElement[];
} {
  if (!containerEl) return { paragraphs: [], elements: [] };

  const candidates = Array.from(
    containerEl.querySelectorAll<HTMLElement>(
      'h1, h2, h3, h4, h5, h6, p, li, .study-callout-title, tr'
    )
  );

  // Keep only leaf-level readable blocks (avoid double-reading a <li> that contains <p>, or blocks inside code/mermaid/math)
  const validElements = candidates.filter((el) => {
    if (el.closest('pre, .mermaid-diagram-card, .katex, .study-progress-card, .tts-section-badge')) {
      return false;
    }
    const hasInnerBlock = Array.from(el.children).some((child) => {
      const tag = child.tagName.toLowerCase();
      return tag === 'p' || tag === 'li' || /^h[1-6]$/.test(tag);
    });
    if (hasInnerBlock) return false;
    return true;
  });

  const paragraphs: ParagraphInfo[] = [];
  const elements: HTMLElement[] = [];
  let indexSectionLevel: number | null = null;

  validElements.forEach((el) => {
    const tag = el.tagName.toLowerCase();
    const headingMatch = tag.match(/^h([1-6])$/);
    const headingLevel = headingMatch ? parseInt(headingMatch[1], 10) : (el.classList.contains('study-callout-title') ? 6 : 0);
    const isHeading = headingLevel > 0;

    // Clone to strip any KaTeX / badge / copy-button artifacts from spoken text
    const clone = el.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.katex, .tts-section-badge, button, svg, pre').forEach((n) => n.remove());
    const rawVisible = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    if (!rawVisible) return;

    // Skip "Table of Contents" / "Index" headings and everything inside that section until next equal/higher heading
    if (isHeading) {
      const cleanHeadingTitle = stripLeadingSubtopicNumber(rawVisible)
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const wordCount = cleanHeadingTitle.split(' ').filter(Boolean).length;
      const isIndexHeading =
        /^(table of contents|contents|index|toc|outline|syllabus|topic index|quick index)$/i.test(cleanHeadingTitle) ||
        (wordCount <= 4 && /\b(table of contents|index)\b/i.test(cleanHeadingTitle));

      if (isIndexHeading) {
        indexSectionLevel = headingLevel;
        return;
      }
      if (indexSectionLevel !== null) {
        if (headingLevel <= indexSectionLevel) {
          indexSectionLevel = null;
        } else {
          // Subheading inside the Index section
          return;
        }
      }
    } else if (indexSectionLevel !== null) {
      // Skip all paragraphs, list items, and table rows inside the Index / TOC section
      return;
    }

    // Also skip standalone internal TOC anchor-only items (e.g. "[1. Intro](#intro)") outside explicit Index headings
    const anchors = el.querySelectorAll('a[href^="#"]');
    if (!isHeading && anchors.length > 0) {
      const anchorText = Array.from(anchors).map(a => (a.textContent || '').trim()).join(' ').replace(/\s+/g, ' ').trim();
      const nonNumberVisible = stripLeadingSubtopicNumber(rawVisible);
      if (anchorText && (nonNumberVisible === anchorText || rawVisible === anchorText)) {
        return;
      }
    }

    const clean = normalizeTextForSpeech(rawVisible, isHeading || tag === 'li');
    if (!clean) return;

    const idx = paragraphs.length;
    el.setAttribute('data-tts-idx', String(idx));
    elements.push(el);
    paragraphs.push({
      index: idx,
      rawText: rawVisible,
      cleanText: clean,
      rawMatchText: rawVisible,
      charStart: 0,
      charEnd: rawVisible.length,
      sentences: splitIntoSentencesWithOffsets(clean),
    });
  });

  return { paragraphs, elements };
}

export function extractParagraphs(markdown: string): ParagraphInfo[] {
  if (!markdown) return [];

  // Pre-strip multi-line code fences, display math, and HTML comments so blank lines inside them never leak into speech
  const strippedSource = markdown
    .replace(/```[\s\S]*?```/g, '\n')
    .replace(/~~~[\s\S]*?~~~/g, '\n')
    .replace(/\$\$[\s\S]*?\$\$/g, '\n')
    .replace(/\\\[[\s\S]*?\\\]/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '\n');

  // 1. Split clean markdown into major blocks by double newlines or heading starts
  const majorBlocks = strippedSource.split(/(?=\n#{1,6}\s)|\n\s*\n/);
  const rawParagraphs: string[] = [];

  // 2. Sub-split list blocks into individual list item lines for 1-to-1 matching with <li> DOM elements
  majorBlocks.forEach((block) => {
    const trimmed = block.trim();
    if (/^([-*+]\s+|\d+\.\s+|[-*+]\s+\[[ xX]\]\s+)/m.test(trimmed)) {
      const lines = block.split(/\r?\n/).filter(line => line.trim().length > 0);
      let currentItem = '';
      lines.forEach((line) => {
        if (/^(\s*[-*+]\s+|\s*\d+\.\s+|\s*[-*+]\s+\[[ xX]\]\s+)/.test(line)) {
          if (currentItem.trim().length > 0) {
            rawParagraphs.push(currentItem);
          }
          currentItem = line;
        } else {
          currentItem += '\n' + line;
        }
      });
      if (currentItem.trim().length > 0) {
        rawParagraphs.push(currentItem);
      }
    } else {
      rawParagraphs.push(block);
    }
  });

  const result: ParagraphInfo[] = [];
  let currentSearchPos = 0;

  rawParagraphs.forEach((raw) => {
    const clean = stripMarkdownForSpeech(raw);
    const rawMatchText = stripMarkdownForDomMatch(raw);

    if (clean.trim().length > 0 || rawMatchText.trim().length > 0) {
      const idx = markdown.indexOf(raw, currentSearchPos);
      const charStart = idx !== -1 ? idx : currentSearchPos;
      const charEnd = charStart + raw.length;
      currentSearchPos = Math.max(currentSearchPos, charEnd);

      const sentences = splitIntoSentencesWithOffsets(clean);

      result.push({
        index: result.length,
        rawText: raw,
        cleanText: clean,
        rawMatchText: rawMatchText || clean,
        charStart,
        charEnd,
        sentences
      });
    }
  });

  return result;
}

export interface TtsOptions {
  voiceName?: string;
  speed?: number; // 0.5 to 3.0
  pitch?: number; // 0.5 to 1.5
  volume?: number; // 0.0 to 1.0 (0% to 100%)
  startSentenceIndex?: number;
  onEnd?: () => void;
  onError?: (err: any) => void;
  onBoundary?: (charIndex: number, charLength: number, word: string) => void;
  onSentenceChange?: (sentenceIndex: number, sentenceText: string) => void;
}

let activeUtterance: SpeechSynthesisUtterance | null = null;
let currentSequenceId = 0;

export function getActiveUtterance(): SpeechSynthesisUtterance | null {
  return activeUtterance;
}

// ─────────────────────────── Voice Quality Auto-Prioritization ───────────────────────────
function scoreVoice(voice: SpeechSynthesisVoice): number {
  let score = 0;
  const name = (voice.name + ' ' + (voice.voiceURI || '')).toLowerCase();
  const lang = (voice.lang || '').toLowerCase();

  // Natural / Neural / Online OS Voice Keywords
  if (name.includes('natural')) score += 100;
  if (name.includes('neural')) score += 90;
  if (name.includes('online')) score += 80;
  if (name.includes('google')) score += 70;
  if (name.includes('samantha')) score += 65;
  if (name.includes('alex')) score += 65;
  if (name.includes('premium')) score += 60;
  if (name.includes('enhanced')) score += 60;

  // Specific well-known MS Natural/Online voice names
  if (/aria|jenny|guy|sonia|christopher|eric|steffan|ana|michelle/i.test(name)) score += 40;
  // Specific well-known Apple/macOS high quality voice names
  if (/karen|daniel|moira|fiona|tessa|siri|victoria/i.test(name)) score += 40;

  // Language priority (English variants prioritized for clean prose)
  if (lang.startsWith('en-us') || lang.startsWith('en_us')) score += 35;
  else if (lang.startsWith('en-gb') || lang.startsWith('en_gb')) score += 30;
  else if (lang.startsWith('en-au') || lang.startsWith('en-ca') || lang.startsWith('en-in') || lang.startsWith('en')) score += 25;

  // OS Default Voice
  if (voice.default) score += 10;

  return score;
}

export function isNaturalVoice(voice: SpeechSynthesisVoice): boolean {
  return scoreVoice(voice) >= 50;
}

export function getLocalSystemVoices(): SpeechSynthesisVoice[] {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const rawVoices = window.speechSynthesis.getVoices();
    return [...rawVoices].sort((a, b) => {
      const scoreA = scoreVoice(a);
      const scoreB = scoreVoice(b);
      if (scoreB !== scoreA) {
        return scoreB - scoreA;
      }
      return a.name.localeCompare(b.name);
    });
  }
  return [];
}

// ─────────────────────────── Sentence-by-Sentence Speech Engine ───────────────────────────
export function speakCleanText(
  cleanText: string,
  options?: TtsOptions
): SpeechSynthesisUtterance | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    throw new Error('Local SpeechSynthesis API is not supported in this environment.');
  }

  if (!cleanText || cleanText.trim().length === 0) return null;

  const wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
  window.speechSynthesis.cancel();

  const seqId = ++currentSequenceId;
  const sentences = splitIntoSentencesWithOffsets(cleanText);
  if (sentences.length === 0) return null;

  let currentSentenceIndex = Math.max(0, Math.min(sentences.length - 1, options?.startSentenceIndex ?? 0));

  function playNextSentence(delayMs: number = 15): SpeechSynthesisUtterance | null {
    if (seqId !== currentSequenceId) return null;

    if (currentSentenceIndex >= sentences.length) {
      activeUtterance = null;
      if (options?.onEnd) options.onEnd();
      return null;
    }

    const sentenceObj = sentences[currentSentenceIndex];
    if (options?.onSentenceChange) {
      options.onSentenceChange(currentSentenceIndex, sentenceObj.text);
    }

    const utterance = new SpeechSynthesisUtterance(sentenceObj.text);
    utterance.rate = Math.max(0.5, Math.min(3.0, options?.speed ?? 1.0));
    utterance.pitch = Math.max(0.5, Math.min(1.5, options?.pitch ?? 1.0));
    utterance.volume = Math.max(0.0, Math.min(1.0, options?.volume ?? 1.0));

    const voices = getLocalSystemVoices();
    if (options?.voiceName) {
      const matchedVoice = voices.find(v => v.name === options.voiceName || v.voiceURI === options.voiceName);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
    } else if (voices.length > 0) {
      utterance.voice = voices[0];
    }

    utterance.onend = () => {
      if (seqId !== currentSequenceId) return;
      currentSentenceIndex++;
      if (currentSentenceIndex < sentences.length) {
        setTimeout(() => {
          if (seqId === currentSequenceId) {
            playNextSentence(10);
          }
        }, 15);
      } else {
        activeUtterance = null;
        if (options?.onEnd) options.onEnd();
      }
    };

    utterance.onerror = (err) => {
      if (seqId !== currentSequenceId) return;
      activeUtterance = null;
      if (err.error !== 'interrupted' && err.error !== 'canceled' && options?.onError) {
        options.onError(err);
      }
    };

    if (options?.onBoundary) {
      utterance.onboundary = (e) => {
        if (seqId !== currentSequenceId) return;
        if (e.name === 'word') {
          const charIndex = sentenceObj.charOffset + e.charIndex;
          const charLength = e.charLength || 0;
          let word = '';
          if (charLength > 0) {
            word = sentenceObj.text.substring(e.charIndex, e.charIndex + charLength);
          } else {
            const rest = sentenceObj.text.substring(e.charIndex);
            const match = rest.match(/^\S+/);
            word = match ? match[0] : '';
          }
          options.onBoundary!(charIndex, charLength || word.length, word);
        }
      };
    }

    activeUtterance = utterance;

    setTimeout(() => {
      if (seqId === currentSequenceId) {
        window.speechSynthesis.speak(utterance);
      }
    }, delayMs);

    return utterance;
  }

  return playNextSentence(wasBusy ? 55 : 15);
}

export function speakWithLocalSystemTts(
  rawText: string,
  options?: TtsOptions
): SpeechSynthesisUtterance | null {
  const clean = stripMarkdownForSpeech(rawText);
  return speakCleanText(clean, options);
}

export function stopLocalSystemTts(): void {
  currentSequenceId++;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    activeUtterance = null;
  }
}

export function pauseLocalSystemTts(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.pause();
  }
}

export function resumeLocalSystemTts(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.resume();
  }
}

'use client';

import React, { useState } from 'react';
import { ArrowRight, Check, Copy, FileSpreadsheet, FileText, FolderOpen, Presentation } from 'lucide-react';
import ScreenshotFrame from './ScreenshotFrame';

const SINGLE_PROMPT = `Read Syllabus.docx and ML_Textbook.pdf in this folder.
For each syllabus topic, write comprehensive study notes in ./notes/ using Markdown:
1. Explain concepts clearly with intuition before formal definitions
2. Include inline & block KaTeX math derivations + worked examples
3. Add Mermaid diagrams for algorithms, workflows, and architectures
4. End each topic with a concise comparison table & key exam takeaways`;

export default function WorkflowDiagram() {
  const [copied, setCopied] = useState(false);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(SINGLE_PROMPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="wf-flow">
      {/* 01 · Folder */}
      <div className="wf-minimal-col">
        <div className="wf-minimal-step">01 / Prepare Folder</div>
        <h3>Drop Textbooks &amp; Syllabus</h3>
        <p>Keep your textbook PDF, Word syllabus, and lecture slides in any local folder.</p>

        <div className="wf-minimal-tree" aria-hidden="true">
          <div className="wf-minimal-root">
            <FolderOpen size={13} />
            <span>ml-course/</span>
          </div>
          <div className="wf-minimal-branch">
            <div className="wf-minimal-file wf-chip-1">
              <FileText size={13} />
              <span>ML_Textbook.pdf</span>
            </div>
            <div className="wf-minimal-file wf-chip-2">
              <FileSpreadsheet size={13} />
              <span>Syllabus.docx</span>
            </div>
            <div className="wf-minimal-file wf-chip-3">
              <Presentation size={13} />
              <span>Lecture_Slides.pptx</span>
            </div>
            <div className="wf-minimal-file wf-minimal-output wf-chip-4">
              <FolderOpen size={13} />
              <span>notes/m1.md</span>
            </div>
          </div>
        </div>
      </div>

      {/* Animated Flow Connector 1 -> 2 */}
      <div className="wf-connector" aria-hidden="true">
        <div className="wf-connector-line">
          <span className="wf-packet" />
        </div>
        <ArrowRight size={15} className="wf-connector-arrow" />
      </div>

      {/* 02 · Prompt Agent */}
      <div className="wf-minimal-col">
        <div className="wf-minimal-step">02 / Prompt Any Agent</div>
        <h3>Generate Textbook Notes</h3>
        <p className="wf-minimal-agents">
          Works with <strong>Antigravity</strong>, <strong>Claude</strong>, <strong>Cursor</strong>,{' '}
          <strong>Gemini</strong> &amp; <strong>Codex</strong>.
        </p>

        <div className="wf-minimal-prompt">
          <div className="wf-minimal-prompt-top">
            <span>study-prompt.txt</span>
            <button type="button" className="copy-btn" onClick={handleCopyPrompt}>
              {copied ? <Check size={11} /> : <Copy size={11} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre>{SINGLE_PROMPT}</pre>
        </div>
      </div>

      {/* Animated Flow Connector 2 -> 3 */}
      <div className="wf-connector" aria-hidden="true">
        <div className="wf-connector-line">
          <span className="wf-packet wf-packet-delay" />
        </div>
        <ArrowRight size={15} className="wf-connector-arrow" />
      </div>

      {/* 03 · Study in noDir */}
      <div className="wf-minimal-col">
        <div className="wf-minimal-step">03 / Open in noDir</div>
        <h3>Read &amp; Verify Notes</h3>
        <p>
          Open <code>ml-course/</code> in noDir to study <code>m1.md</code> with KaTeX, Mermaid &amp;
          Read Aloud.
        </p>

        <div className="wf-shot-wrap">
          <ScreenshotFrame
            spec={{
              id: 'wf-result-md',
              filename: 'markdown-katex-math.png',
              title: 'm1.md in noDir',
              description: 'Click to zoom.',
            }}
          />
        </div>
      </div>
    </div>
  );
}

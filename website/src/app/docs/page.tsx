import React from 'react';
import Link from 'next/link';
import { BookOpen, Cpu, Download, Github, Layers, PackageCheck, ShieldCheck } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import DocsSection from '@/components/DocsSection';

export default function OpenSourceDocsPage() {
  return (
    <>
      <SiteHeader active="docs" />

      <section className="page-hero">
        <div className="container">
          <div className="section-kicker">Open-Source Project Documentation</div>
          <h1 className="section-title" style={{ fontSize: 'clamp(2rem, 4vw, 2.8rem)' }}>
            Build, extend, and contribute to noDir
          </h1>
          <p className="section-desc" style={{ maxWidth: 700 }}>
            Complete technical documentation for installing v1.0.0, compiling the Tauri v2 + Rust
            desktop binary and NSIS installer from source, understanding the repository layout, and
            submitting pull requests.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 22 }}>
            <a
              href="https://github.com/tott1o/noDir"
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary"
            >
              <Github size={15} />
              <span>View Repository</span>
            </a>
            <a
              href="https://github.com/tott1o/noDir/releases/latest"
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary"
            >
              <Download size={15} />
              <span>Download v1.0.0</span>
            </a>
            <Link href="/guide" className="btn btn-secondary">
              <BookOpen size={15} />
              <span>Read User Guide</span>
            </Link>
          </div>
        </div>
      </section>

      <main className="container" style={{ padding: '40px 24px 72px' }}>
        <div
          className="feature-grid"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', marginBottom: 32 }}
        >
          <div className="feature-card">
            <div className="feature-icon">
              <Layers size={18} />
            </div>
            <h3>Frontend Stack</h3>
            <p>React 18, TypeScript, Vite, CodeMirror 6, KaTeX, Mermaid, and Web Speech API TTS.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">
              <Cpu size={18} />
            </div>
            <h3>Rust &amp; Tauri v2</h3>
            <p>
              Native <code>hayro</code> (PDF), <code>wordcraft</code> (DOCX),{' '}
              <code>deckcraft</code> (PPTX), and Rust XLSX/CSV parsers.
            </p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">
              <PackageCheck size={18} />
            </div>
            <h3>Windows Packaging</h3>
            <p>
              NSIS installer (<code>noDir_1.0.0_x64-setup.exe</code>) with custom file-type icons
              and Explorer associations.
            </p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">
              <ShieldCheck size={18} />
            </div>
            <h3>MIT Licensed &amp; Local-First</h3>
            <p>
              Zero telemetry, zero cloud lock-in, MIT-licensed source, plus{' '}
              <code>CONTRIBUTING.md</code>, <code>CODE_OF_CONDUCT.md</code>, and{' '}
              <code>SECURITY.md</code>.
            </p>
          </div>
        </div>

        <DocsSection />
      </main>

      <SiteFooter />
    </>
  );
}

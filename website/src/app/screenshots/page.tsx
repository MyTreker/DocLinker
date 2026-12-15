import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Download } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import ScreenshotGallery from '@/components/ScreenshotGallery';

export const metadata = {
  title: 'Screenshots — noDir',
  description:
    'Minimal visual tour of noDir: Markdown with KaTeX & Mermaid, Jupyter notebooks, native Rust PDF/Word/PPT/Excel viewers, YouTube study notes, and 2D vault graph.',
};

export default function ScreenshotsPage() {
  return (
    <>
      <SiteHeader active="screenshots" />

      <section className="page-hero" style={{ paddingBottom: 32 }}>
        <div className="container">
          <div className="section-kicker">Visual Tour</div>
          <h1 className="section-title" style={{ fontSize: 'clamp(2rem, 4vw, 2.7rem)' }}>
            Inside noDir
          </h1>
          <p className="section-desc" style={{ maxWidth: 640 }}>
            A clean look at the Markdown study reader, live code &amp; Jupyter runner, native Rust
            document viewers, media players, and 2D knowledge graph. Click any shot to zoom.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
            <a
              href="https://github.com/tott1o/noDir/releases/latest"
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary"
            >
              <Download size={15} />
              <span>Download v1.0.0</span>
            </a>
            <Link href="/" className="btn btn-secondary">
              <ArrowLeft size={15} />
              <span>Back to Overview</span>
            </Link>
          </div>
        </div>
      </section>

      <main className="section" style={{ paddingTop: 24 }}>
        <div className="container">
          <ScreenshotGallery />
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

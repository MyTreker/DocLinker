import React from 'react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import WorkflowDiagram from '@/components/WorkflowDiagram';
import InteractiveGuide from '@/components/InteractiveGuide';

export default function UserGuidePage() {
  return (
    <>
      <SiteHeader active="guide" />

      <section className="page-hero">
        <div className="container">
          <div className="section-kicker">Interactive Field Guide</div>
          <h1 className="section-title" style={{ fontSize: 'clamp(2rem, 4vw, 2.75rem)' }}>
            How to study with noDir
          </h1>
          <p className="section-desc" style={{ maxWidth: 660 }}>
            Turn textbooks and syllabi into Markdown notes with AI agents, then read, listen, and
            verify everything inside one fast local workspace.
          </p>

          <div style={{ marginTop: 28 }}>
            <WorkflowDiagram />
          </div>
        </div>
      </section>

      <main className="container" style={{ padding: '44px 24px 72px' }}>
        <InteractiveGuide />
      </main>

      <SiteFooter />
    </>
  );
}

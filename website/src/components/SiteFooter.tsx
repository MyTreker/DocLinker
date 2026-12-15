import React from 'react';
import Link from 'next/link';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function SiteFooter() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src={`${basePath}/nodirlogo.png`} alt="noDir" width={20} height={20} />
          <span>
            <strong>noDir</strong> v1.0.0 — Open-source local-first desktop workspace.
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <Link href="/guide">User Guide</Link>
          <Link href="/docs">Open-Source Docs</Link>
          <Link href="/screenshots">Screenshots</Link>
          <a href="https://github.com/tott1o/noDir" target="_blank" rel="noreferrer">
            Repository
          </a>
          <a href="https://github.com/tott1o/noDir/releases" target="_blank" rel="noreferrer">
            Releases
          </a>
          <a href="https://github.com/tott1o/noDir/issues" target="_blank" rel="noreferrer">
            Issues
          </a>
        </div>
      </div>
    </footer>
  );
}

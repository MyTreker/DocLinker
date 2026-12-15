import React from 'react';
import Link from 'next/link';
import { Github } from 'lucide-react';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function SiteHeader({
  active = 'home',
}: {
  active?: 'home' | 'guide' | 'docs' | 'screenshots';
}) {
  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link href="/" className="brand">
          <img
            src={`${basePath}/nodirlogo.png`}
            alt="noDir Logo"
            width={28}
            height={28}
            style={{ objectFit: 'contain' }}
          />
          <span>noDir</span>
        </Link>

        <nav className="nav-links" aria-label="Primary Navigation">
          <Link href="/" className={active === 'home' ? 'nav-active' : undefined}>
            Overview
          </Link>
          <Link href="/guide" className={active === 'guide' ? 'nav-active' : undefined}>
            User Guide
          </Link>
          <Link href="/docs" className={active === 'docs' ? 'nav-active' : undefined}>
            Open-Source Docs
          </Link>
          <Link
            href="/screenshots"
            className={active === 'screenshots' ? 'nav-active' : undefined}
          >
            Screenshots
          </Link>
          <a href="https://github.com/tott1o/noDir/releases" target="_blank" rel="noreferrer">
            Releases
          </a>
        </nav>

        <div className="nav-actions">
          <a
            href="https://github.com/tott1o/noDir"
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary"
            style={{ padding: '7px 14px', fontSize: '0.82rem', borderRadius: 999 }}
          >
            <Github size={15} />
            <span>GitHub</span>
          </a>
        </div>
      </div>
    </header>
  );
}

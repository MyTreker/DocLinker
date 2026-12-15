'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { ScreenshotSpec } from './ScreenshotFrame';

export type HeroCategory = 'markdown' | 'code' | 'docs' | 'vault';

export interface HeroScreenshotSpec extends ScreenshotSpec {
  categories: HeroCategory[];
}

const BENTO_TABS: {
  id: HeroCategory;
  title: string;
  description: string;
  logos: { src: string; alt: string }[];
}[] = [
  {
    id: 'markdown',
    title: 'Markdown Core',
    description: 'Mermaid diagrams, KaTeX math, Smart Outline & 100% offline Read Aloud.',
    logos: [{ src: '/file-logos/md.png', alt: 'Markdown logo' }],
  },
  {
    id: 'code',
    title: 'Live Code & Jupyter',
    description: 'Run Python notebooks (.ipynb) with plots & execute code in the terminal.',
    logos: [
      { src: '/file-logos/code.png', alt: 'Code logo' },
      { src: '/file-logos/ipunb.png', alt: 'Jupyter Notebook logo' },
    ],
  },
  {
    id: 'docs',
    title: 'Docs, Media & YouTube',
    description:
      'PDF, Word, PPT & Excel viewers plus YouTube (.yt), CD Audio, Video & Image players.',
    logos: [
      { src: '/file-logos/pdf.png', alt: 'PDF logo' },
      { src: '/file-logos/docs.png', alt: 'Docs logo' },
      { src: '/file-logos/yt.png', alt: 'YouTube logo' },
      { src: '/file-logos/music.png', alt: 'Audio logo' },
    ],
  },
  {
    id: 'vault',
    title: 'AI Textbook Vault',
    description: 'Plain .md notes from your textbooks & syllabus, linked in a 2D graph.',
    logos: [{ src: '/nodirlogo.png', alt: 'noDir logo' }],
  },
];

function shuffleArray<T>(list: T[]): T[] {
  const pool = [...list];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

export default function HeroShowcase({ items }: { items: HeroScreenshotSpec[] }) {
  const [selectedCategory, setSelectedCategory] = useState<HeroCategory | 'all'>('all');
  const [slides, setSlides] = useState<HeroScreenshotSpec[]>(items);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [zoomed, setZoomed] = useState<boolean>(false);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'all') return items;
    return items.filter((item) => item.categories.includes(selectedCategory));
  }, [items, selectedCategory]);

  // Shuffle hero slides on client mount or when switching category
  useEffect(() => {
    setSlides(selectedCategory === 'all' ? shuffleArray(filteredItems) : filteredItems);
    setActiveIdx(0);
  }, [filteredItems, selectedCategory]);

  useEffect(() => {
    if (zoomed || slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [zoomed, slides.length]);

  const current = slides[activeIdx] || filteredItems[0] || items[0];
  if (!current) return null;

  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  const src = `${basePath}/screenshots/${current.filename}`;

  const handleSelectCategory = (cat: HeroCategory) => {
    setSelectedCategory((prev) => (prev === cat ? 'all' : cat));
  };

  return (
    <>
      <div className="hero-bento" aria-label="Filter Workspace Previews">
        {BENTO_TABS.map((tab) => {
          const isActive = selectedCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectCategory(tab.id)}
              className={`hero-bento-item ${isActive ? 'active' : ''}`}
              aria-pressed={isActive}
              title={isActive ? 'Click again to show all previews' : `Show ${tab.title} previews`}
            >
              <div className="hero-bento-head">
                <span className="hero-bento-logos">
                  {tab.logos.map((logo) => (
                    <img
                      key={logo.src}
                      src={`${basePath}${logo.src}`}
                      alt={logo.alt}
                      className="hero-bento-logo"
                    />
                  ))}
                </span>
                <span>{tab.title}</span>
              </div>
              <p>{tab.description}</p>
            </button>
          );
        })}
      </div>

      <div className="hero-preview-wrap">
        <div className="hero-showcase">
          <div className="hero-stage">
            <div className="hero-stage-media" onClick={() => setZoomed(true)}>
              <img src={src} alt={current.title} />
            </div>
          </div>

          <div className="hero-minimal-meta">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="hero-minimal-title">{current.title}</span>
              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className="copy-btn"
                  style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                >
                  Show all ({items.length})
                </button>
              )}
            </div>

            <div className="hero-dots" role="tablist" aria-label="Workspace Previews">
              {slides.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIdx}
                  aria-label={item.title}
                  title={item.title}
                  className={`hero-dot-btn ${idx === activeIdx ? 'active' : ''}`}
                  onClick={() => setActiveIdx(idx)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {zoomed && (
        <div className="lightbox-backdrop" onClick={() => setZoomed(false)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="lightbox-close-btn"
              onClick={() => setZoomed(false)}
              aria-label="Close preview"
              title="Close"
            >
              <X size={16} />
            </button>
            <img src={src} alt={current.title} />
          </div>
        </div>
      )}
    </>
  );
}

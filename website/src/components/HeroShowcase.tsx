'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { ScreenshotSpec } from './ScreenshotFrame';

export default function HeroShowcase({ items }: { items: ScreenshotSpec[] }) {
  const [slides, setSlides] = useState<ScreenshotSpec[]>(items);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [zoomed, setZoomed] = useState<boolean>(false);

  // Shuffle hero slides on client mount so each visit highlights random screens
  useEffect(() => {
    const pool = [...items];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setSlides(pool);
    setActiveIdx(0);
  }, [items]);

  useEffect(() => {
    if (zoomed || slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [zoomed, slides.length]);

  const current = slides[activeIdx] || items[0];
  if (!current) return null;

  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  const src = `${basePath}/screenshots/${current.filename}`;

  return (
    <>
      <div className="hero-showcase">
        <div className="hero-stage">
          <div className="hero-stage-media" onClick={() => setZoomed(true)}>
            <img src={src} alt={current.title} />
          </div>
        </div>

        <div className="hero-minimal-meta">
          <span className="hero-minimal-title">{current.title}</span>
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

      {zoomed && (
        <div className="lightbox-backdrop" onClick={() => setZoomed(false)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <div className="app-window-titlebar">
              <span style={{ fontWeight: 600 }}>{current.title}</span>
              <button
                type="button"
                className="copy-btn"
                onClick={() => setZoomed(false)}
                aria-label="Close preview"
              >
                <X size={14} /> Close
              </button>
            </div>
            <img src={src} alt={current.title} />
          </div>
        </div>
      )}
    </>
  );
}

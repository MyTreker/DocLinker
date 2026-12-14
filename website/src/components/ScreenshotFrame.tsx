'use client';

import React, { useState } from 'react';
import { Image as ImageIcon, X } from 'lucide-react';

export interface ScreenshotSpec {
  id: string;
  filename: string;
  title: string;
  description: string;
}

export default function ScreenshotFrame({ spec }: { spec: ScreenshotSpec }) {
  const [missing, setMissing] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  const src = `${basePath}/screenshots/${spec.filename}`;

  const media = missing ? (
    <div className="screenshot-placeholder">
      <ImageIcon size={24} strokeWidth={1.5} />
      <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.88rem' }}>
        {spec.title}
      </div>
      <span className="screenshot-path-pill">public/screenshots/{spec.filename}</span>
    </div>
  ) : (
    <img
      src={src}
      alt={spec.title}
      className="screenshot-img"
      onError={() => setMissing(true)}
      onClick={() => setZoomed(true)}
    />
  );

  return (
    <>
      <figure className="screenshot-card">
        <div className="screenshot-media">{media}</div>
        <figcaption className="screenshot-meta">
          <h4>{spec.title}</h4>
          <p>{spec.description}</p>
        </figcaption>
      </figure>

      {zoomed && !missing && (
        <div className="lightbox-backdrop" onClick={() => setZoomed(false)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <div className="app-window-titlebar">
              <span style={{ fontWeight: 600 }}>{spec.title}</span>
              <button
                type="button"
                className="copy-btn"
                onClick={() => setZoomed(false)}
                aria-label="Close preview"
              >
                <X size={14} /> Close
              </button>
            </div>
            <img src={src} alt={spec.title} />
          </div>
        </div>
      )}
    </>
  );
}

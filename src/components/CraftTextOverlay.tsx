import React, { useLayoutEffect, useRef } from 'react';
import type { PageTextSpanDto } from '../utils/craftViewers';

interface CraftTextOverlayProps {
  spans: PageTextSpanDto[];
  pageWidthPx: number;
  scaleFactor: number;
}

export const CraftTextOverlay: React.FC<CraftTextOverlayProps> = ({
  spans,
  pageWidthPx,
  scaleFactor,
}) => {
  const layerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const layer = layerRef.current;
    if (!layer || pageWidthPx <= 0) return;

    const children = layer.children;
    for (let i = 0; i < children.length && i < spans.length; i++) {
      const el = children[i] as HTMLElement;
      const sp = spans[i];
      el.style.transform = '';
      const naturalW = el.getBoundingClientRect().width;
      const targetW = (sp.wPct / 100) * pageWidthPx;
      const rot = sp.rotationDeg && Math.abs(sp.rotationDeg) > 0.05 ? `rotate(${sp.rotationDeg}deg) ` : '';
      if (naturalW > 1 && targetW > 1) {
        const sx = Math.max(0.3, Math.min(3.0, targetW / naturalW));
        el.style.transform = `${rot}scaleX(${sx})`;
      } else {
        el.style.transform = rot;
      }
    }
  }, [spans, pageWidthPx, scaleFactor]);

  if (spans.length === 0) return null;

  return (
    <div ref={layerRef} className="craft-text-layer">
      {spans.map((sp, i) => (
        <span
          key={i}
          className="craft-text-span"
          style={{
            left: `${sp.xPct}%`,
            top: `${sp.yPct}%`,
            height: `${sp.hPct}%`,
            fontSize: `${Math.max(5, sp.fontSizePt * scaleFactor)}px`,
          }}
        >
          {sp.text}
        </span>
      ))}
    </div>
  );
};

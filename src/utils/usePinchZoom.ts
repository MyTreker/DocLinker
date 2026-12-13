import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/**
 * Enables smooth 2-finger trackpad pinch-to-zoom (Ctrl+Wheel) and
 * touchscreen 2-finger pinch gestures on a scrollable/viewport container.
 */
export function usePinchZoom(
  ref: RefObject<HTMLElement | null>,
  onPinchFactor: (factor: number, clientX: number, clientY: number) => void,
  requireCtrlForWheel: boolean = true
) {
  const callbackRef = useRef(onPinchFactor);
  callbackRef.current = onPinchFactor;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (requireCtrlForWheel && !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      e.stopPropagation();

      const rawDy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      if (rawDy === 0) return;

      // Trackpad pinch emits small continuous deltaY (~1..15); mouse wheel emits ~100.
      const clampedDy = Math.max(-40, Math.min(40, rawDy));
      const factor = Math.exp(-clampedDy * 0.0055);
      callbackRef.current(factor, e.clientX, e.clientY);
    };

    let lastTouchDist: number | null = null;
    const getTouchDist = (t: TouchList) => {
      const dx = t[0].clientX - t[1].clientX;
      const dy = t[0].clientY - t[1].clientY;
      return Math.hypot(dx, dy);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        lastTouchDist = getTouchDist(e.touches);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      const dist = getTouchDist(e.touches);
      if (lastTouchDist && lastTouchDist > 0) {
        const factor = dist / lastTouchDist;
        if (Math.abs(factor - 1) > 0.002) {
          const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          callbackRef.current(factor, midX, midY);
        }
      }
      lastTouchDist = dist;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        lastTouchDist = null;
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false, capture: true });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('wheel', onWheel, { capture: true });
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [ref, requireCtrlForWheel]);
}

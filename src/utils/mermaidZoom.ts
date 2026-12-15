/**
 * Interactive Mermaid Graph Zoom, Pan & Export Suite
 * Provides 60 FPS transform-based pan/zoom, fullscreen lightbox, PNG/SVG exports, and copy utilities.
 */

interface DiagramState {
  scale: number;
  translateX: number;
  translateY: number;
  isDragging: boolean;
  startX: number;
  startY: number;
}

const activeDiagrams = new WeakMap<HTMLElement, DiagramState>();

export function setupInteractiveMermaidCard(cardEl: HTMLElement, rawCode: string) {
  if (!cardEl) return;

  const header = (cardEl.querySelector('.mermaid-minimal-actions') ||
    cardEl.querySelector('.mermaid-diagram-header')) as HTMLElement | null;
  const container = cardEl.querySelector('.mermaid-container') as HTMLElement | null;
  const svg = container?.querySelector('svg') as SVGSVGElement | null;

  if (!container || !svg) return;

  // Prevent duplicate initialization on same rendered SVG
  if (cardEl.getAttribute('data-zoom-initialized') === 'true' && container.querySelector('.mermaid-viewport')) {
    return;
  }
  cardEl.setAttribute('data-zoom-initialized', 'true');

  // Measure intrinsic SVG height & width to set natural graph container height
  let svgH = 300;
  let svgW = 600;
  try {
    if (svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.height > 0) {
      svgH = svg.viewBox.baseVal.height;
      svgW = svg.viewBox.baseVal.width;
    } else if (svg.getBBox) {
      const bbox = svg.getBBox();
      if (bbox.height > 0) {
        svgH = bbox.height;
        svgW = bbox.width;
      }
    }
  } catch (err) {}

  const dynamicHeight = Math.min(Math.max(Math.round(svgH + 36), 160), 680);

  // 1. Structure Viewport & SVG Container
  container.style.position = 'relative';
  container.style.overflow = 'hidden';
  container.style.padding = '0';
  container.style.cursor = 'grab';
  container.style.userSelect = 'none';
  container.style.touchAction = 'none';
  container.style.height = `${dynamicHeight}px`;
  container.style.background = 'transparent';

  // Wrap SVG in a transform viewport sized to the SVG so translate3d centers accurately
  let viewport = container.querySelector('.mermaid-viewport') as HTMLElement | null;
  if (!viewport) {
    viewport = document.createElement('div');
    viewport.className = 'mermaid-viewport';
    viewport.style.position = 'absolute';
    viewport.style.top = '0';
    viewport.style.left = '0';
    viewport.style.width = `${svgW}px`;
    viewport.style.height = `${svgH}px`;
    viewport.style.transformOrigin = '0 0';
    viewport.style.willChange = 'transform';
    viewport.appendChild(svg);
    container.appendChild(viewport);
  }

  // Ensure SVG maintains natural proportions and never clips edge labels
  svg.style.maxWidth = 'none';
  svg.style.width = `${svgW}px`;
  svg.style.height = `${svgH}px`;
  svg.style.display = 'block';
  svg.style.overflow = 'visible';

  // Diagram state initialization
  const state: DiagramState = {
    scale: 1,
    translateX: 0,
    translateY: 0,
    isDragging: false,
    startX: 0,
    startY: 0
  };
  activeDiagrams.set(cardEl, state);

  // 2. Add / Update Controls Toolbar in Header
  if (header) {
    let actionsGroup = header.querySelector('.mermaid-toolbar-actions') as HTMLElement | null;
    if (!actionsGroup) {
      actionsGroup = document.createElement('div');
      actionsGroup.className = 'mermaid-toolbar-actions';
      actionsGroup.style.display = 'flex';
      actionsGroup.style.alignItems = 'center';
      actionsGroup.style.gap = '4px';
      header.appendChild(actionsGroup);
    }

    const isMinimal = header.classList.contains('mermaid-minimal-actions');
    const zoomBadge = !isMinimal ? (header.querySelector('.mermaid-zoom-badge') as HTMLElement | null) : null;

    let userAdjusted = false;

    const updateTransform = () => {
      if (!viewport) return;
      viewport.style.transform = `translate3d(${state.translateX}px, ${state.translateY}px, 0) scale(${state.scale})`;
      if (zoomBadge) zoomBadge.innerText = `${Math.round(state.scale * 100)}%`;
    };

    const fitToView = () => {
      if (!container || !svg) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      let contentMinX = 0;
      let contentMinY = 0;
      let contentW = svgW;
      let contentH = svgH;

      try {
        const vb = svg.viewBox?.baseVal;
        const vbX = vb && vb.width > 0 ? vb.x : 0;
        const vbY = vb && vb.height > 0 ? vb.y : 0;
        const vbW = vb && vb.width > 0 ? vb.width : svgW;
        const vbH = vb && vb.height > 0 ? vb.height : svgH;

        const bbox = svg.getBBox ? svg.getBBox() : null;
        if (bbox && bbox.width > 0 && bbox.height > 0) {
          // Convert bbox coordinates relative to SVG element top-left (vbX, vbY)
          const relX = bbox.x - vbX;
          const relY = bbox.y - vbY;
          const minX = Math.min(0, relX);
          const minY = Math.min(0, relY);
          const maxX = Math.max(vbW, relX + bbox.width);
          const maxY = Math.max(vbH, relY + bbox.height);
          contentMinX = minX;
          contentMinY = minY;
          contentW = maxX - minX;
          contentH = maxY - minY;
        }
      } catch {}

      if (contentW > 0 && contentH > 0) {
        const padding = 20;
        const availW = Math.max(rect.width - padding * 2, 40);
        const availH = Math.max(rect.height - padding * 2, 40);
        const scaleX = availW / contentW;
        const scaleY = availH / contentH;
        state.scale = Math.min(Math.max(Math.min(scaleX, scaleY), 0.1), 1.35);
        state.translateX = (rect.width - contentW * state.scale) / 2 - contentMinX * state.scale;
        state.translateY = (rect.height - contentH * state.scale) / 2 - contentMinY * state.scale;
      } else {
        state.scale = 1;
        state.translateX = 0;
        state.translateY = 0;
      }
      updateTransform();
    };

    // Auto-fit initial view and re-fit on container resize (e.g., split pane, font size, tab switch)
    requestAnimationFrame(fitToView);
    setTimeout(() => {
      if (!userAdjusted) fitToView();
    }, 90);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        if (!userAdjusted) fitToView();
      });
      ro.observe(container);
    }

    // Build compact icon-only toolbar buttons (Zoom Out, Fit, Zoom In, Copy, Fullscreen)
    actionsGroup.innerHTML = `
      <button type="button" class="mermaid-action-btn mermaid-btn-zoom-out" title="Zoom Out (-)" aria-label="Zoom Out">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
      </button>
      <button type="button" class="mermaid-action-btn mermaid-btn-fit" title="Fit to View" aria-label="Fit to View">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path></svg>
      </button>
      <button type="button" class="mermaid-action-btn mermaid-btn-zoom-in" title="Zoom In (+)" aria-label="Zoom In">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
      </button>
      <button type="button" class="mermaid-action-btn mermaid-btn-copy" title="Copy Mermaid Code" aria-label="Copy Mermaid Code">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
      </button>
      <button type="button" class="mermaid-action-btn mermaid-btn-fullscreen" title="Fullscreen View" aria-label="Fullscreen">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
      </button>
    `;

    // Button event listeners
    actionsGroup.querySelector('.mermaid-btn-zoom-in')?.addEventListener('click', (e) => {
      e.stopPropagation();
      userAdjusted = true;
      state.scale = Math.min(state.scale * 1.25, 6.0);
      updateTransform();
    });

    actionsGroup.querySelector('.mermaid-btn-zoom-out')?.addEventListener('click', (e) => {
      e.stopPropagation();
      userAdjusted = true;
      state.scale = Math.max(state.scale * 0.8, 0.1);
      updateTransform();
    });

    actionsGroup.querySelector('.mermaid-btn-fit')?.addEventListener('click', (e) => {
      e.stopPropagation();
      userAdjusted = false;
      fitToView();
    });

    actionsGroup.querySelector('.mermaid-btn-copy')?.addEventListener('click', async (e) => {
      e.stopPropagation();
      await navigator.clipboard.writeText(rawCode);
      const btn = e.currentTarget as HTMLElement;
      const originalContent = btn.innerHTML;
      btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
      btn.classList.add('copied');
      setTimeout(() => {
        btn.innerHTML = originalContent;
        btn.classList.remove('copied');
      }, 1800);
    });

    actionsGroup.querySelector('.mermaid-btn-copy-img')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const btn = e.currentTarget as HTMLElement;
      copyMermaidImageToClipboard(svg, btn);
    });

    actionsGroup.querySelector('.mermaid-btn-svg')?.addEventListener('click', (e) => {
      e.stopPropagation();
      exportMermaidSVG(svg);
    });

    actionsGroup.querySelector('.mermaid-btn-png')?.addEventListener('click', (e) => {
      e.stopPropagation();
      exportMermaidPNG(svg);
    });

    actionsGroup.querySelector('.mermaid-btn-fullscreen')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openMermaidFullscreenModal(svg, rawCode);
    });



    container.addEventListener('pointerdown', (e: PointerEvent) => {
      if (e.button !== 0) return;
      state.isDragging = true;
      state.startX = e.clientX - state.translateX;
      state.startY = e.clientY - state.translateY;
      container.style.cursor = 'grabbing';
      container.setPointerCapture?.(e.pointerId);
    });

    container.addEventListener('pointermove', (e: PointerEvent) => {
      if (!state.isDragging) return;
      state.translateX = e.clientX - state.startX;
      state.translateY = e.clientY - state.startY;
      updateTransform();
    });

    const stopDrag = (e: PointerEvent) => {
      if (state.isDragging) {
        state.isDragging = false;
        container.style.cursor = 'grab';
        try {
          container.releasePointerCapture?.(e.pointerId);
        } catch (err) {}
      }
    };

    container.addEventListener('pointerup', stopDrag);
    container.addEventListener('pointercancel', stopDrag);
    container.addEventListener('dblclick', fitToView);
  }
}

// Helper: Export SVG File
function exportMermaidSVG(svgEl: SVGSVGElement) {
  const svgString = new XMLSerializer().serializeToString(svgEl);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `mermaid-diagram-${Date.now()}.svg`;
  link.click();
  URL.revokeObjectURL(url);
}

// Helper: Export High-Res PNG
function exportMermaidPNG(svgEl: SVGSVGElement) {
  const bbox = svgEl.getBBox ? svgEl.getBBox() : { width: 800, height: 600 };
  const width = Math.max(svgEl.clientWidth || bbox.width || 800, 300);
  const height = Math.max(svgEl.clientHeight || bbox.height || 600, 200);

  const svgString = new XMLSerializer().serializeToString(svgEl);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);

  const img = new Image();
  img.onload = () => {
    const dpr = 2.5; // High Quality
    const canvas = document.createElement('canvas');
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob((pngBlob) => {
        if (pngBlob) {
          const pngUrl = URL.createObjectURL(pngBlob);
          const link = document.createElement('a');
          link.href = pngUrl;
          link.download = `mermaid-diagram-${Date.now()}.png`;
          link.click();
          URL.revokeObjectURL(pngUrl);
        }
      }, 'image/png');
    }
    URL.revokeObjectURL(blobUrl);
  };
  img.src = blobUrl;
}

// Helper: Copy Rendered High-Res PNG to Clipboard
function copyMermaidImageToClipboard(svgEl: SVGSVGElement, btn: HTMLElement) {
  const bbox = svgEl.getBBox ? svgEl.getBBox() : { width: 800, height: 600 };
  const width = Math.max(svgEl.clientWidth || bbox.width || 800, 300);
  const height = Math.max(svgEl.clientHeight || bbox.height || 600, 200);

  const svgString = new XMLSerializer().serializeToString(svgEl);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);

  const img = new Image();
  img.onload = () => {
    const dpr = 2.5;
    const canvas = document.createElement('canvas');
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(async (pngBlob) => {
        if (pngBlob) {
          try {
            await navigator.clipboard.write([
              new ClipboardItem({ 'image/png': pngBlob })
            ]);
            const originalContent = btn.innerHTML;
            btn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span style="color:#10b981;font-weight:700;">Image Copied!</span>`;
            btn.classList.add('copied');
            setTimeout(() => {
              btn.innerHTML = originalContent;
              btn.classList.remove('copied');
            }, 1800);
          } catch (err) {
            // Fallback to PNG download if clipboard image write is not supported
            exportMermaidPNG(svgEl);
          }
        }
      }, 'image/png');
    }
    URL.revokeObjectURL(blobUrl);
  };
  img.src = blobUrl;
}

// Helper: Open Fullscreen Lightbox Modal
function openMermaidFullscreenModal(svgEl: SVGSVGElement, rawCode: string) {
  const modalOverlay = document.createElement('div');
  modalOverlay.className = 'mermaid-fullscreen-lightbox mermaid-minimal-lightbox';

  const modalCard = document.createElement('div');
  modalCard.className = 'mermaid-modal-card mermaid-minimal-modal-card';

  // Measure SVG bounding dimensions (prefer viewBox for unscaled size)
  let svgWidth = 800;
  let svgHeight = 600;
  try {
    if (svgEl.viewBox && svgEl.viewBox.baseVal && svgEl.viewBox.baseVal.width > 0) {
      svgWidth = Math.round(svgEl.viewBox.baseVal.width);
      svgHeight = Math.round(svgEl.viewBox.baseVal.height);
    } else if (svgEl.getBBox) {
      const bbox = svgEl.getBBox();
      svgWidth = Math.round(bbox.width || svgEl.clientWidth || 800);
      svgHeight = Math.round(bbox.height || svgEl.clientHeight || 600);
    }
  } catch (err) {}

  const modalHeader = document.createElement('div');
  modalHeader.className = 'mermaid-minimal-modal-actions';

  modalHeader.innerHTML = `
    <button type="button" class="mermaid-action-btn modal-btn-zoom-out" title="Zoom Out (-)" aria-label="Zoom Out">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
    </button>
    <button type="button" class="mermaid-action-btn modal-btn-fit" title="Fit to Screen (F)" aria-label="Fit to Screen">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path></svg>
    </button>
    <button type="button" class="mermaid-action-btn modal-btn-zoom-in" title="Zoom In (+)" aria-label="Zoom In">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
    </button>
    <button type="button" class="mermaid-action-btn modal-btn-copy" title="Copy Mermaid Code (C)" aria-label="Copy Mermaid Code">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
    </button>
    <button type="button" class="mermaid-action-btn mermaid-modal-close-btn" title="Close (Esc)" aria-label="Close">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
    </button>
  `;

  const modalBody = document.createElement('div');
  modalBody.className = 'mermaid-modal-body mermaid-minimal-modal-body';

  const clonedSvg = svgEl.cloneNode(true) as SVGSVGElement;
  clonedSvg.style.maxWidth = 'none';
  clonedSvg.style.width = `${svgWidth}px`;
  clonedSvg.style.height = `${svgHeight}px`;
  clonedSvg.style.display = 'block';

  const modalViewport = document.createElement('div');
  modalViewport.className = 'mermaid-modal-viewport';
  modalViewport.style.width = `${svgWidth}px`;
  modalViewport.style.height = `${svgHeight}px`;
  modalViewport.style.position = 'absolute';
  modalViewport.style.top = '0';
  modalViewport.style.left = '0';
  modalViewport.style.transformOrigin = '0 0';
  modalViewport.appendChild(clonedSvg);
  modalBody.appendChild(modalViewport);

  modalCard.appendChild(modalHeader);
  modalCard.appendChild(modalBody);
  modalOverlay.appendChild(modalCard);
  document.body.appendChild(modalOverlay);

  // Lightbox Zoom & Pan State
  let modalScale = 1;
  let modalX = 0;
  let modalY = 0;
  let isModalDragging = false;
  let startX = 0;
  let startY = 0;

  const updateModalTransform = () => {
    modalViewport.style.transform = `translate3d(${modalX}px, ${modalY}px, 0) scale(${modalScale})`;
    const badge = modalHeader.querySelector('.mermaid-modal-zoom-pill') as HTMLElement | null;
    if (badge) badge.innerText = `${Math.round(modalScale * 100)}%`;
  };

  const resetModalFit = () => {
    const rect = modalBody.getBoundingClientRect();
    if (svgWidth > 0 && svgHeight > 0 && rect.width > 0 && rect.height > 0) {
      const padding = 60;
      const scaleX = (rect.width - padding * 2) / svgWidth;
      const scaleY = (rect.height - padding * 2) / svgHeight;
      modalScale = Math.min(Math.max(Math.min(scaleX, scaleY), 0.25), 3.0);
      modalX = (rect.width - svgWidth * modalScale) / 2;
      modalY = (rect.height - svgHeight * modalScale) / 2;
    } else {
      modalScale = 1;
      modalX = 0;
      modalY = 0;
    }
    updateModalTransform();
  };

  requestAnimationFrame(resetModalFit);
  setTimeout(resetModalFit, 60);

  // 1. Mouse Wheel Zoom (Smooth Zoom Centered at Mouse Position)
  modalBody.addEventListener('wheel', (e: WheelEvent) => {
    e.preventDefault();
    const rect = modalBody.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const zoomFactor = e.deltaY < 0 ? 1.15 : 0.85;
    const newScale = Math.min(Math.max(modalScale * zoomFactor, 0.15), 8.0);

    // Keep point under cursor stable during zoom
    modalX = mouseX - (mouseX - modalX) * (newScale / modalScale);
    modalY = mouseY - (mouseY - modalY) * (newScale / modalScale);
    modalScale = newScale;

    updateModalTransform();
  }, { passive: false });

  // 2. Drag to Pan
  modalBody.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0) return;
    isModalDragging = true;
    startX = e.clientX - modalX;
    startY = e.clientY - modalY;
    modalBody.style.cursor = 'grabbing';
    modalBody.setPointerCapture?.(e.pointerId);
  });

  modalBody.addEventListener('pointermove', (e: PointerEvent) => {
    if (!isModalDragging) return;
    modalX = e.clientX - startX;
    modalY = e.clientY - startY;
    updateModalTransform();
  });

  const stopModalDrag = (e: PointerEvent) => {
    if (isModalDragging) {
      isModalDragging = false;
      modalBody.style.cursor = 'grab';
      try {
        modalBody.releasePointerCapture?.(e.pointerId);
      } catch (err) {}
    }
  };

  modalBody.addEventListener('pointerup', stopModalDrag);
  modalBody.addEventListener('pointercancel', stopModalDrag);
  modalBody.addEventListener('dblclick', resetModalFit);

  // 3. Actions Button Listeners
  modalHeader.querySelector('.modal-btn-zoom-in')?.addEventListener('click', (e) => {
    e.stopPropagation();
    modalScale = Math.min(modalScale * 1.25, 8.0);
    updateModalTransform();
  });

  modalHeader.querySelector('.modal-btn-zoom-out')?.addEventListener('click', (e) => {
    e.stopPropagation();
    modalScale = Math.max(modalScale * 0.8, 0.15);
    updateModalTransform();
  });

  modalHeader.querySelector('.modal-btn-fit')?.addEventListener('click', (e) => {
    e.stopPropagation();
    resetModalFit();
  });

  modalHeader.querySelector('.modal-btn-copy')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(rawCode);
    const btn = e.currentTarget as HTMLElement;
    const orig = btn.innerHTML;
    btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    btn.classList.add('copied');
    setTimeout(() => {
      btn.innerHTML = orig;
      btn.classList.remove('copied');
    }, 1800);
  });

  modalHeader.querySelector('.modal-btn-copy-img')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const btn = e.currentTarget as HTMLElement;
    copyMermaidImageToClipboard(clonedSvg, btn);
  });

  modalHeader.querySelector('.modal-btn-svg')?.addEventListener('click', (e) => {
    e.stopPropagation();
    exportMermaidSVG(clonedSvg);
  });

  modalHeader.querySelector('.modal-btn-png')?.addEventListener('click', (e) => {
    e.stopPropagation();
    exportMermaidPNG(clonedSvg);
  });

  const closeModal = () => {
    document.removeEventListener('keydown', handleKey);
    modalOverlay.remove();
  };

  const handleKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      closeModal();
    } else if (e.key === '+' || e.key === '=') {
      modalScale = Math.min(modalScale * 1.25, 8.0);
      updateModalTransform();
    } else if (e.key === '-' || e.key === '_') {
      modalScale = Math.max(modalScale * 0.8, 0.15);
      updateModalTransform();
    } else if (e.key === '0' || e.key === 'f' || e.key === 'F') {
      resetModalFit();
    } else if (e.key === 'c' || e.key === 'C') {
      if (!e.ctrlKey && !e.metaKey) {
        navigator.clipboard.writeText(rawCode);
        const copyBtn = modalHeader.querySelector('.modal-btn-copy') as HTMLElement | null;
        if (copyBtn) {
          const orig = copyBtn.innerHTML;
          copyBtn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span style="color:#10b981;font-weight:700;">Copied!</span>`;
          copyBtn.classList.add('copied');
          setTimeout(() => {
            copyBtn.innerHTML = orig;
            copyBtn.classList.remove('copied');
          }, 1800);
        }
      }
    } else if (e.key === 'i' || e.key === 'I') {
      if (!e.ctrlKey && !e.metaKey) {
        const copyImgBtn = modalHeader.querySelector('.modal-btn-copy-img') as HTMLElement | null;
        if (copyImgBtn) copyMermaidImageToClipboard(clonedSvg, copyImgBtn);
      }
    } else if (e.key === 's' || e.key === 'S') {
      if (!e.ctrlKey && !e.metaKey) {
        exportMermaidSVG(clonedSvg);
      }
    } else if (e.key === 'p' || e.key === 'P') {
      if (!e.ctrlKey && !e.metaKey) {
        exportMermaidPNG(clonedSvg);
      }
    }
  };

  document.addEventListener('keydown', handleKey);
  modalHeader.querySelector('.mermaid-modal-close-btn')?.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createHiddenPrintFrame(): HTMLIFrameElement {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);
  return iframe;
}

function triggerFramePrint(iframe: HTMLIFrameElement, onCleanup?: () => void) {
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    onCleanup?.();
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  const win = iframe.contentWindow;
  if (!win) {
    cleanup();
    return;
  }

  win.addEventListener('afterprint', cleanup, { once: true });
  setTimeout(cleanup, 120000);
  win.focus();
  win.print();
}

/**
 * Renders every page/slide to PNG and prints only the document inside a hidden iframe.
 */
export async function printPngPages(
  title: string,
  pageCount: number,
  renderPage: (index: number) => Promise<Uint8Array>,
): Promise<void> {
  if (pageCount <= 0) return;

  const objectUrls: string[] = [];
  try {
    for (let i = 0; i < pageCount; i++) {
      const pngBytes = await renderPage(i);
      const blob = new Blob([pngBytes.slice().buffer], { type: 'image/png' });
      objectUrls.push(URL.createObjectURL(blob));
    }

    const iframe = createHiddenPrintFrame();
    const doc = iframe.contentDocument;
    if (!doc) {
      objectUrls.forEach((u) => URL.revokeObjectURL(u));
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      return;
    }

    const pagesHtml = objectUrls
      .map(
        (url, idx) =>
          `<div class="print-page"><img src="${url}" alt="Page ${idx + 1}" /></div>`,
      )
      .join('');

    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { margin: 0; size: auto; }
    html, body { margin: 0; padding: 0; background: #ffffff; }
    .print-page {
      width: 100vw;
      height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      page-break-after: always;
      break-after: page;
      overflow: hidden;
    }
    .print-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .print-page img {
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      object-fit: contain;
      display: block;
    }
  </style>
</head>
<body>${pagesHtml}</body>
</html>`);
    doc.close();

    const images = Array.from(doc.querySelectorAll('img'));
    await Promise.all(
      images.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            }),
      ),
    );

    setTimeout(() => {
      triggerFramePrint(iframe, () => {
        objectUrls.forEach((u) => URL.revokeObjectURL(u));
      });
    }, 60);
  } catch (err) {
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
    throw err;
  }
}

/**
 * Prints HTML document content inside a hidden iframe without app chrome.
 */
export function printHtmlDocument(title: string, bodyHtml: string, extraCss = ''): void {
  const iframe = createHiddenPrintFrame();
  const doc = iframe.contentDocument;
  if (!doc) {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { margin: 16mm; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: 'Segoe UI', Arial, sans-serif;
    }
    img { max-width: 100%; height: auto; }
    ${extraCss}
  </style>
</head>
<body>${bodyHtml}</body>
</html>`);
  doc.close();

  setTimeout(() => {
    triggerFramePrint(iframe);
  }, 100);
}

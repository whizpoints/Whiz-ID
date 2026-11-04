import type { jsPDF } from 'jspdf';

export interface DocumentOutputResult {
  filename: string;
  blobUrl: string;
  filePath?: string;
  base64Data?: string;
  htmlContent?: string;
  isElectron: boolean;
}

/**
 * Wraps printable page elements in a zero-margin, exact-dimension HTML container
 * optimized for Chromium Skia direct physical print spooling.
 */
export function wrapPrintHtml(pagesHtml: string, title: string = 'WhizPoint ID Print'): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <style>
    @page {
      size: 210mm 297mm;
      margin: 0;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      width: 210mm;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
    }
    .print-page {
      position: relative;
      width: 210mm;
      height: 297mm;
      page-break-after: always;
      page-break-inside: avoid;
      overflow: hidden;
      background: #ffffff;
    }
    .print-page:last-child {
      page-break-after: avoid;
    }
    img {
      image-rendering: -webkit-optimize-contrast;
      image-rendering: crisp-edges;
    }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;
}

/**
 * Prepares and saves a jsPDF document for print production or review,
 * ensuring WhizPoint ID identity and branding across Electron and Web.
 */
export async function preparePdfDocument(
  doc: jsPDF,
  filename: string,
  htmlContent?: string
): Promise<DocumentOutputResult> {
  const isElectron = typeof window !== 'undefined' && Boolean(window.electronAPI);
  const pdfBlob = doc.output('blob');
  const blobUrl = URL.createObjectURL(pdfBlob);

  let filePath: string | undefined;
  let base64Data: string | undefined;

  if (isElectron && window.electronAPI) {
    try {
      const arrayBuffer = doc.output('arraybuffer');
      const uint8 = new Uint8Array(arrayBuffer);
      // Fast chunked conversion to base64 for IPC transport (prevents UI freeze on multi-MB PDFs)
      const CHUNK_SIZE = 0x8000;
      let binary = '';
      const len = uint8.length;
      for (let i = 0; i < len; i += CHUNK_SIZE) {
        const chunk = uint8.subarray(i, Math.min(i + CHUNK_SIZE, len));
        binary += String.fromCharCode.apply(null, chunk as unknown as number[]);
      }
      base64Data = window.btoa(binary);

      if (typeof window.electronAPI.saveTempPdf === 'function') {
        filePath = await window.electronAPI.saveTempPdf(filename, base64Data);
      }
    } catch (e) {
      console.warn('Electron direct PDF temp save failed, falling back to blob', e);
    }
  }

  // Store in sessionStorage so branded preview can access it
  try {
    sessionStorage.setItem('whiz_active_pdf', blobUrl);
    sessionStorage.setItem('whiz_active_pdf_name', filename);
  } catch (e) {
    console.warn('sessionStorage write error', e);
  }

  return {
    filename,
    blobUrl,
    filePath,
    base64Data,
    htmlContent,
    isElectron,
  };
}

/**
 * Opens the generated PDF using the operating system's default PDF viewer in Electron,
 * or directly in the browser tab (no secondary Electron pop-up windows).
 */
export async function openPdfDocument(result: DocumentOutputResult): Promise<void> {
  // If running in Electron and we have a native file path, open via OS shell default viewer
  if (result.isElectron && result.filePath && window.electronAPI?.openPath) {
    try {
      await window.electronAPI.openPath(result.filePath);
      return;
    } catch (e) {
      console.warn('Native shell openPath failed, falling back to browser tab', e);
    }
  }

  // Web or browser tab fallback: Open the blob directly in user's browser
  window.open(result.blobUrl, '_blank');
}

/**
 * Fetches the list of all available system printers in Electron.
 */
export async function getAvailablePrinters(): Promise<
  Array<{ name: string; displayName: string; isDefault: boolean }>
> {
  if (typeof window !== 'undefined' && window.electronAPI?.getPrinters) {
    try {
      const printers = await window.electronAPI.getPrinters();
      return printers.map((p: any) => ({
        name: p.name,
        displayName: p.displayName || p.name,
        isDefault: Boolean(p.isDefault),
      }));
    } catch (e) {
      console.warn('Failed to fetch system printers:', e);
    }
  }
  return [];
}

/**
 * Triggers direct physical printing of the document:
 * - In Electron: Prioritizes htmlContent to guarantee full Chromium Skia rendering without blank pages.
 * - With printerName + silent: true -> prints directly to the printer with zero dialogs and zero warnings.
 * - Without silent -> opens system printer selection dialog.
 * - In Browser -> Prints directly via hidden iframe without opening pop-ups.
 */
export async function triggerDirectPrint(
  result: DocumentOutputResult,
  options?: { printerName?: string; silent?: boolean; copies?: number }
): Promise<{ success: boolean; failureReason?: string }> {
  if (result.isElectron && window.electronAPI?.printPdf) {
    try {
      // Prioritize htmlContent so Electron loads HTML directly, rendering images & vectors with 100% fidelity
      const target = result.htmlContent || result.filePath || result.base64Data;
      if (target) {
        return await window.electronAPI.printPdf(target, options);
      }
    } catch (e: any) {
      console.warn('Electron native print failed, falling back', e);
      return { success: false, failureReason: e?.message || 'Print error' };
    }
  }

  // Web fallback: Use hidden iframe if htmlContent available, or open blob
  if (typeof window !== 'undefined' && result.htmlContent) {
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.left = '-9999px';
      iframe.style.top = '-9999px';
      iframe.style.width = '210mm';
      iframe.style.height = '297mm';
      document.body.appendChild(iframe);
      iframe.contentDocument?.open();
      iframe.contentDocument?.write(result.htmlContent);
      iframe.contentDocument?.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 2000);
      }, 500);
      return { success: true };
    } catch {
      // Fallback
    }
  }

  window.open(result.blobUrl, '_blank');
  return { success: true };
}

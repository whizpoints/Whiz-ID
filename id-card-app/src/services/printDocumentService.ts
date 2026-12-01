import type { jsPDF } from 'jspdf';

export interface DocumentOutputResult {
  filename: string;
  blobUrl: string;
  filePath?: string;
  base64Data?: string;
  htmlContent?: string;
  isElectron: boolean;
}

export interface PdfBrandingFooter {
  businessName?: string;
  taglineOrContact?: string;
  logoDataUrl?: string | null;
  showFooter?: boolean;
}

export interface PdfWatermarkOptions {
  enabled: boolean;
  text: string;
  opacity?: number;
}

/**
 * Formats a real-time human-readable timestamp (date + HH:MM:SS) at generation time.
 */
export function formatRealTimeTimestamp(date: Date = new Date()): string {
  const datePart = date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return `${datePart}, ${timePart}`;
}

/**
 * Assigns a guaranteed unique filename for every PDF export/download.
 */
export function buildUniquePdfFilename(baseName: string, kindSuffix: string, date: Date = new Date()): string {
  const safeBase = (baseName || 'Document').replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').slice(0, 48);
  const safeKind = (kindSuffix || 'Export').replace(/[^a-zA-Z0-9_-]/g, '_');
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${safeBase}_${safeKind}_${yyyy}${mm}${dd}_${hh}${mi}${ss}_${rand}.pdf`;
}

/**
 * Draws an optional diagonal translucent watermark on the current A4 page in jsPDF.
 */
export function drawPdfWatermark(
  doc: jsPDF,
  text: string,
  opacity: number = 0.14
): void {
  const cleanText = (text || '').trim();
  if (!cleanText) return;

  const docAny = doc as any;
  const clamped = Math.max(0.05, Math.min(0.45, opacity));
  let usedGState = false;

  try {
    if (typeof docAny.saveGraphicsState === 'function' && typeof docAny.GState === 'function') {
      docAny.saveGraphicsState();
      docAny.setGState(new docAny.GState({ opacity: clamped }));
      doc.setTextColor(71, 85, 105);
      usedGState = true;
    }
  } catch {
    usedGState = false;
  }

  if (!usedGState) {
    // Soft gray fallback if GState is unavailable
    const tone = Math.round(255 - clamped * 210);
    doc.setTextColor(tone, tone, Math.min(255, tone + 8));
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(cleanText.length > 26 ? 26 : 34);
  doc.text(cleanText, 105, 152, { align: 'center', angle: 38 });

  if (usedGState && typeof docAny.restoreGraphicsState === 'function') {
    try {
      docAny.restoreGraphicsState();
    } catch {
      // ignore
    }
  }
}

/**
 * Wraps printable page elements in a zero-margin, exact-dimension HTML container
 * optimized for Chromium Skia direct physical print spooling.
 */
export function wrapPrintHtml(pagesHtml: string, title: string = 'ID Print Document'): string {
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
 * Prepares and saves a jsPDF document for print production or review.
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

  try {
    sessionStorage.setItem('whiz_active_pdf', blobUrl);
    sessionStorage.setItem('whiz_active_pdf_name', filename);
  } catch {
    // ignore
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
 * Lets the user save the generated PDF directly to any folder on their PC in Electron,
 * or triggers browser download fallback.
 */
export async function savePdfDocumentToDisk(result: DocumentOutputResult): Promise<string | null> {
  if (result.isElectron && window.electronAPI?.showSaveDialog && result.base64Data) {
    const res = await window.electronAPI.showSaveDialog({
      title: 'Save PDF Document',
      defaultPath: result.filename,
      filters: [{ name: 'PDF Document (*.pdf)', extensions: ['pdf'] }],
    });
    if (!res.canceled && res.filePath) {
      if (window.electronAPI.writeFileBase64) {
        await window.electronAPI.writeFileBase64(res.filePath, result.base64Data);
      }
      return res.filePath;
    }
    return null;
  }

  const a = document.createElement('a');
  a.href = result.blobUrl;
  a.download = result.filename;
  a.click();
  return result.filename;
}

/**
 * Opens the generated PDF using the operating system's default PDF viewer in Electron,
 * or directly in the browser tab.
 */
export async function openPdfDocument(result: DocumentOutputResult): Promise<void> {
  if (result.isElectron && result.filePath && window.electronAPI?.openPath) {
    try {
      await window.electronAPI.openPath(result.filePath);
      return;
    } catch (e) {
      console.warn('Native shell openPath failed, falling back to browser tab', e);
    }
  }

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
 * Triggers direct physical printing of the document.
 */
export async function triggerDirectPrint(
  result: DocumentOutputResult,
  options?: { printerName?: string; silent?: boolean; copies?: number }
): Promise<{ success: boolean; failureReason?: string }> {
  if (result.isElectron && window.electronAPI?.printPdf) {
    try {
      const target = result.htmlContent || result.filePath || result.base64Data;
      if (target) {
        return await window.electronAPI.printPdf(target, options);
      }
    } catch (e: any) {
      console.warn('Electron native print failed, falling back', e);
      return { success: false, failureReason: e?.message || 'Print error' };
    }
  }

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

import { jsPDF } from 'jspdf';
import {
  wrapPrintHtml,
  formatRealTimeTimestamp,
  drawPdfWatermark,
  type PdfBrandingFooter,
  type PdfWatermarkOptions,
} from './printDocumentService';
import {
  renderCardToCanvas,
  CR80_WIDTH_600DPI,
  CR80_HEIGHT_600DPI,
  type StudentRecord,
} from './cardRenderer';
import type { DesignNode, CardBackground } from '@/store/useDesignStore';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ProofSheetOptions {
  filingMarginSide: 'left' | 'right';
  filingMarginMm?: number;
  showCaptions?: boolean;
  showCardBorders?: boolean;
  schoolOrOrgName?: string;
  batchName?: string;
  branding?: PdfBrandingFooter;
  watermark?: PdfWatermarkOptions;
  timestampStr?: string;
}

export interface CardSlotPosition {
  index: number;
  col: number;
  row: number;
  x: number;
  y: number;
  width: number;
  height: number;
  captionY: number;
}

export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;
export const CR80_WIDTH_MM = 86.0;
export const CR80_HEIGHT_MM = 54.0;

export function getProofSheetSlotPositions(
  filingMarginSide: 'left' | 'right' = 'left',
  filingMarginMm: number = 22.0
): CardSlotPosition[] {
  const cardWidth = CR80_WIDTH_MM;
  const cardHeight = CR80_HEIGHT_MM;
  const colGap = 6.0;
  const rowPitch = 62.0;
  const topMargin = 22.0;

  const col0X =
    filingMarginSide === 'left'
      ? filingMarginMm
      : A4_WIDTH_MM - filingMarginMm - (cardWidth * 2 + colGap);
  const col1X = col0X + cardWidth + colGap;

  const slots: CardSlotPosition[] = [];
  for (let row = 0; row < 4; row++) {
    const y = topMargin + row * rowPitch;
    const captionY = y + cardHeight + 3.2;

    slots.push({
      index: row * 2,
      col: 0,
      row,
      x: col0X,
      y,
      width: cardWidth,
      height: cardHeight,
      captionY,
    });

    slots.push({
      index: row * 2 + 1,
      col: 1,
      row,
      x: col1X,
      y,
      width: cardWidth,
      height: cardHeight,
      captionY,
    });
  }

  return slots;
}

/**
 * Generates an ultra-high-resolution multi-page A4 Proof & Filing Sheet PDF (8 cards per page)
 * with minimal tenant-branded footer, real-time timestamp, and optional watermark.
 */
export async function generateA4ProofSheetPdf(params: {
  records: StudentRecord[];
  nodes: DesignNode[];
  batchName?: string;
  cardWidthMm?: number;
  cardHeightMm?: number;
  cardBackground?: CardBackground;
  options: ProofSheetOptions;
  onProgress?: (current: number, total: number) => void;
}): Promise<{ doc: jsPDF; printHtml: string }> {
  const { records, nodes, batchName = 'Batch', cardWidthMm, cardHeightMm, cardBackground, options, onProgress } = params;
  const filingMarginSide = options.filingMarginSide || 'left';
  const filingMarginMm = options.filingMarginMm ?? 22.0;
  const showCaptions = options.showCaptions ?? true;
  const showCardBorders = options.showCardBorders ?? true;

  const brandingName = (options.branding?.businessName || '').trim();
  const brandingTagline = (options.branding?.taglineOrContact || '').trim();
  const brandingLogo = options.branding?.logoDataUrl || null;
  const showFooter = options.branding?.showFooter !== false;
  const watermarkEnabled = Boolean(options.watermark?.enabled && options.watermark?.text?.trim());
  const watermarkText = (options.watermark?.text || '').trim();
  const watermarkOpacity = options.watermark?.opacity ?? 0.14;
  const timestampStr = options.timestampStr || formatRealTimeTimestamp();

  const totalPages = Math.max(1, Math.ceil(records.length / 8));
  const slots = getProofSheetSlotPositions(filingMarginSide, filingMarginMm);
  const htmlPages: string[] = [];

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  doc.setDocumentProperties({
    title: `${batchName} - Proof Sheet`,
    subject: 'ID Verification & Proof Sheet (8 Cards / Page)',
    author: brandingName || 'ID Studio',
    creator: brandingName || 'ID Studio',
  });

  const marginLeft = filingMarginSide === 'left' ? 22 : 12;
  const marginRight = filingMarginSide === 'left' ? 198 : 188;

  for (let page = 0; page < totalPages; page++) {
    if (page > 0) doc.addPage();
    onProgress?.(page + 1, totalPages);

    const pageRecords = records.slice(page * 8, (page + 1) * 8);

    // 1. Clean, minimal document header (no heavy app branding)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`${batchName} — Proof & Verification Sheet`, marginLeft, 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`${records.length} Cards   |   ${timestampStr}`, marginLeft, 15.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(`Page ${page + 1} of ${totalPages}`, marginRight, 11, { align: 'right' });

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(10, 18, 200, 18);

    // 2. Render & embed 8 CR80 cards (600 DPI)
    const pageHtmlCards: string[] = [];

    for (let slotIdx = 0; slotIdx < slots.length; slotIdx++) {
      const slot = slots[slotIdx];
      const record = pageRecords[slotIdx];
      const globalCardNumber = page * 8 + slotIdx + 1;

      if (record) {
        const cardCanvas = await renderCardToCanvas(nodes, record, {
          widthPx: CR80_WIDTH_600DPI,
          heightPx: CR80_HEIGHT_600DPI,
          cardWidthMm,
          cardHeightMm,
          cardBackground,
          hideGuides: true,
          highlightUnmatched: true,
        });

        const imgData = cardCanvas.toDataURL('image/jpeg', 0.98);
        doc.addImage(imgData, 'JPEG', slot.x, slot.y, slot.width, slot.height, undefined, 'FAST');

        if (showCardBorders) {
          doc.setDrawColor(203, 213, 225);
          doc.setLineWidth(0.15);
          doc.rect(slot.x, slot.y, slot.width, slot.height, 'S');
        }

        const recName = record.name || record.fullName || record.Name || 'Record';
        const recAdm = record.admNo || record.admissionNo || record.adm || record.adm_no || '';
        const captionText = `#${globalCardNumber}  |  ${recName}${recAdm ? `  •  ${recAdm}` : ''}`;

        if (showCaptions) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7);
          doc.setTextColor(51, 65, 85);
          doc.text(captionText, slot.x + slot.width / 2, slot.captionY, { align: 'center' });
        }

        pageHtmlCards.push(`
          <div style="position: absolute; left: ${slot.x}mm; top: ${slot.y}mm; width: ${slot.width}mm; height: ${slot.height}mm; ${showCardBorders ? 'border: 0.15mm solid #cbd5e1;' : ''} box-sizing: border-box; overflow: hidden;">
            <img src="${imgData}" style="width: 100%; height: 100%; object-fit: fill; display: block;" />
          </div>
          ${showCaptions ? `
            <div style="position: absolute; left: ${slot.x}mm; top: ${slot.captionY - 2.5}mm; width: ${slot.width}mm; text-align: center; font-size: 7pt; font-weight: bold; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              ${escapeHtml(captionText)}
            </div>
          ` : ''}
        `);
      } else {
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.2);
        const docAny = doc as any;
        if (typeof docAny.setLineDashPattern === 'function') {
          docAny.setLineDashPattern([1.5, 1.5], 0);
        } else if (typeof docAny.setLineDash === 'function') {
          docAny.setLineDash([1.5, 1.5], 0);
        }
        doc.rect(slot.x, slot.y, slot.width, slot.height, 'S');
        if (typeof docAny.setLineDashPattern === 'function') {
          docAny.setLineDashPattern([], 0);
        } else if (typeof docAny.setLineDash === 'function') {
          docAny.setLineDash([], 0);
        }

        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.setTextColor(203, 213, 225);
        doc.text('— Empty Slot —', slot.x + slot.width / 2, slot.y + slot.height / 2, { align: 'center' });

        pageHtmlCards.push(`
          <div style="position: absolute; left: ${slot.x}mm; top: ${slot.y}mm; width: ${slot.width}mm; height: ${slot.height}mm; border: 0.2mm dashed #e2e8f0; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 7.5pt; color: #cbd5e1; font-style: italic;">
            — Empty Slot —
          </div>
        `);
      }
    }

    // 3. Optional diagonal watermark
    if (watermarkEnabled) {
      drawPdfWatermark(doc, watermarkText, watermarkOpacity);
    }

    // 4. Single small branding footer (tenant logo + business name + real-time timestamp)
    if (showFooter) {
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(10, 284, 200, 284);

      let textStartX = marginLeft;
      if (brandingLogo) {
        try {
          const fmt = brandingLogo.includes('image/jpeg') || brandingLogo.includes('image/jpg') ? 'JPEG' : 'PNG';
          doc.addImage(brandingLogo, fmt, marginLeft, 285.6, 5, 5);
          textStartX = marginLeft + 6.5;
        } catch {
          // Non-blocking fallback if logo format unsupported by jsPDF
        }
      }

      const footerBrandText = brandingName
        ? (brandingTagline ? `${brandingName}  •  ${brandingTagline}` : brandingName)
        : 'Proof Copy';

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(71, 85, 105);
      doc.text(footerBrandText, textStartX, 289.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(148, 163, 184);
      doc.text(`Generated: ${timestampStr}`, marginRight, 289.2, { align: 'right' });
    }

    const htmlFooterBrand = brandingName
      ? (brandingTagline ? `${escapeHtml(brandingName)} • ${escapeHtml(brandingTagline)}` : escapeHtml(brandingName))
      : 'Proof Copy';

    htmlPages.push(`
      <div class="print-page">
        <div style="position: absolute; left: ${marginLeft}mm; top: 8mm; right: ${filingMarginSide === 'left' ? 12 : 22}mm; height: 10mm; display: flex; justify-content: space-between; align-items: flex-start;">
          <div>
            <div style="font-size: 10.5pt; font-weight: bold; color: #1e293b;">${escapeHtml(batchName)} — Proof &amp; Verification Sheet</div>
            <div style="font-size: 8pt; color: #64748b; margin-top: 2px;">${records.length} Cards &nbsp;|&nbsp; ${escapeHtml(timestampStr)}</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 9pt; font-weight: bold; color: #334155;">Page ${page + 1} of ${totalPages}</div>
          </div>
        </div>
        <div style="position: absolute; left: 10mm; right: 10mm; top: 18mm; border-bottom: 0.3mm solid #e2e8f0;"></div>

        ${pageHtmlCards.join('\n')}

        ${watermarkEnabled ? `
          <div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; overflow: hidden;">
            <div style="transform: rotate(-38deg); font-size: ${watermarkText.length > 26 ? '26pt' : '34pt'}; font-weight: 800; color: rgba(51, 65, 85, ${watermarkOpacity}); white-space: nowrap; letter-spacing: 0.06em;">
              ${escapeHtml(watermarkText)}
            </div>
          </div>
        ` : ''}

        ${showFooter ? `
          <div style="position: absolute; left: 10mm; right: 10mm; top: 284mm; border-bottom: 0.2mm solid #e2e8f0;"></div>
          <div style="position: absolute; left: ${marginLeft}mm; right: ${filingMarginSide === 'left' ? 12 : 22}mm; top: 285.5mm; display: flex; justify-content: space-between; align-items: center; font-size: 6.8pt; color: #64748b;">
            <span style="display: inline-flex; align-items: center; gap: 2mm; font-weight: 600;">
              ${brandingLogo ? `<img src="${brandingLogo}" style="width: 4.5mm; height: 4.5mm; object-fit: contain;" />` : ''}
              ${htmlFooterBrand}
            </span>
            <span style="color: #94a3b8;">Generated: ${escapeHtml(timestampStr)}</span>
          </div>
        ` : ''}
      </div>
    `);
  }

  const printHtml = wrapPrintHtml(htmlPages.join('\n'), `${batchName} - Proof Sheet`);
  return { doc, printHtml };
}

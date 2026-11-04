import { jsPDF } from 'jspdf';
import { wrapPrintHtml } from './printDocumentService';
import {
  renderCardToCanvas,
  CR80_WIDTH_600DPI,
  CR80_HEIGHT_600DPI,
  type StudentRecord,
} from './cardRenderer';
import type { DesignNode } from '@/store/useDesignStore';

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

// Standard A4 dimensions in mm
export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;

// Standard CR80 dimensions in mm
export const CR80_WIDTH_MM = 85.6;
export const CR80_HEIGHT_MM = 54.0;

/**
 * Calculates exact slot coordinates for 8 cards in a 2-column x 4-row layout on A4.
 * Accommodates an expanded filing punch margin (e.g. 22mm) on either the left or right side.
 */
export function getProofSheetSlotPositions(
  filingMarginSide: 'left' | 'right' = 'left',
  filingMarginMm: number = 22.0
): CardSlotPosition[] {
  const cardWidth = CR80_WIDTH_MM;
  const cardHeight = CR80_HEIGHT_MM;
  const colGap = 6.0;
  const rowPitch = 62.0; // 54mm card + 4.5mm caption + 3.5mm gap
  const topMargin = 22.0; // Header sits at 8mm - 19mm

  // Total horizontal space consumed by 2 cards and 1 gap: 85.6 + 6 + 85.6 = 177.2 mm
  // If left filing margin = 22mm, right margin = 210 - 22 - 177.2 = 10.8mm
  const col0X =
    filingMarginSide === 'left'
      ? filingMarginMm
      : A4_WIDTH_MM - filingMarginMm - (cardWidth * 2 + colGap);
  const col1X = col0X + cardWidth + colGap;

  const slots: CardSlotPosition[] = [];
  for (let row = 0; row < 4; row++) {
    const y = topMargin + row * rowPitch;
    const captionY = y + cardHeight + 3.2;

    // Col 0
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

    // Col 1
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
 * Generates an ultra-high-resolution multi-page A4 Proof & Filing Sheet PDF (8 cards per page).
 */
export async function generateA4ProofSheetPdf(params: {
  records: StudentRecord[];
  nodes: DesignNode[];
  batchName?: string;
  options: ProofSheetOptions;
  onProgress?: (current: number, total: number) => void;
}): Promise<{ doc: jsPDF; printHtml: string }> {
  const { records, nodes, batchName = 'Batch', options, onProgress } = params;
  const filingMarginSide = options.filingMarginSide || 'left';
  const filingMarginMm = options.filingMarginMm ?? 22.0;
  const showCaptions = options.showCaptions ?? true;
  const showCardBorders = options.showCardBorders ?? true;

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
    title: `WhizPoint ID - Proof Sheet - ${batchName}`,
    subject: 'Student ID Verification & Archival Filing Proof Sheet (8 Cards / Page)',
    author: 'WhizPoint ID',
    creator: 'WhizPoint ID Maker',
  });

  const currentDateStr = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  for (let page = 0; page < totalPages; page++) {
    if (page > 0) doc.addPage();
    onProgress?.(page + 1, totalPages);

    const pageRecords = records.slice(page * 8, (page + 1) * 8);

    // ==========================================
    // 1. PAGE HEADER (Batch Name, Date, Page X of Y)
    // ==========================================
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59); // slate-800
    doc.text('WhizPoint ID • ID Verification & Archival Sheet', filingMarginSide === 'left' ? 22 : 12, 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(
      `Batch: ${batchName}   |   ${records.length} Total Cards   |   Date: ${currentDateStr}`,
      filingMarginSide === 'left' ? 22 : 12,
      15.5
    );

    // Page number (Right aligned)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const pageText = `Page ${page + 1} of ${totalPages}`;
    doc.text(pageText, filingMarginSide === 'left' ? 198 : 188, 11, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`Sheet ${page + 1}/${totalPages}`, filingMarginSide === 'left' ? 198 : 188, 15.5, { align: 'right' });

    // Top Header Divider Line
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.3);
    doc.line(10, 18, 200, 18);

    // ==========================================
    // 2. RENDER & EMBED 8 CR80 CARDS (600 DPI High-Fidelity Rendering)
    // ==========================================
    const pageHtmlCards: string[] = [];

    for (let slotIdx = 0; slotIdx < slots.length; slotIdx++) {
      const slot = slots[slotIdx];
      const record = pageRecords[slotIdx];
      const globalCardNumber = page * 8 + slotIdx + 1;

      if (record) {
        // Ultra-High-Resolution 600 DPI rendering for razor-sharp text and graphics with lossless-level 0.98 JPEG embedding
        const cardCanvas = await renderCardToCanvas(nodes, record, {
          widthPx: CR80_WIDTH_600DPI,
          heightPx: CR80_HEIGHT_600DPI,
          hideGuides: true,
          highlightUnmatched: true,
        });

        const imgData = cardCanvas.toDataURL('image/jpeg', 0.98);
        doc.addImage(
          imgData,
          'JPEG',
          slot.x,
          slot.y,
          slot.width,
          slot.height,
          undefined,
          'FAST'
        );

        // Thin cutting guide border around card
        if (showCardBorders) {
          doc.setDrawColor(203, 213, 225); // slate-300
          doc.setLineWidth(0.15);
          doc.rect(slot.x, slot.y, slot.width, slot.height, 'S');
        }

        // Student Details Caption under card
        const recName = record.name || record.fullName || record.Name || 'Student';
        const recAdm = record.admNo || record.admissionNo || record.adm || record.adm_no || '';
        const captionText = `#${globalCardNumber}  |  ${recName}${recAdm ? `  •  ADM: ${recAdm}` : ''}`;

        if (showCaptions) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7);
          doc.setTextColor(51, 65, 85); // slate-700
          doc.text(captionText, slot.x + slot.width / 2, slot.captionY, { align: 'center' });
        }

        pageHtmlCards.push(`
          <div style="position: absolute; left: ${slot.x}mm; top: ${slot.y}mm; width: ${slot.width}mm; height: ${slot.height}mm; ${showCardBorders ? 'border: 0.15mm solid #cbd5e1;' : ''} box-sizing: border-box; overflow: hidden;">
            <img src="${imgData}" style="width: 100%; height: 100%; object-fit: fill; display: block;" />
          </div>
          ${showCaptions ? `
            <div style="position: absolute; left: ${slot.x}mm; top: ${slot.captionY - 2.5}mm; width: ${slot.width}mm; text-align: center; font-size: 7pt; font-weight: bold; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
              ${escapeHtml(captionText)}
            </div>
          ` : ''}
        `);
      } else {
        // Empty placeholder card slot (on last page if less than 8 records)
        doc.setDrawColor(226, 232, 240); // slate-200
        doc.setLineWidth(0.2);
        // Dashed outline
        const docAny = doc as any;
        if (typeof docAny.setLineDashPattern === 'function') {
          docAny.setLineDashPattern([1.5, 1.5], 0);
        } else if (typeof docAny.setLineDash === 'function') {
          docAny.setLineDash([1.5, 1.5], 0);
        }
        doc.rect(slot.x, slot.y, slot.width, slot.height, 'S');
        // Reset line dash
        if (typeof docAny.setLineDashPattern === 'function') {
          docAny.setLineDashPattern([], 0);
        } else if (typeof docAny.setLineDash === 'function') {
          docAny.setLineDash([], 0);
        }

        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.setTextColor(203, 213, 225);
        doc.text('— Card Slot Empty —', slot.x + slot.width / 2, slot.y + slot.height / 2, {
          align: 'center',
        });

        pageHtmlCards.push(`
          <div style="position: absolute; left: ${slot.x}mm; top: ${slot.y}mm; width: ${slot.width}mm; height: ${slot.height}mm; border: 0.2mm dashed #e2e8f0; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 7.5pt; color: #cbd5e1; font-style: italic; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
            — Card Slot Empty —
          </div>
        `);
      }
    }

    // ==========================================
    // 4. PAGE FOOTER
    // ==========================================
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(10, 284, 200, 284);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text(
      'WhizPoint ID • Production Proof & Archival Sheet • Verified Offline Production',
      filingMarginSide === 'left' ? 22 : 12,
      289
    );
    doc.text('Confidential School Record', filingMarginSide === 'left' ? 198 : 188, 289, {
      align: 'right',
    });

    htmlPages.push(`
      <div class="print-page">
        <!-- Header -->
        <div style="position: absolute; left: ${filingMarginSide === 'left' ? 22 : 12}mm; top: 8mm; right: ${filingMarginSide === 'left' ? 12 : 22}mm; height: 10mm; display: flex; justify-content: space-between; align-items: flex-start; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
          <div>
            <div style="font-size: 10.5pt; font-weight: bold; color: #1e293b;">WhizPoint ID • ID Verification &amp; Archival Sheet</div>
            <div style="font-size: 8pt; color: #64748b; margin-top: 2px;">Batch: ${escapeHtml(batchName)} &nbsp;|&nbsp; ${records.length} Total Cards &nbsp;|&nbsp; Date: ${currentDateStr}</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 9pt; font-weight: bold; color: #334155;">Page ${page + 1} of ${totalPages}</div>
            <div style="font-size: 7.5pt; color: #94a3b8; margin-top: 2px;">Sheet ${page + 1}/${totalPages}</div>
          </div>
        </div>
        <div style="position: absolute; left: 10mm; right: 10mm; top: 18mm; border-bottom: 0.3mm solid #e2e8f0;"></div>

        <!-- Cards -->
        ${pageHtmlCards.join('\n')}

        <!-- Footer -->
        <div style="position: absolute; left: 10mm; right: 10mm; top: 284mm; border-bottom: 0.2mm solid #e2e8f0;"></div>
        <div style="position: absolute; left: ${filingMarginSide === 'left' ? 22 : 12}mm; right: ${filingMarginSide === 'left' ? 12 : 22}mm; top: 286mm; display: flex; justify-content: space-between; font-size: 6.5pt; color: #94a3b8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
          <span>WhizPoint ID • Production Proof &amp; Archival Sheet • Verified Offline Production</span>
          <span>Confidential School Record</span>
        </div>
      </div>
    `);
  }

  const printHtml = wrapPrintHtml(htmlPages.join('\n'), `WhizPoint ID - Proof Sheet - ${batchName}`);
  return { doc, printHtml };
}

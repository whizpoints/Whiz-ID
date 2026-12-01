import { jsPDF } from 'jspdf';
import { gzipSync, gunzipSync, strToU8, strFromU8 } from 'fflate';
import { wrapPrintHtml } from './printDocumentService';
import {
  renderCardToCanvas,
  CR80_WIDTH_600DPI,
  CR80_HEIGHT_600DPI,
  type StudentRecord,
} from './cardRenderer';
import { useDesignStore, createUniqueId, type DesignNode, type CardBackground } from '@/store/useDesignStore';
import { useDataStore } from '@/store/useDataStore';
import brandLogo from '@/assets/logo.png';

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface CalibrationProfile {
  id: string;
  name: string;
  offsetX: number;        // in mm (negative moves left, positive moves right)
  offsetY: number;        // in mm (negative moves up, positive moves down)
  slot2YCorrection: number; // in mm (adjusts bottom card slot independently)
  scaleX: number;         // Width error correction (mm per 100mm)
  scaleY: number;         // Height error correction (mm per 100mm)
  preferredPrinter?: string;
}

export const DEFAULT_CALIBRATION_PROFILE: CalibrationProfile = {
  id: 'default',
  name: 'Standard Epson Tray',
  offsetX: 0,
  offsetY: 0,
  slot2YCorrection: 0,
  scaleX: 0,
  scaleY: 0,
};

/**
 * Serializes a calibration profile into a compact openable .whizcal binary (gzip-compressed JSON).
 */
export function serializeCalibrationFile(profile: CalibrationProfile): Uint8Array {
  const payload = JSON.stringify({
    app: 'WhizPoint ID',
    version: '2.0',
    type: 'calibration',
    exportedAt: new Date().toISOString(),
    profile,
  });
  return gzipSync(strToU8(payload), { level: 6 });
}

/**
 * Parses a .whizcal file (gzip binary or plain JSON) or WP-CAL share code into a CalibrationProfile.
 */
export function parseCalibrationFileInput(raw: string | Uint8Array | ArrayBuffer): CalibrationProfile | null {
  try {
    let text: string;
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (trimmed.startsWith('WP-CAL:')) {
        const b64 = trimmed.slice('WP-CAL:'.length);
        text = decodeURIComponent(escape(atob(b64)));
      } else {
        text = trimmed;
      }
    } else {
      const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
      const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
      text = strFromU8(isGzip ? gunzipSync(bytes) : bytes);
    }
    const parsed = JSON.parse(text);
    const prof = parsed?.profile || (parsed?.name && typeof parsed?.offsetX === 'number' ? parsed : null);
    if (!prof || typeof prof.offsetX !== 'number') return null;
    return {
      id: String(prof.id || createUniqueId('calib')),
      name: String(prof.name || 'Imported Tray Profile'),
      offsetX: Number(prof.offsetX) || 0,
      offsetY: Number(prof.offsetY) || 0,
      slot2YCorrection: Number(prof.slot2YCorrection) || 0,
      scaleX: Number(prof.scaleX) || 0,
      scaleY: Number(prof.scaleY) || 0,
      preferredPrinter: prof.preferredPrinter || undefined,
    };
  } catch {
    return null;
  }
}

// Exact PDF Template Anchors matching original production PDF (A4 portrait: 210mm x 297mm)
// Measured directly from original production template:
// Left Margin = 31.0mm, Top Margin = 9.0mm, Inter-Card Gap = 9.0mm, Slot 2 Top = 72.0mm
export const TRAY_ANCHORS = {
  a4WidthMm: 210,
  a4HeightMm: 297,
  cardWidthMm: 86,
  cardHeightMm: 54,
  interCardGapMm: 9.0,
  slot1BaseX: 31.0,
  slot1BaseY: 9.0,
  // Slot 2 Base = 9.0 + 54 + 9.0 = 72.0 mm
  slot2BaseX: 31.0,
  slot2BaseY: 9.0 + 54 + 9.0, // 72.0 mm
};

/**
 * Computes exact physical card coordinates and dimensions for Slot 1 and Slot 2 on A4
 */
export function getCalibratedCardBounds(profile: CalibrationProfile = DEFAULT_CALIBRATION_PROFILE) {
  // Scaling factors: scaleX/scaleY are error corrections per 100mm.
  // If target is 100mm and printed is (100 - scaleX), multiplier corrects for it.
  const scaleMultiplierX = 1 + (profile.scaleX || 0) / 100;
  const scaleMultiplierY = 1 + (profile.scaleY || 0) / 100;

  const cardWidth = TRAY_ANCHORS.cardWidthMm * scaleMultiplierX;
  const cardHeight = TRAY_ANCHORS.cardHeightMm * scaleMultiplierY;

  const slot1 = {
    x: TRAY_ANCHORS.slot1BaseX + (profile.offsetX || 0),
    y: TRAY_ANCHORS.slot1BaseY + (profile.offsetY || 0),
    width: cardWidth,
    height: cardHeight,
  };

  const slot2 = {
    x: TRAY_ANCHORS.slot2BaseX + (profile.offsetX || 0),
    y: TRAY_ANCHORS.slot2BaseY + (profile.offsetY || 0) + (profile.slot2YCorrection || 0),
    width: cardWidth,
    height: cardHeight,
  };

  return { slot1, slot2 };
}

export interface CalibrationWizardMeasurements {
  measuredSlot1X: number;     // Measured distance from left edge of sheet to Slot 1 left edge (expected 31.0mm)
  measuredSlot1Y: number;     // Measured distance from top edge of sheet to Slot 1 top edge (expected 9.0mm)
  measuredWidth100: number;   // Measured width of the 100mm test square
  measuredHeight100: number;  // Measured height of the 100mm test square
  measuredSlot2Y: number;     // Measured distance from top edge of sheet to Slot 2 top edge (expected 72.0mm)
}

/**
 * Calculates calibration profile values from wizard measurements
 */
export function calculateCalibrationFromWizard(
  measurements: CalibrationWizardMeasurements,
  currentProfile?: Partial<CalibrationProfile>
): CalibrationProfile {
  // Deviation = Expected - Measured
  // If user measured 33.0mm but expected 31.0mm, it printed 2mm too far to the right,
  // so offsetX should be shifted by -2mm.
  const deltaX = TRAY_ANCHORS.slot1BaseX - measurements.measuredSlot1X;
  const deltaY = TRAY_ANCHORS.slot1BaseY - measurements.measuredSlot1Y;

  // Scale error per 100mm
  const scaleX = 100 - measurements.measuredWidth100;
  const scaleY = 100 - measurements.measuredHeight100;

  // Slot 2 independent vertical error
  // Expected Slot 2 Y is 72.0mm.
  // With the calculated deltaY applied, the corrected Slot 2 would be at: 72.0 + deltaY
  // If measured is measuredSlot2Y, the difference is the slot 2 correction
  const expectedSlot2WithDeltaY = TRAY_ANCHORS.slot2BaseY + deltaY;
  const slot2YCorrection = expectedSlot2WithDeltaY - measurements.measuredSlot2Y;

  return {
    id: currentProfile?.id || createUniqueId('calib'),
    name: currentProfile?.name || 'Calibrated Epson Tray',
    offsetX: Number(deltaX.toFixed(2)),
    offsetY: Number(deltaY.toFixed(2)),
    slot2YCorrection: Number(slot2YCorrection.toFixed(2)),
    scaleX: Number(scaleX.toFixed(2)),
    scaleY: Number(scaleY.toFixed(2)),
    preferredPrinter: currentProfile?.preferredPrinter,
  };
}

export interface GenerateCalibrationPageOptions {
  profile?: CalibrationProfile;
  nodes?: DesignNode[];
  cardBackground?: CardBackground;
  cardWidthMm?: number;
  cardHeightMm?: number;
  slot1Record?: StudentRecord | Record<string, any>;
  slot2Record?: StudentRecord | Record<string, any>;
  batchName?: string;
  templateName?: string;
}

/**
 * Generates an A4 PDF Calibration Sheet with actual template cards, data, and precision registration marks
 */
export async function generateCalibrationTestSheetPdf(
  options: GenerateCalibrationPageOptions = {}
): Promise<{ doc: jsPDF; printHtml: string }> {
  let profile = options.profile;
  if (!profile) {
    const { useTrayStore } = await import('@/store/useTrayStore');
    const trayState = useTrayStore.getState();
    profile =
      trayState.profiles.find((p) => p.id === trayState.activeProfileId) ||
      DEFAULT_CALIBRATION_PROFILE;
  }

  const designState = useDesignStore.getState();
  const designNodes =
    options.nodes || (designState.frontNodes.length > 0 ? designState.frontNodes : designState.nodes);
  const designBackground = options.cardBackground || designState.frontBackground;
  const designWidthMm = options.cardWidthMm || designState.cardWidth;
  const designHeightMm = options.cardHeightMm || designState.cardHeight;
  const batchName =
    options.batchName ||
    useDataStore.getState().batches.find((b) => b.id === useDataStore.getState().activeBatchId)?.name ||
    'Standard Batch';
  const templateName = options.templateName || designState.templateName || 'CR80 ID Card Template';

  const dataRows = useDataStore.getState().rows.filter((r) => r.status !== 'failed');
  const slot1Record = options.slot1Record || dataRows[0] || {
    id: 'sample_slot1',
    name: 'JOHNSON MWANGI',
    adm_no: 'ADM-2026-001',
    admNo: 'ADM-2026-001',
    department: 'COMPUTER SCIENCE',
    dept: 'COMP SCIENCE',
    position: 'STUDENT',
    role: 'STUDENT',
    phone: '+254 712 345 678',
    status: 'valid',
  };

  const slot2Record = options.slot2Record || dataRows[1] || {
    id: 'sample_slot2',
    name: 'MARY WANJIKU',
    adm_no: 'ADM-2026-002',
    admNo: 'ADM-2026-002',
    department: 'BUSINESS ADMINISTRATION',
    dept: 'BUSINESS',
    position: 'STUDENT',
    role: 'STUDENT',
    phone: '+254 723 456 789',
    status: 'valid',
  };

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  doc.setDocumentProperties({
    title: `WhizPoint ID - Calibration Sheet (${profile.name})`,
    subject: 'Epson Tray Calibration & Registration Sheet',
    author: 'WhizPoint ID',
    creator: 'WhizPoint ID Maker',
  });

  const a4W = TRAY_ANCHORS.a4WidthMm; // 210
  const a4H = TRAY_ANCHORS.a4HeightMm; // 297

  const { slot1, slot2 } = getCalibratedCardBounds(profile);

  // Outer border reference
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.rect(6, 6, a4W - 12, a4H - 12);

  // Helper for drawing millimeter rulers along card edges
  const drawCardRulers = (x: number, y: number, w: number, h: number) => {
    // Top Edge Ruler
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.25);
    doc.line(x, y - 1, x + w, y - 1);
    for (let mm = 0; mm <= 86; mm += 2) {
      const rx = x + (mm / 86) * w;
      const is10 = mm % 10 === 0;
      const tickH = is10 ? 2.5 : mm % 5 === 0 ? 1.8 : 1.0;
      doc.line(rx, y - 1, rx, y - 1 - tickH);
      if (is10) {
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(5.5);
        doc.setTextColor(100, 116, 139);
        doc.text(`${mm}`, rx, y - 4, { align: 'center' });
      }
    }

    // Left Edge Ruler
    doc.line(x - 1, y, x - 1, y + h);
    for (let mm = 0; mm <= 54; mm += 2) {
      const ry = y + (mm / 54) * h;
      const is10 = mm % 10 === 0;
      const tickW = is10 ? 2.5 : mm % 5 === 0 ? 1.8 : 1.0;
      doc.line(x - 1, ry, x - 1 - tickW, ry);
      if (is10) {
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(5.5);
        doc.setTextColor(100, 116, 139);
        doc.text(`${mm}`, x - 4.5, ry + 1.5, { align: 'right' });
      }
    }

    // Corner crop / registration crosshairs
    const arm = 3.5;
    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(0.35);

    // Top-Left corner
    doc.line(x - arm, y, x + arm, y);
    doc.line(x, y - arm, x, y + arm);

    // Top-Right corner
    doc.line(x + w - arm, y, x + w + arm, y);
    doc.line(x + w, y - arm, x + w, y + arm);

    // Bottom-Left corner
    doc.line(x - arm, y + h, x + arm, y + h);
    doc.line(x, y + h - arm, x, y + h + arm);

    // Bottom-Right corner
    doc.line(x + w - arm, y + h, x + w + arm, y + h);
    doc.line(x + w, y + h - arm, x + w, y + h + arm);

    // Center Crosshair target
    const cx = x + w / 2;
    const cy = y + h / 2;
    doc.setDrawColor(220, 38, 38);
    doc.setLineWidth(0.2);
    doc.line(cx - 3, cy, cx + 3, cy);
    doc.line(cx, cy - 3, cx, cy + 3);
  };

/**
 * Renders an executive, photorealistic 300 DPI ID card canvas for calibration sheet test prints.
 * Used when no custom template is currently loaded in the studio, ensuring the printed
 * test sheet contains rich school/institution data, avatar portrait, barcodes, and security marks.
 */
function renderExecutiveSampleCard(
  type: 'student' | 'staff',
  record: Record<string, any>
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1016;
  canvas.height = 638;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // 1. Card Surface with Rounded Corners & Security Guilloche Pattern
  ctx.save();
  ctx.beginPath();
  const radius = 34; // standard CR80 ~3mm corner radius
  ctx.roundRect(0, 0, 1016, 638, radius);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.clip();

  // Subtle security diagonal pattern
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 1.5;
  for (let i = -638; i < 1016 + 638; i += 28) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 380, 638);
    ctx.stroke();
  }

  // 2. Header Banner
  const isStudent = type === 'student';
  const headerGrad = ctx.createLinearGradient(0, 0, 1016, 0);
  if (isStudent) {
    headerGrad.addColorStop(0, '#0f244a');
    headerGrad.addColorStop(0.5, '#1e3a8a');
    headerGrad.addColorStop(1, '#172554');
  } else {
    headerGrad.addColorStop(0, '#064e3b');
    headerGrad.addColorStop(0.5, '#047857');
    headerGrad.addColorStop(1, '#022c22');
  }
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, 1016, 138);

  // Gold accent bottom stripe
  ctx.fillStyle = isStudent ? '#f59e0b' : '#10b981';
  ctx.fillRect(0, 134, 1016, 6);

  // Institution Crest / Emblem on Left
  ctx.save();
  ctx.beginPath();
  ctx.arc(78, 68, 42, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = isStudent ? '#f59e0b' : '#10b981';
  ctx.stroke();

  ctx.fillStyle = isStudent ? '#1e3a8a' : '#047857';
  ctx.beginPath();
  ctx.arc(78, 68, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WP', 78, 68);
  ctx.restore();

  // Institution Typography
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
  ctx.fillText(
    isStudent ? 'WHIZPOINT COMPREHENSIVE SCHOOL' : 'WHIZPOINT TECHNICAL INSTITUTE',
    140,
    58
  );

  ctx.fillStyle = isStudent ? '#fbbf24' : '#6ee7b7';
  ctx.font = 'bold 19px "Segoe UI", Arial, sans-serif';
  ctx.fillText(
    isStudent ? 'OFFICIAL STUDENT IDENTIFICATION CARD' : 'FACULTY & STAFF IDENTIFICATION CARD',
    140,
    92
  );

  // Academic Year Badge on Right
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.roundRect(840, 42, 145, 46, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('2026 / 2027', 912, 71);

  // 3. Photo Frame (Left Column)
  const px = 50;
  const py = 165;
  const pw = 240;
  const ph = 295;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 16);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = isStudent ? '#1e3a8a' : '#047857';
  ctx.stroke();
  ctx.clip();

  // Photo Gradient Background
  const photoGrad = ctx.createLinearGradient(px, py, px, py + ph);
  photoGrad.addColorStop(0, '#e0f2fe');
  photoGrad.addColorStop(1, '#bae6fd');
  ctx.fillStyle = photoGrad;
  ctx.fillRect(px, py, pw, ph);

  // Realistic Portrait Silhouette
  ctx.fillStyle = '#fcd34d';
  ctx.beginPath();
  ctx.arc(px + pw / 2, py + 115, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(px + pw / 2, py + 92, 48, Math.PI * 0.8, Math.PI * 2.2);
  ctx.fill();

  ctx.fillStyle = '#fcd34d';
  ctx.fillRect(px + pw / 2 - 16, py + 160, 32, 35);

  ctx.fillStyle = isStudent ? '#1e3a8a' : '#064e3b';
  ctx.beginPath();
  ctx.ellipse(px + pw / 2, py + 250, 95, 70, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(px + pw / 2 - 24, py + 185);
  ctx.lineTo(px + pw / 2, py + 235);
  ctx.lineTo(px + pw / 2 + 24, py + 185);
  ctx.fill();

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(px + pw / 2 - 8, py + 195);
  ctx.lineTo(px + pw / 2 + 8, py + 195);
  ctx.lineTo(px + pw / 2 + 5, py + 260);
  ctx.lineTo(px + pw / 2 - 5, py + 260);
  ctx.fill();
  ctx.restore();

  // Photo Category Badge Pill
  ctx.fillStyle = isStudent ? '#1e3a8a' : '#047857';
  ctx.beginPath();
  ctx.roundRect(px + 25, py + ph + 10, pw - 50, 34, 17);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isStudent ? 'STUDENT' : 'STAFF / FACULTY', px + pw / 2, py + ph + 33);

  // 4. Data Fields (Right Area)
  const tx = 325;
  const ty = 172;

  // Name Header
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 32px "Segoe UI", Arial, sans-serif';
  ctx.fillText(record.name || (isStudent ? 'JOHNSON MWANGI KARIUKI' : "MARY WANJIKU NDUNG'U"), tx, ty + 24);

  // Sub-badge under Name
  ctx.fillStyle = '#475569';
  ctx.font = '600 19px "Segoe UI", Arial, sans-serif';
  ctx.fillText(isStudent ? 'CLASS OF 2026 — SCIENCE DEPT' : 'HEAD OF ICT & APPLIED SCIENCE', tx, ty + 54);

  // Horizontal divider
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tx, ty + 66);
  ctx.lineTo(970, ty + 66);
  ctx.stroke();

  // Field Rows
  const fields = isStudent
    ? [
        { label: 'ADMISSION NO:', val: record.adm_no || record.admNo || 'ADM-2026/0842' },
        { label: 'CLASS / STREAM:', val: record.department || 'FORM 4 — SCIENCE EAST' },
        { label: 'DATE OF BIRTH:', val: record.dob || '14 MAR 2008' },
        { label: 'EMERGENCY TEL:', val: record.phone || '+254 712 345 678' },
        { label: 'BLOOD GROUP:', val: record.blood || 'O+ POSITIVE' },
      ]
    : [
        { label: 'STAFF REG NO:', val: record.adm_no || record.admNo || 'STF-2026/014' },
        { label: 'FACULTY / DEPT:', val: record.department || 'COMPUTER SCIENCE & IT' },
        { label: 'DESIGNATION:', val: record.position || 'SENIOR LECTURER' },
        { label: 'DIRECT PHONE:', val: record.phone || '+254 723 456 789' },
        { label: 'EMPLOYEE STATUS:', val: 'ACTIVE / FULL TIME' },
      ];

  let fy = ty + 95;
  fields.forEach((f) => {
    ctx.font = 'bold 17px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(f.label, tx, fy);

    ctx.font = 'bold 19px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.fillText(f.val, tx + 185, fy);

    fy += 31;
  });

  // 5. Card Bottom: Barcode & Authorized Signature
  const bx = 325;
  const by = 472;
  const bw = 380;
  const bh = 54;

  ctx.fillStyle = '#000000';
  const barPattern = [3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 1, 4, 2, 3, 1, 2, 4, 1, 3, 2, 1, 4, 1, 3, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1, 4, 3, 1, 2, 4, 1];
  let curX = bx;
  let barIdx = 0;
  while (curX < bx + bw) {
    const w = barPattern[barIdx % barPattern.length] * 2.2;
    if (barIdx % 2 === 0) {
      ctx.fillRect(curX, by, w, bh);
    }
    curX += w + 2.5;
    barIdx++;
  }

  // Human readable text below barcode
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    isStudent ? '*WP-ID-20260842-KE*' : '*WP-STF-2026014-KE*',
    bx + bw / 2,
    by + bh + 18
  );

  // Authorized Signature & Stamp
  const sx = 760;
  const sy = 472;

  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(sx + 20, sy + 35);
  ctx.bezierCurveTo(sx + 40, sy + 5, sx + 60, sy + 45, sx + 80, sy + 20);
  ctx.bezierCurveTo(sx + 100, sy + 40, sx + 130, sy + 15, sx + 160, sy + 30);
  ctx.stroke();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy + 48);
  ctx.lineTo(sx + 190, sy + 48);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AUTHORIZED SIGNATURE', sx + 95, sy + 64);

  // Official Stamp Circle
  ctx.save();
  ctx.strokeStyle = isStudent ? '#dc2626' : '#2563eb';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx + 95, sy + 24, 32, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = isStudent ? '#dc2626' : '#2563eb';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OFFICIAL SEAL', sx + 95, sy + 21);
  ctx.fillText('VERIFIED', sx + 95, sy + 32);
  ctx.restore();

  // Microtext security band along bottom border
  ctx.fillStyle = '#94a3b8';
  ctx.font = '9px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    'WHIZPOINT ID STUDIO SECURE AUTHENTICATION SYSTEM — OFFICIAL CREDENTIAL CARD — VALID UNTIL DEC 2028',
    508,
    625
  );

  // Card Outer Stroke Border
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(1, 1, 1014, 636, radius);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  return canvas;
}

  // 1. Render Slot 1 Card (Template + Record, or Executive Sample Student Card)
  let card1DataUrl: string | null = null;
  if (designNodes.length > 0) {
    try {
      const canvas1 = await renderCardToCanvas(designNodes, slot1Record, {
        widthPx: CR80_WIDTH_600DPI,
        heightPx: CR80_HEIGHT_600DPI,
        cardWidthMm: designWidthMm,
        cardHeightMm: designHeightMm,
        cardBackground: designBackground,
        hideGuides: true,
        highlightUnmatched: false,
      });
      card1DataUrl = canvas1.toDataURL('image/jpeg', 0.98);
    } catch (e) {
      console.warn('Slot 1 template render failed in calibration, using executive card', e);
    }
  }

  if (!card1DataUrl) {
    const fallbackCanvas1 = renderExecutiveSampleCard('student', slot1Record);
    card1DataUrl = fallbackCanvas1.toDataURL('image/jpeg', 0.98);
  }

  doc.addImage(card1DataUrl, 'JPEG', slot1.x, slot1.y, slot1.width, slot1.height, undefined, 'FAST');

  // Draw Slot 1 Registration & Boundaries
  drawCardRulers(slot1.x, slot1.y, slot1.width, slot1.height);
  doc.setDrawColor(220, 38, 38);
  doc.setLineDashPattern([1.5, 1.5], 0);
  doc.setLineWidth(0.3);
  doc.roundedRect(slot1.x, slot1.y, slot1.width, slot1.height, 2.5, 2.5, 'S');
  doc.setLineDashPattern([], 0);

  // Slot 1 Header Label (placed inside open margin when Slot 1 sits near top edge)
  const slot1LabelY = slot1.y >= 16 ? slot1.y - 7 : Math.max(3.5, slot1.y - 5.5);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`SLOT 1 (${slot1.x.toFixed(1)}, ${slot1.y.toFixed(1)}mm)`, slot1.x, slot1LabelY);

  // 2. Render Slot 2 Card (Template + Record, or Executive Sample Staff Card)
  let card2DataUrl: string | null = null;
  if (designNodes.length > 0) {
    try {
      const canvas2 = await renderCardToCanvas(designNodes, slot2Record, {
        widthPx: CR80_WIDTH_600DPI,
        heightPx: CR80_HEIGHT_600DPI,
        cardWidthMm: designWidthMm,
        cardHeightMm: designHeightMm,
        cardBackground: designBackground,
        hideGuides: true,
        highlightUnmatched: false,
      });
      card2DataUrl = canvas2.toDataURL('image/jpeg', 0.98);
    } catch (e) {
      console.warn('Slot 2 template render failed in calibration, using executive card', e);
    }
  }

  if (!card2DataUrl) {
    const fallbackCanvas2 = renderExecutiveSampleCard('staff', slot2Record);
    card2DataUrl = fallbackCanvas2.toDataURL('image/jpeg', 0.98);
  }

  doc.addImage(card2DataUrl, 'JPEG', slot2.x, slot2.y, slot2.width, slot2.height, undefined, 'FAST');

  // Draw Slot 2 Registration & Boundaries
  drawCardRulers(slot2.x, slot2.y, slot2.width, slot2.height);
  doc.setDrawColor(220, 38, 38);
  doc.setLineDashPattern([1.5, 1.5], 0);
  doc.setLineWidth(0.3);
  doc.roundedRect(slot2.x, slot2.y, slot2.width, slot2.height, 2.5, 2.5, 'S');
  doc.setLineDashPattern([], 0);

  // Slot 2 Footer Label (placed below Slot 2 to keep the 8.5mm inter-card gap uncluttered)
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('TRAY SLOT 2 — BOTTOM CARD', slot2.x, slot2.y + slot2.height + 6);
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Anchor: (${slot2.x.toFixed(1)}mm, ${slot2.y.toFixed(1)}mm)  |  Correction: ${profile.slot2YCorrection >= 0 ? '+' : ''}${profile.slot2YCorrection.toFixed(1)} mm`, slot2.x, slot2.y + slot2.height + 9.5);

  // 3. Right Column: Metadata, Offsets, 100mm Precision Gauge, and Instructions
  const rcX = 126;
  const rcW = 74;

  // Header Box
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(rcX, 10, rcW, 46, 3, 3, 'FD');

  // Embed WhizPoint logo badge
  let logoDrawn = false;
  try {
    const logoImg = new Image();
    logoImg.crossOrigin = 'anonymous';
    logoImg.src = brandLogo;
    await new Promise<void>((resolve) => {
      logoImg.onload = () => resolve();
      logoImg.onerror = () => resolve();
      setTimeout(resolve, 300); // 300ms timeout
    });
    if (logoImg.complete && logoImg.naturalWidth > 0) {
      doc.addImage(logoImg, 'PNG', rcX + rcW - 17, 13, 12, 12);
      logoDrawn = true;
    }
  } catch {
    // Non-blocking fallback
  }

  // Vector Brand Crest fallback if image didn't render
  if (!logoDrawn) {
    doc.setFillColor(15, 36, 74);
    doc.roundedRect(rcX + rcW - 17, 13, 12, 12, 2, 2, 'F');
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(255, 255, 255);
    doc.text('WP', rcX + rcW - 11, 21, { align: 'center' });
  }

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('WhizPoint ID Studio', rcX + 5, 18);

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(37, 99, 235);
  doc.text('Epson Tray Hardware Calibration', rcX + 5, 24);

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Profile: ${profile.name}`, rcX + 5, 31);
  doc.text(`Template: ${templateName.slice(0, 28)}`, rcX + 5, 36);
  doc.text(`Batch: ${batchName.slice(0, 28)}`, rcX + 5, 41);
  doc.text(`Date: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`, rcX + 5, 46);

  // Calibration Settings Box
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(rcX, 60, rcW, 58, 3, 3, 'FD');

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('CALIBRATION SETTINGS', rcX + 5, 67);

  const drawParamRow = (label: string, val: string, yPos: number) => {
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, rcX + 5, yPos);
    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(val, rcX + rcW - 5, yPos, { align: 'right' });
  };

  drawParamRow('Offset X (Left/Right):', `${profile.offsetX >= 0 ? '+' : ''}${profile.offsetX.toFixed(1)} mm`, 75);
  drawParamRow('Offset Y (Up/Down):', `${profile.offsetY >= 0 ? '+' : ''}${profile.offsetY.toFixed(1)} mm`, 83);
  drawParamRow('Slot 2 Y Correction:', `${profile.slot2YCorrection >= 0 ? '+' : ''}${profile.slot2YCorrection.toFixed(1)} mm`, 91);
  drawParamRow('Scale X (Width Error):', `${profile.scaleX >= 0 ? '+' : ''}${profile.scaleX.toFixed(1)} mm/100`, 99);
  drawParamRow('Scale Y (Height Error):', `${profile.scaleY >= 0 ? '+' : ''}${profile.scaleY.toFixed(1)} mm/100`, 107);

  // 100mm Precision Calibration Gauge
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(rcX, 122, rcW, 114, 3, 3, 'FD');

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('100mm PRECISION GAUGE', rcX + 5, 129);

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Measure exact height with ruler for Wizard', rcX + 5, 133);

  // Vertical 100mm scale
  const gaugeX = rcX + 22;
  const gaugeY = 136;
  const gaugeH = 100; // Exact 100.0mm

  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(0.4);
  doc.line(gaugeX, gaugeY, gaugeX, gaugeY + gaugeH);

  for (let mm = 0; mm <= 100; mm++) {
    const is10 = mm % 10 === 0;
    const is5 = mm % 5 === 0;
    const len = is10 ? 5 : is5 ? 3.5 : 2;
    const gy = gaugeY + mm;

    doc.setDrawColor(is10 ? 15 : is5 ? 100 : 180);
    doc.setLineWidth(is10 ? 0.35 : 0.2);
    doc.line(gaugeX, gy, gaugeX + len, gy);

    if (is10) {
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(30, 41, 59);
      doc.text(`${mm}mm`, gaugeX + len + 2, gy + 1.5);
    }
  }

  // Instructions Box (Bottom)
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(rcX, 240, rcW, 48, 3, 3, 'FD');

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(30, 41, 59);
  doc.text('CALIBRATION INSTRUCTIONS', rcX + 5, 246);

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text('1. Print sheet on A4 paper at 100% scale.', rcX + 5, 252);
  doc.text('   (Disable "Fit to Page" in print dialog)', rcX + 5, 256);
  doc.text('2. Align Epson DVD tray over printed cards.', rcX + 5, 261);
  doc.text('   Check if cards match tray card slots.', rcX + 5, 265);
  doc.text('3. If shifted, measure mm with edge rulers.', rcX + 5, 270);
  doc.text('4. Use the Wizard to calculate corrections,', rcX + 5, 275);
  doc.text('   or enter Offsets directly in Print Setup.', rcX + 5, 279);

  // Generate high-fidelity SVG/HTML representation for direct physical printing without blank pages
  const svgRulers = (x: number, y: number, w: number, h: number) => {
    let lines = '';
    // Top Edge Ruler
    lines += `<line x1="${x}" y1="${y - 1}" x2="${x + w}" y2="${y - 1}" stroke="#64748b" stroke-width="0.25" />`;
    for (let mm = 0; mm <= 86; mm += 2) {
      const rx = x + (mm / 86) * w;
      const is10 = mm % 10 === 0;
      const tickH = is10 ? 2.5 : mm % 5 === 0 ? 1.8 : 1.0;
      lines += `<line x1="${rx}" y1="${y - 1}" x2="${rx}" y2="${y - 1 - tickH}" stroke="#64748b" stroke-width="0.25" />`;
      if (is10) {
        lines += `<text x="${rx}" y="${y - 4}" font-family="Helvetica, Arial, sans-serif" font-size="2" text-anchor="middle" fill="#64748b">${mm}</text>`;
      }
    }
    // Left Edge Ruler
    lines += `<line x1="${x - 1}" y1="${y}" x2="${x - 1}" y2="${y + h}" stroke="#64748b" stroke-width="0.25" />`;
    for (let mm = 0; mm <= 54; mm += 2) {
      const ry = y + (mm / 54) * h;
      const is10 = mm % 10 === 0;
      const tickW = is10 ? 2.5 : mm % 5 === 0 ? 1.8 : 1.0;
      lines += `<line x1="${x - 1}" y1="${ry}" x2="${x - 1 - tickW}" y2="${ry}" stroke="#64748b" stroke-width="0.25" />`;
      if (is10) {
        lines += `<text x="${x - 4.5}" y="${ry + 0.8}" font-family="Helvetica, Arial, sans-serif" font-size="2" text-anchor="end" fill="#64748b">${mm}</text>`;
      }
    }
    // Corner crosshairs
    const arm = 3.5;
    lines += `
      <line x1="${x - arm}" y1="${y}" x2="${x + arm}" y2="${y}" stroke="#2563eb" stroke-width="0.35" />
      <line x1="${x}" y1="${y - arm}" x2="${x}" y2="${y + arm}" stroke="#2563eb" stroke-width="0.35" />
      <line x1="${x + w - arm}" y1="${y}" x2="${x + w + arm}" y2="${y}" stroke="#2563eb" stroke-width="0.35" />
      <line x1="${x + w}" y1="${y - arm}" x2="${x + w}" y2="${y + arm}" stroke="#2563eb" stroke-width="0.35" />
      <line x1="${x - arm}" y1="${y + h}" x2="${x + arm}" y2="${y + h}" stroke="#2563eb" stroke-width="0.35" />
      <line x1="${x}" y1="${y + h - arm}" x2="${x}" y2="${y + h + arm}" stroke="#2563eb" stroke-width="0.35" />
      <line x1="${x + w - arm}" y1="${y + h}" x2="${x + w + arm}" y2="${y + h}" stroke="#2563eb" stroke-width="0.35" />
      <line x1="${x + w}" y1="${y + h - arm}" x2="${x + w}" y2="${y + h + arm}" stroke="#2563eb" stroke-width="0.35" />
    `;
    // Center target
    const cx = x + w / 2;
    const cy = y + h / 2;
    lines += `
      <line x1="${cx - 3}" y1="${cy}" x2="${cx + 3}" y2="${cy}" stroke="#dc2626" stroke-width="0.2" />
      <line x1="${cx}" y1="${cy - 3}" x2="${cx}" y2="${cy + 3}" stroke="#dc2626" stroke-width="0.2" />
    `;
    return lines;
  };

  let gaugeTicks = '';
  for (let mm = 0; mm <= 100; mm++) {
    const is10 = mm % 10 === 0;
    const is5 = mm % 5 === 0;
    const len = is10 ? 5 : is5 ? 3.5 : 2;
    const gy = gaugeY + mm;
    const stroke = is10 ? '#0f172a' : is5 ? '#64748b' : '#cbd5e1';
    const strokeW = is10 ? 0.35 : 0.2;
    gaugeTicks += `<line x1="${gaugeX}" y1="${gy}" x2="${gaugeX + len}" y2="${gy}" stroke="${stroke}" stroke-width="${strokeW}" />`;
    if (is10) {
      gaugeTicks += `<text x="${gaugeX + len + 2}" y="${gy + 0.8}" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.4" fill="#1e293b">${mm}mm</text>`;
    }
  }

  const currentDate = `${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

  const calibrationSvg = `
    <svg width="210mm" height="297mm" viewBox="0 0 210 297" xmlns="http://www.w3.org/2000/svg" style="width: 210mm; height: 297mm; display: block;">
      <!-- Outer Border -->
      <rect x="6" y="6" width="${a4W - 12}" height="${a4H - 12}" fill="none" stroke="#e2e8f0" stroke-width="0.3" />

      <!-- Slot 1 -->
      <text x="${slot1.x}" y="${slot1.y >= 16 ? slot1.y - 7 : Math.max(3.5, slot1.y - 5.5)}" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.6" fill="#1e293b">SLOT 1 (${slot1.x.toFixed(1)}, ${slot1.y.toFixed(1)}mm)</text>
      <image href="${card1DataUrl}" x="${slot1.x}" y="${slot1.y}" width="${slot1.width}" height="${slot1.height}" preserveAspectRatio="none" />
      <rect x="${slot1.x}" y="${slot1.y}" width="${slot1.width}" height="${slot1.height}" rx="2.5" ry="2.5" fill="none" stroke="#dc2626" stroke-width="0.3" stroke-dasharray="1.5,1.5" />
      ${svgRulers(slot1.x, slot1.y, slot1.width, slot1.height)}

      <!-- Slot 2 -->
      <image href="${card2DataUrl}" x="${slot2.x}" y="${slot2.y}" width="${slot2.width}" height="${slot2.height}" preserveAspectRatio="none" />
      <rect x="${slot2.x}" y="${slot2.y}" width="${slot2.width}" height="${slot2.height}" rx="2.5" ry="2.5" fill="none" stroke="#dc2626" stroke-width="0.3" stroke-dasharray="1.5,1.5" />
      ${svgRulers(slot2.x, slot2.y, slot2.width, slot2.height)}
      <text x="${slot2.x}" y="${slot2.y + slot2.height + 6}" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.8" fill="#1e293b">TRAY SLOT 2 — BOTTOM CARD</text>
      <text x="${slot2.x}" y="${slot2.y + slot2.height + 9.5}" font-family="Helvetica, Arial, sans-serif" font-size="2.3" fill="#64748b">Anchor: (${slot2.x.toFixed(1)}mm, ${slot2.y.toFixed(1)}mm)  |  Correction: ${profile.slot2YCorrection >= 0 ? '+' : ''}${profile.slot2YCorrection.toFixed(1)} mm</text>

      <!-- Right Column: Header Box -->
      <rect x="${rcX}" y="10" width="${rcW}" height="46" rx="3" ry="3" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.3" />
      <rect x="${rcX + rcW - 17}" y="13" width="12" height="12" rx="2" ry="2" fill="#0f244a" />
      <text x="${rcX + rcW - 11}" y="21" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.5" fill="#ffffff" text-anchor="middle">WP</text>
      <text x="${rcX + 5}" y="18" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="3.8" fill="#0f172a">WhizPoint ID Studio</text>
      <text x="${rcX + 5}" y="24" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="3.0" fill="#2563eb">Epson Tray Hardware Calibration</text>
      <text x="${rcX + 5}" y="31" font-family="Helvetica, Arial, sans-serif" font-size="2.6" fill="#475569">Profile: ${escapeXml(profile.name)}</text>
      <text x="${rcX + 5}" y="36" font-family="Helvetica, Arial, sans-serif" font-size="2.6" fill="#475569">Template: ${escapeXml(templateName.slice(0, 28))}</text>
      <text x="${rcX + 5}" y="41" font-family="Helvetica, Arial, sans-serif" font-size="2.6" fill="#475569">Batch: ${escapeXml(batchName.slice(0, 28))}</text>
      <text x="${rcX + 5}" y="46" font-family="Helvetica, Arial, sans-serif" font-size="2.6" fill="#475569">Date: ${escapeXml(currentDate)}</text>

      <!-- Right Column: Settings Box -->
      <rect x="${rcX}" y="60" width="${rcW}" height="58" rx="3" ry="3" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.3" />
      <text x="${rcX + 5}" y="67" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.8" fill="#1e293b">CALIBRATION SETTINGS</text>
      <text x="${rcX + 5}" y="75" font-family="Helvetica, Arial, sans-serif" font-size="2.6" fill="#64748b">Offset X (Left/Right):</text>
      <text x="${rcX + rcW - 5}" y="75" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.6" fill="#0f172a" text-anchor="end">${profile.offsetX >= 0 ? '+' : ''}${profile.offsetX.toFixed(1)} mm</text>
      <text x="${rcX + 5}" y="83" font-family="Helvetica, Arial, sans-serif" font-size="2.6" fill="#64748b">Offset Y (Up/Down):</text>
      <text x="${rcX + rcW - 5}" y="83" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.6" fill="#0f172a" text-anchor="end">${profile.offsetY >= 0 ? '+' : ''}${profile.offsetY.toFixed(1)} mm</text>
      <text x="${rcX + 5}" y="91" font-family="Helvetica, Arial, sans-serif" font-size="2.6" fill="#64748b">Slot 2 Y Correction:</text>
      <text x="${rcX + rcW - 5}" y="91" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.6" fill="#0f172a" text-anchor="end">${profile.slot2YCorrection >= 0 ? '+' : ''}${profile.slot2YCorrection.toFixed(1)} mm</text>
      <text x="${rcX + 5}" y="99" font-family="Helvetica, Arial, sans-serif" font-size="2.6" fill="#64748b">Scale X (Width Error):</text>
      <text x="${rcX + rcW - 5}" y="99" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.6" fill="#0f172a" text-anchor="end">${profile.scaleX >= 0 ? '+' : ''}${profile.scaleX.toFixed(1)} mm/100</text>
      <text x="${rcX + 5}" y="107" font-family="Helvetica, Arial, sans-serif" font-size="2.6" fill="#64748b">Scale Y (Height Error):</text>
      <text x="${rcX + rcW - 5}" y="107" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.6" fill="#0f172a" text-anchor="end">${profile.scaleY >= 0 ? '+' : ''}${profile.scaleY.toFixed(1)} mm/100</text>

      <!-- Right Column: 100mm Precision Gauge -->
      <rect x="${rcX}" y="122" width="${rcW}" height="114" rx="3" ry="3" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.3" />
      <text x="${rcX + 5}" y="129" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.8" fill="#1e293b">100mm PRECISION GAUGE</text>
      <text x="${rcX + 5}" y="133" font-family="Helvetica, Arial, sans-serif" font-size="2.3" fill="#64748b">Measure exact height with ruler for Wizard</text>
      <line x1="${gaugeX}" y1="${gaugeY}" x2="${gaugeX}" y2="${gaugeY + 100}" stroke="#2563eb" stroke-width="0.4" />
      ${gaugeTicks}

      <!-- Right Column: Instructions Box -->
      <rect x="${rcX}" y="240" width="${rcW}" height="48" rx="3" ry="3" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.3" />
      <text x="${rcX + 5}" y="246" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="2.6" fill="#1e293b">CALIBRATION INSTRUCTIONS</text>
      <text x="${rcX + 5}" y="252" font-family="Helvetica, Arial, sans-serif" font-size="2.3" fill="#475569">1. Print sheet on A4 paper at 100% scale.</text>
      <text x="${rcX + 5}" y="256" font-family="Helvetica, Arial, sans-serif" font-size="2.3" fill="#475569">   (Disable "Fit to Page" in print dialog)</text>
      <text x="${rcX + 5}" y="261" font-family="Helvetica, Arial, sans-serif" font-size="2.3" fill="#475569">2. Align Epson DVD tray over printed cards.</text>
      <text x="${rcX + 5}" y="265" font-family="Helvetica, Arial, sans-serif" font-size="2.3" fill="#475569">   Check if cards match tray card slots.</text>
      <text x="${rcX + 5}" y="270" font-family="Helvetica, Arial, sans-serif" font-size="2.3" fill="#475569">3. If shifted, measure mm with edge rulers.</text>
      <text x="${rcX + 5}" y="275" font-family="Helvetica, Arial, sans-serif" font-size="2.3" fill="#475569">4. Use the Wizard to calculate corrections,</text>
      <text x="${rcX + 5}" y="279" font-family="Helvetica, Arial, sans-serif" font-size="2.3" fill="#475569">   or enter Offsets directly in Print Setup.</text>
    </svg>
  `;

  const printHtml = wrapPrintHtml(
    `<div class="print-page">${calibrationSvg}</div>`,
    `WhizPoint ID - Calibration Sheet (${escapeXml(profile.name)})`
  );

  return { doc, printHtml };
}

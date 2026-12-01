import { interpolateText, type StudentRecord } from './cardRenderer';

/**
 * Pure-offline Code 128 (Set B) & QR Code (Byte Mode, ECC Level M) generator
 * Renders razor-sharp vector modules onto HTML5 2D Canvas at any DPI.
 */

// Code 128 patterns (107 patterns: 0..105 + Stop 106)
// Each entry encodes widths of [bar, space, bar, space, bar, space] (6 elements; stop has 7)
const CODE128_PATTERNS: number[][] = [
  [2, 1, 2, 2, 2, 2], [2, 2, 2, 1, 2, 2], [2, 2, 2, 2, 2, 1], [1, 2, 1, 2, 2, 3], [1, 2, 1, 3, 2, 2],
  [1, 3, 1, 2, 2, 2], [1, 2, 2, 2, 1, 3], [1, 2, 2, 3, 1, 2], [1, 3, 2, 2, 1, 2], [2, 2, 1, 2, 1, 3],
  [2, 2, 1, 3, 1, 2], [2, 3, 1, 2, 1, 2], [1, 1, 2, 2, 3, 2], [1, 2, 2, 1, 3, 2], [1, 2, 2, 2, 3, 1],
  [1, 1, 3, 2, 2, 2], [1, 2, 3, 1, 2, 2], [1, 2, 3, 2, 2, 1], [2, 2, 3, 2, 1, 1], [2, 2, 1, 1, 3, 2],
  [2, 2, 1, 2, 3, 1], [2, 1, 3, 2, 1, 2], [2, 2, 3, 1, 1, 2], [3, 1, 2, 1, 3, 1], [3, 1, 1, 2, 2, 2],
  [3, 2, 1, 1, 2, 2], [3, 2, 1, 2, 2, 1], [3, 1, 2, 2, 1, 2], [3, 2, 2, 1, 1, 2], [3, 2, 2, 2, 1, 1],
  [2, 1, 2, 1, 2, 3], [2, 1, 2, 3, 2, 1], [2, 3, 2, 1, 2, 1], [1, 1, 1, 3, 2, 3], [1, 3, 1, 1, 2, 3],
  [1, 3, 1, 3, 2, 1], [1, 1, 2, 3, 1, 3], [1, 3, 2, 1, 1, 3], [1, 3, 2, 3, 1, 1], [2, 1, 1, 3, 1, 3],
  [2, 3, 1, 1, 1, 3], [2, 3, 1, 3, 1, 1], [1, 1, 2, 1, 3, 3], [1, 1, 2, 3, 3, 1], [1, 3, 2, 1, 3, 1],
  [1, 1, 3, 1, 2, 3], [1, 1, 3, 3, 2, 1], [1, 3, 3, 1, 2, 1], [3, 1, 3, 1, 2, 1], [2, 1, 1, 3, 3, 1],
  [2, 3, 1, 1, 3, 1], [2, 1, 3, 1, 1, 3], [2, 1, 3, 3, 1, 1], [2, 1, 3, 1, 3, 1], [3, 1, 1, 1, 2, 3],
  [3, 1, 1, 3, 2, 1], [3, 3, 1, 1, 2, 1], [3, 1, 2, 1, 1, 3], [3, 1, 2, 3, 1, 1], [3, 3, 2, 1, 1, 1],
  [3, 1, 4, 1, 1, 1], [2, 2, 1, 4, 1, 1], [4, 3, 1, 1, 1, 1], [1, 1, 1, 2, 2, 4], [1, 1, 1, 4, 2, 2],
  [1, 2, 1, 1, 2, 4], [1, 2, 1, 4, 2, 1], [1, 4, 1, 1, 2, 2], [1, 4, 1, 2, 2, 1], [1, 1, 2, 2, 1, 4],
  [1, 1, 2, 4, 1, 2], [1, 2, 2, 1, 1, 4], [1, 2, 2, 4, 1, 1], [1, 4, 2, 1, 1, 2], [1, 4, 2, 2, 1, 1],
  [2, 4, 1, 2, 1, 1], [2, 2, 1, 1, 1, 4], [4, 1, 3, 1, 1, 1], [2, 4, 1, 1, 1, 2], [1, 3, 4, 1, 1, 1],
  [1, 1, 1, 2, 4, 2], [1, 2, 1, 1, 4, 2], [1, 2, 1, 2, 4, 1], [1, 1, 4, 2, 1, 2], [1, 2, 4, 1, 1, 2],
  [1, 2, 4, 2, 1, 1], [4, 1, 1, 2, 1, 2], [4, 2, 1, 1, 1, 2], [4, 2, 1, 2, 1, 1], [2, 1, 2, 1, 4, 1],
  [2, 1, 4, 1, 2, 1], [4, 1, 2, 1, 2, 1], [1, 1, 1, 1, 4, 3], [1, 1, 1, 3, 4, 1], [1, 3, 1, 1, 4, 1],
  [1, 1, 4, 1, 1, 3], [1, 1, 4, 3, 1, 1], [4, 1, 1, 1, 1, 3], [4, 1, 1, 3, 1, 1], [1, 1, 3, 1, 4, 1],
  [1, 1, 4, 1, 3, 1], [3, 1, 1, 1, 4, 1], [4, 1, 1, 1, 3, 1], [2, 1, 1, 4, 1, 2], [2, 1, 1, 2, 1, 4],
  [2, 1, 1, 2, 3, 2], [2, 3, 3, 1, 1, 1, 2],
];

/**
 * Encodes an ASCII string as Code 128 Set B module booleans (true = black bar, false = space).
 */
export function encodeCode128B(rawText: string): boolean[] {
  const sanitized = (rawText || '0000')
    .split('')
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code <= 126 ? ch : '?';
    })
    .join('');

  const text = sanitized.length > 0 ? sanitized : '0000';
  const startCode = 104; // Start B
  const codes: number[] = [startCode];
  let checksum = startCode;

  for (let i = 0; i < text.length; i++) {
    const val = text.charCodeAt(i) - 32;
    codes.push(val);
    checksum += val * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop

  const modules: boolean[] = [];
  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code];
    for (let idx = 0; idx < pattern.length; idx++) {
      const isBar = idx % 2 === 0;
      for (let count = 0; count < pattern[idx]; count++) {
        modules.push(isBar);
      }
    }
  }
  return modules;
}

// =============================================================================
// Pure-TypeScript QR Code Encoder (ISO/IEC 18004, Byte mode, ECC Level M)
// Supports Versions 1..6 (up to 106 UTF-8 bytes)
// =============================================================================
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data: Uint8Array, eccLen: number): Uint8Array {
  const gen = rsGeneratorPoly(eccLen);
  const res = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[eccLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < eccLen; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

interface QrVersionSpec {
  version: number;
  size: number;
  totalDataCodewords: number;
  eccPerBlock: number;
  blocks: number;
  alignmentCoords: number[];
}

// Level M specifications for Versions 1..6 (all single-group uniform blocks)
const QR_VERSIONS_M: QrVersionSpec[] = [
  { version: 1, size: 21, totalDataCodewords: 16, eccPerBlock: 10, blocks: 1, alignmentCoords: [] },
  { version: 2, size: 25, totalDataCodewords: 28, eccPerBlock: 16, blocks: 1, alignmentCoords: [6, 18] },
  { version: 3, size: 29, totalDataCodewords: 44, eccPerBlock: 26, blocks: 1, alignmentCoords: [6, 22] },
  { version: 4, size: 33, totalDataCodewords: 64, eccPerBlock: 18, blocks: 2, alignmentCoords: [6, 26] },
  { version: 5, size: 37, totalDataCodewords: 86, eccPerBlock: 24, blocks: 2, alignmentCoords: [6, 30] },
  { version: 6, size: 41, totalDataCodewords: 108, eccPerBlock: 16, blocks: 4, alignmentCoords: [6, 34] },
];

// Precomputed 15-bit format info for ECC Level M (00) + mask 0..7 (BCH(15,5) ^ 0x5412)
const QR_FORMAT_BITS_M = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
];

function encodeQrMatrix(rawText: string): boolean[][] {
  const bytes = new TextEncoder().encode(rawText || 'WhizPoint ID');
  // Choose smallest version (1..6) that fits Byte mode header (4 + 8 = 12 bits) + payload + 4-bit terminator
  let spec = QR_VERSIONS_M[QR_VERSIONS_M.length - 1];
  for (const candidate of QR_VERSIONS_M) {
    const neededBits = 4 + 8 + bytes.length * 8;
    if (neededBits <= candidate.totalDataCodewords * 8) {
      spec = candidate;
      break;
    }
  }

  const maxPayloadBytes = spec.totalDataCodewords - 2;
  const payload = bytes.length > maxPayloadBytes ? bytes.slice(0, maxPayloadBytes) : bytes;

  // Build data bit stream
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(payload.length, 8);
  for (const b of payload) pushBits(b, 8);

  const totalDataBits = spec.totalDataCodewords * 8;
  const terminatorLen = Math.min(4, totalDataBits - bits.length);
  for (let i = 0; i < terminatorLen; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords = new Uint8Array(spec.totalDataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let byteVal = 0;
    for (let b = 0; b < 8; b++) {
      byteVal = (byteVal << 1) | bits[i * 8 + b];
    }
    dataCodewords[i] = byteVal;
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  for (let i = bits.length / 8; i < spec.totalDataCodewords; i++) {
    dataCodewords[i] = padBytes[padIdx % 2];
    padIdx++;
  }

  // Split into blocks & interleave
  const blockSize = spec.totalDataCodewords / spec.blocks;
  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataCodewords.slice(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(slice);
    eccBlocks.push(rsComputeEcc(slice, spec.eccPerBlock));
  }

  const finalCodewords: number[] = [];
  for (let i = 0; i < blockSize; i++) {
    for (let b = 0; b < spec.blocks; b++) finalCodewords.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.eccPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) finalCodewords.push(eccBlocks[b][i]);
  }

  // Place function patterns
  const n = spec.size;
  const matrix: (boolean | null)[][] = Array.from({ length: n }, () => Array(n).fill(null));
  const isFunction: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));

  const setModule = (r: number, c: number, val: boolean, fn: boolean) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      matrix[r][c] = val;
      if (fn) isFunction[r][c] = true;
    }
  };

  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const isBorder = dr === -1 || dr === 7 || dc === -1 || dc === 7;
        const isOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setModule(r, c, !isBorder && (isOuter || isInner), true);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setModule(6, i, i % 2 === 0, true);
    setModule(i, 6, i % 2 === 0, true);
  }

  // Alignment patterns
  const coords = spec.alignmentCoords;
  for (const rCenter of coords) {
    for (const cCenter of coords) {
      // Skip corners overlapping finder patterns
      if ((rCenter <= 8 && cCenter <= 8) || (rCenter <= 8 && cCenter >= n - 9) || (rCenter >= n - 9 && cCenter <= 8)) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const val = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setModule(rCenter + dr, cCenter + dc, val, true);
        }
      }
    }
  }

  // Reserve format info cells & dark module
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      isFunction[8][i] = true;
      isFunction[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    isFunction[8][n - 1 - i] = true;
    if (i < 7) isFunction[n - 1 - i][8] = true;
  }
  setModule(n - 8, 8, true, true);

  // Place data bits in zigzag
  const allBits: number[] = [];
  for (const cw of finalCodewords) {
    for (let b = 7; b >= 0; b--) allBits.push((cw >> b) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let i = 0; i < n; i++) {
      const r = upward ? n - 1 - i : i;
      for (let colOffset = 0; colOffset < 2; colOffset++) {
        const c = right - colOffset;
        if (!isFunction[r][c]) {
          const bit = bitIdx < allBits.length ? allBits[bitIdx++] === 1 : false;
          matrix[r][c] = bit;
        }
      }
    }
    upward = !upward;
  }

  // Evaluate mask patterns 0..7 and pick lowest penalty
  const applyMaskAndFormat = (maskId: number): boolean[][] => {
    const out: boolean[][] = matrix.map((row, r) =>
      row.map((cell, c) => {
        const val = Boolean(cell);
        if (isFunction[r][c]) return val;
        let invert = false;
        switch (maskId) {
          case 0: invert = (r + c) % 2 === 0; break;
          case 1: invert = r % 2 === 0; break;
          case 2: invert = c % 3 === 0; break;
          case 3: invert = (r + c) % 3 === 0; break;
          case 4: invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; break;
          case 5: invert = ((r * c) % 2) + ((r * c) % 3) === 0; break;
          case 6: invert = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0; break;
          case 7: invert = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0; break;
        }
        return invert ? !val : val;
      })
    );

    const fmt = QR_FORMAT_BITS_M[maskId];
    for (let i = 0; i < 6; i++) out[8][i] = ((fmt >> (14 - i)) & 1) === 1;
    out[8][7] = ((fmt >> 8) & 1) === 1;
    out[8][8] = ((fmt >> 7) & 1) === 1;
    out[7][8] = ((fmt >> 6) & 1) === 1;
    for (let i = 0; i < 6; i++) out[5 - i][8] = ((fmt >> i) & 1) === 1;

    for (let i = 0; i < 7; i++) out[n - 1 - i][8] = ((fmt >> (14 - i)) & 1) === 1;
    for (let i = 0; i < 8; i++) out[8][n - 8 + i] = ((fmt >> (7 - i)) & 1) === 1;
    return out;
  };

  let bestMask = 0;
  let bestScore = Infinity;
  let bestMatrix = applyMaskAndFormat(0);

  for (let m = 0; m < 8; m++) {
    const candidate = applyMaskAndFormat(m);
    let score = 0;
    // Simple penalty: runs of >= 5 + 2x2 blocks
    for (let r = 0; r < n; r++) {
      let runLen = 1;
      for (let c = 1; c < n; c++) {
        if (candidate[r][c] === candidate[r][c - 1]) {
          runLen++;
          if (runLen === 5) score += 3;
          else if (runLen > 5) score += 1;
        } else {
          runLen = 1;
        }
      }
    }
    for (let c = 0; c < n; c++) {
      let runLen = 1;
      for (let r = 1; r < n; r++) {
        if (candidate[r][c] === candidate[r - 1][c]) {
          runLen++;
          if (runLen === 5) score += 3;
          else if (runLen > 5) score += 1;
        } else {
          runLen = 1;
        }
      }
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const b = candidate[r][c];
        if (b === candidate[r][c + 1] && b === candidate[r + 1][c] && b === candidate[r + 1][c + 1]) {
          score += 3;
        }
      }
    }
    if (score < bestScore) {
      bestScore = score;
      bestMask = m;
      bestMatrix = candidate;
    }
  }
  void bestMask;
  return bestMatrix;
}

export interface DrawBarcodeOptions {
  format: 'code128' | 'qr';
  value: string;
  fill?: string;
  backgroundColor?: string;
  showText?: boolean;
  fontSize?: number;
  padding?: number;
  record?: StudentRecord | Record<string, any>;
}

/**
 * Resolves {{KEY}} placeholders for a Barcode / QR value.
 */
export function resolveBarcodeValue(
  rawValue: string,
  record?: StudentRecord | Record<string, any>
): { displayValue: string; hasUnmatched: boolean } {
  const raw = rawValue || '{{ADM_NO}}';
  if (!record) {
    // Preview placeholder on DesignCanvas when no student record is bound
    const previewText = raw.replace(/\{\{\s*([a-zA-Z0-9_\s]+)\s*\}\}/g, (_m, k) => {
      const clean = k.trim().toUpperCase();
      if (clean.includes('ADM') || clean.includes('ID')) return 'ADM-2026-001';
      if (clean.includes('NAME')) return 'JOHNSON MWANGI';
      return clean;
    });
    return { displayValue: previewText || 'ADM-2026-001', hasUnmatched: false };
  }
  const { interpolated, hasUnmatched } = interpolateText(raw, record);
  return {
    displayValue: interpolated || '0000',
    hasUnmatched,
  };
}

/**
 * Draws a Code 128 barcode or QR Code onto a 2D canvas context inside (0, 0, w, h).
 */
export function drawBarcodeOrQrOnContext(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options: DrawBarcodeOptions
): void {
  const { displayValue } = resolveBarcodeValue(options.value, options.record);
  const fgColor = options.fill || '#0f172a';
  const bgColor = options.backgroundColor;
  const pad = Math.max(0, options.padding ?? 4);

  if (bgColor && bgColor !== 'transparent') {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, w, h);
  }

  const innerW = Math.max(4, w - pad * 2);
  const innerH = Math.max(4, h - pad * 2);

  if (options.format === 'qr') {
    const matrix = encodeQrMatrix(displayValue);
    const n = matrix.length;
    const size = Math.min(innerW, innerH);
    const cellSize = size / n;
    const startX = pad + (innerW - size) / 2;
    const startY = pad + (innerH - size) / 2;

    ctx.fillStyle = fgColor;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c]) {
          // Slight +0.3px overlap prevents subpixel anti-aliasing seams between adjacent modules
          ctx.fillRect(
            startX + c * cellSize,
            startY + r * cellSize,
            cellSize + 0.35,
            cellSize + 0.35
          );
        }
      }
    }
    return;
  }

  // Code 128 linear barcode
  const modules = encodeCode128B(displayValue);
  const showText = options.showText ?? true;
  const labelFontSize = Math.max(6, Math.min(innerH * 0.32, options.fontSize ?? Math.round(innerH * 0.22)));
  const textAreaHeight = showText ? labelFontSize + 3 : 0;
  const barHeight = Math.max(4, innerH - textAreaHeight);
  const moduleWidth = innerW / modules.length;

  ctx.fillStyle = fgColor;
  let runStart = -1;
  for (let i = 0; i <= modules.length; i++) {
    const isBar = i < modules.length && modules[i];
    if (isBar && runStart === -1) {
      runStart = i;
    } else if (!isBar && runStart !== -1) {
      const rx = pad + runStart * moduleWidth;
      const rw = (i - runStart) * moduleWidth;
      ctx.fillRect(rx, pad, rw, barHeight);
      runStart = -1;
    }
  }

  if (showText) {
    ctx.fillStyle = fgColor;
    ctx.font = `600 ${labelFontSize}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(displayValue, w / 2, pad + barHeight + 2, innerW);
  }
}

/**
 * Generates an HTMLImageElement preview for Konva DesignCanvas.
 */
export function renderBarcodePreviewCanvas(
  w: number,
  h: number,
  options: DrawBarcodeOptions
): HTMLCanvasElement {
  const scale = 3; // crisp 3x oversampling for Konva stage zoom
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(12, Math.round(w * scale));
  canvas.height = Math.max(12, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(scale, scale);
    drawBarcodeOrQrOnContext(ctx, w, h, {
      ...options,
      padding: options.padding ?? 4,
    });
  }
  return canvas;
}

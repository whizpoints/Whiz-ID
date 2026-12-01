import fs from 'node:fs';
import path from 'node:path';

function createBmpBuffer(width, height, pixelFn) {
  const rowSize = Math.floor((width * 3 + 3) / 4) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;
  const buf = Buffer.alloc(fileSize);

  // Bitmap File Header (14 bytes)
  buf.write('BM', 0);
  buf.writeUInt32LE(fileSize, 2);
  buf.writeUInt32LE(0, 6);
  buf.writeUInt32LE(54, 10);

  // DIB Header (40 bytes - BITMAPINFOHEADER)
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22); // positive = bottom-up
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  buf.writeUInt32LE(0, 30); // BI_RGB (uncompressed)
  buf.writeUInt32LE(pixelArraySize, 34);
  buf.writeInt32LE(2835, 38); // 72 DPI
  buf.writeInt32LE(2835, 42);
  buf.writeUInt32LE(0, 46);
  buf.writeUInt32LE(0, 50);

  // Write pixels (bottom-up)
  for (let y = 0; y < height; y++) {
    const rowOffset = 54 + y * rowSize;
    // inverted Y coordinate so 0,0 is top-left
    const normY = height - 1 - y;
    for (let x = 0; x < width; x++) {
      const { r, g, b } = pixelFn(x, normY, width, height);
      const pxOffset = rowOffset + x * 3;
      buf[pxOffset] = b;
      buf[pxOffset + 1] = g;
      buf[pxOffset + 2] = r;
    }
  }

  return buf;
}

// 1. Generate Sidebar BMP (164 x 314)
const sidebarBuf = createBmpBuffer(164, 314, (x, y, w, h) => {
  const t = y / h;
  // Deep gradient from dark slate #0b0f19 to deep indigo #1e1b4b
  let r = Math.round(11 + t * 25 + Math.sin(x / 20) * 4);
  let g = Math.round(15 + t * 20 + Math.cos(y / 30) * 4);
  let b = Math.round(25 + t * 65 + Math.sin((x + y) / 25) * 8);

  // Background subtle grid lines
  if (x % 24 === 0 || y % 24 === 0) {
    r = Math.min(255, r + 14);
    g = Math.min(255, g + 18);
    b = Math.min(255, b + 32);
  }

  // Vertical cyan neon accent line on the right edge
  if (x >= w - 3) {
    r = 6;
    g = 182;
    b = 212; // Cyan glow
  } else if (x === w - 4) {
    r = Math.round(r * 0.5 + 3);
    g = Math.round(g * 0.5 + 91);
    b = Math.round(b * 0.5 + 106);
  }

  // Draw modern ID Card Badge illustration in the upper area (y between 40 and 130, centered)
  const cardX = 32;
  const cardY = 50;
  const cardW = 100;
  const cardH = 64;
  if (x >= cardX && x < cardX + cardW && y >= cardY && y < cardY + cardH) {
    const isBorder = x === cardX || x === cardX + cardW - 1 || y === cardY || y === cardY + cardH - 1;
    if (isBorder) {
      r = 99; g = 102; b = 241; // Indigo border #6366f1
    } else {
      // Card background
      r = 24; g = 31; b = 58;
      // Photo placeholder on the left of card
      if (x >= cardX + 10 && x < cardX + 32 && y >= cardY + 12 && y < cardY + 44) {
        r = 16; g = 185; b = 129; // Emerald accent #10b981
      }
      // Chip / text lines on the right of card
      if (x >= cardX + 40 && x < cardX + 90) {
        if ((y >= cardY + 16 && y < cardY + 20) ||
            (y >= cardY + 26 && y < cardY + 30) ||
            (y >= cardY + 36 && y < cardY + 39)) {
          r = 148; g = 163; b = 184; // Slate text line #94a3b8
        }
      }
    }
  }

  // Glow halo under badge
  const distToBadge = Math.hypot(x - 82, y - 82);
  if (distToBadge < 60) {
    const glow = (1 - distToBadge / 60) * 0.25;
    r = Math.min(255, Math.round(r + 99 * glow));
    g = Math.min(255, Math.round(g + 102 * glow));
    b = Math.min(255, Math.round(b + 241 * glow));
  }

  // Horizontal separator at y = 170
  if (y === 170 && x > 20 && x < w - 20) {
    r = 56; g = 189; b = 248; // Sky-400
  }

  return { r, g, b };
});

// 2. Generate Header BMP (150 x 57)
const headerBuf = createBmpBuffer(150, 57, (x, y, w, h) => {
  const t = x / w;
  // Sleek gradient matching header
  let r = Math.round(15 + t * 20);
  let g = Math.round(23 + t * 25);
  let b = Math.round(42 + t * 50);

  // Bottom edge border
  if (y >= h - 2) {
    r = 99; g = 102; b = 241;
  }

  // Mini badge icon on the right
  const badgeX = w - 45;
  const badgeY = 12;
  const badgeW = 32;
  const badgeH = 32;
  if (x >= badgeX && x < badgeX + badgeW && y >= badgeY && y < badgeY + badgeH) {
    const isBorder = x === badgeX || x === badgeX + badgeW - 1 || y === badgeY || y === badgeY + badgeH - 1;
    if (isBorder) {
      r = 6; g = 182; b = 212;
    } else {
      r = 30; g = 41; b = 75;
      if (x >= badgeX + 6 && x < badgeX + 16 && y >= badgeY + 6 && y < badgeY + 18) {
        r = 16; g = 185; b = 129;
      }
      if (x >= badgeX + 18 && x < badgeX + 26 && y >= badgeY + 8 && y < badgeY + 12) {
        r = 224; g = 231; b = 255;
      }
    }
  }

  return { r, g, b };
});

const buildDir = path.join(process.cwd(), 'build');
fs.mkdirSync(buildDir, { recursive: true });
fs.writeFileSync(path.join(buildDir, 'installerSidebar.bmp'), sidebarBuf);
fs.writeFileSync(path.join(buildDir, 'installerHeader.bmp'), headerBuf);

console.log('[installer-graphics] Generated build/installerSidebar.bmp (164x314) and build/installerHeader.bmp (150x57)');

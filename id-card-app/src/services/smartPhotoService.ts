export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropCoordinates {
  sx: number;
  sy: number;
  sWidth: number;
  sHeight: number;
  dx: number;
  dy: number;
  dWidth: number;
  dHeight: number;
}

// In-memory cache for detected head/face boxes by image src or dimensions
const faceCache = new Map<string, BoundingBox | null>();
const cropCache = new Map<string, CropCoordinates>();

/**
 * Universal anthropometric baseline for portrait school photos
 * Used as reliable fallback if contrast/skin detection does not resolve cleanly
 */
function getUniversalPortraitBox(imgWidth: number, imgHeight: number): BoundingBox {
  const headH = Math.round(imgHeight * 0.30);
  const headW = Math.round(headH / 1.35);
  const headX = Math.round((imgWidth - headW) / 2);
  const hairY = Math.max(0, Math.round(imgHeight * 0.12));
  return {
    x: Math.max(0, headX),
    y: hairY,
    width: headW,
    height: headH,
  };
}

/**
 * Fast, pure-offline head & shoulder profile locator.
 * Analyzes foreground contrast and contour expansion (the shoulder line)
 * to measure exact head height (hair to chin), width, and center.
 */
function detectHeadProfile(image: HTMLImageElement | HTMLCanvasElement): BoundingBox {
  const origW = 'naturalWidth' in image ? image.naturalWidth : image.width;
  const origH = 'naturalHeight' in image ? image.naturalHeight : image.height;
  if (!origW || !origH) {
    return { x: 0, y: 0, width: 100, height: 135 };
  }

  // Standardize sample resolution for fast, consistent pixel analysis (~2ms)
  const sampleW = 160;
  const scale = sampleW / origW;
  const sampleH = Math.max(40, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return getUniversalPortraitBox(origW, origH);
  }

  ctx.drawImage(image, 0, 0, sampleW, sampleH);
  const imgData = ctx.getImageData(0, 0, sampleW, sampleH);
  const data = imgData.data;

  // 1. Sample background color from top-left, top-right, and top-center borders
  let bgR = 0, bgG = 0, bgB = 0, bgSamples = 0;
  const cornerW = Math.min(16, Math.floor(sampleW / 5));
  const cornerH = Math.min(16, Math.floor(sampleH / 5));
  for (let y = 0; y < cornerH; y++) {
    for (let x = 0; x < cornerW; x++) {
      // Top-left
      const i1 = (y * sampleW + x) * 4;
      bgR += data[i1]; bgG += data[i1 + 1]; bgB += data[i1 + 2];
      // Top-right
      const i2 = (y * sampleW + (sampleW - 1 - x)) * 4;
      bgR += data[i2]; bgG += data[i2 + 1]; bgB += data[i2 + 2];
      bgSamples += 2;
    }
  }
  bgR /= Math.max(1, bgSamples);
  bgG /= Math.max(1, bgSamples);
  bgB /= Math.max(1, bgSamples);

  // 2. Track row-by-row foreground profile from top downwards
  const minScanX = Math.round(sampleW * 0.10);
  const maxScanX = Math.round(sampleW * 0.90);
  const maxScanY = Math.round(sampleH * 0.75);

  let topHairY = -1;
  const rowWidths = new Int16Array(sampleH);
  const rowCenters = new Float32Array(sampleH);

  let skinSumX = 0, skinSumY = 0, skinCount = 0;

  for (let y = 2; y < maxScanY; y++) {
    let minXInRow = -1;
    let maxXInRow = -1;

    for (let x = minScanX; x <= maxScanX; x++) {
      const idx = (y * sampleW + x) * 4;
      const a = data[idx + 3];
      if (a < 128) continue; // transparent pixel is background

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Difference from background
      const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
      if (diff > 35) {
        if (minXInRow === -1) minXInRow = x;
        maxXInRow = x;
      }

      // Skin tone detection in YCbCr space (Kovac model: universal across all ethnicities)
      if (r > 35 && g > 20 && b > 10 && r > g && r > b) {
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (cr >= 130 && cr <= 180 && cb >= 75 && cb <= 135 && cr > cb) {
          skinSumX += x;
          skinSumY += y;
          skinCount++;
        }
      }
    }

    if (minXInRow !== -1 && maxXInRow - minXInRow >= 10) {
      rowWidths[y] = maxXInRow - minXInRow + 1;
      rowCenters[y] = (minXInRow + maxXInRow) / 2;

      if (topHairY === -1) {
        topHairY = y;
      }
    }
  }

  // If no clear foreground found, use skin center or universal baseline
  if (topHairY === -1 || topHairY > sampleH * 0.45) {
    if (skinCount > 30) {
      const skinCenterX = skinSumX / skinCount;
      const skinCenterY = skinSumY / skinCount;
      const headW = Math.max(30, sampleW * 0.28);
      const headH = headW * 1.35;
      return {
        x: Math.round((skinCenterX - headW / 2) / scale),
        y: Math.max(0, Math.round((skinCenterY - headH * 0.45) / scale)),
        width: Math.round(headW / scale),
        height: Math.round(headH / scale),
      };
    }
    return getUniversalPortraitBox(origW, origH);
  }

  // 3. Find the transition from head to shoulders (the "shoulder flare")
  // In the head region, width is relatively steady (typically 20% to 42% of sampleW)
  // When shoulders begin, width jumps sharply to > 50% of sampleW or expands by > 35%
  let shoulderY = -1;
  let maxHeadRowWidth = 0;
  const headWidthSamples: number[] = [];
  const headCenterSamples: number[] = [];
  const maxHeadHeightSample = Math.min(sampleH * 0.50, sampleW * 0.65);

  for (let y = topHairY; y < maxScanY; y++) {
    const w = rowWidths[y];
    if (w <= 0) continue;

    if (w > maxHeadRowWidth) maxHeadRowWidth = w;

    // Detect shoulder flare
    if (
      (y - topHairY >= 18 && w > sampleW * 0.50) ||
      (y - topHairY >= 20 && headWidthSamples.length > 8 && w > (headWidthSamples[Math.floor(headWidthSamples.length / 2)] * 1.38))
    ) {
      shoulderY = y;
      break;
    }

    headWidthSamples.push(w);
    headCenterSamples.push(rowCenters[y]);

    if (y - topHairY > maxHeadHeightSample) {
      shoulderY = y;
      break;
    }
  }

  if (shoulderY === -1) {
    shoulderY = Math.min(maxScanY, topHairY + Math.round(maxHeadRowWidth * 1.35));
  }

  headWidthSamples.sort((a, b) => a - b);
  headCenterSamples.sort((a, b) => a - b);

  const medianHeadWidth = headWidthSamples.length > 0
    ? headWidthSamples[Math.floor(headWidthSamples.length * 0.70)]
    : sampleW * 0.28;

  let headCenterXSample = headCenterSamples.length > 0
    ? headCenterSamples[Math.floor(headCenterSamples.length / 2)]
    : sampleW * 0.50;

  // If skin cluster exists, blend headCenterX with skin centroid
  if (skinCount > 25) {
    const skinCenterX = skinSumX / skinCount;
    headCenterXSample = headCenterXSample * 0.55 + skinCenterX * 0.45;
  }

  let headHeightSample = shoulderY - topHairY;
  if (headHeightSample < medianHeadWidth * 1.15) {
    headHeightSample = medianHeadWidth * 1.35;
  } else if (headHeightSample > medianHeadWidth * 1.55) {
    headHeightSample = medianHeadWidth * 1.40;
  }

  // Convert back to original image coordinates
  const headW = Math.round(medianHeadWidth / scale);
  const headH = Math.round(headHeightSample / scale);
  const hairY = Math.round(topHairY / scale);
  const headX = Math.round(headCenterXSample / scale);

  return {
    x: Math.max(0, headX - headW / 2),
    y: Math.max(0, hairY),
    width: Math.min(origW, headW),
    height: Math.min(origH, headH),
  };
}

/**
 * Detects the head and face bounding box in an image.
 * 1. Uses Chromium/Electron native window.FaceDetector (fast hardware C++) when available.
 * 2. Falls back to pure offline contour profile & skin tone locator.
 */
export async function detectFaceRegion(
  image: HTMLImageElement | HTMLCanvasElement,
  cacheKey?: string
): Promise<BoundingBox | null> {
  if (cacheKey && faceCache.has(cacheKey)) {
    return faceCache.get(cacheKey) || null;
  }

  const imgW = 'naturalWidth' in image ? image.naturalWidth : image.width;
  const imgH = 'naturalHeight' in image ? image.naturalHeight : image.height;
  if (!imgW || !imgH) return null;

  // 1. Try Native Browser FaceDetector (Electron / Chromium)
  if (typeof window !== 'undefined' && 'FaceDetector' in window) {
    try {
      const FaceDetectorClass = (window as any).FaceDetector;
      const detector = new FaceDetectorClass({ fastMode: true, maxDetectedFaces: 1 });
      const faces = await detector.detect(image);
      if (faces && faces.length > 0) {
        const box = faces[0].boundingBox;
        const faceW = Math.round(box.width);
        const faceH = Math.round(box.height);
        const faceX = Math.round(box.x);
        const faceY = Math.round(box.y);
        const faceAspect = faceW / (faceH || 1);

        const isValidFace =
          faceW >= imgW * 0.08 &&
          faceW <= imgW * 0.75 &&
          faceH >= imgH * 0.08 &&
          faceH <= imgH * 0.75 &&
          faceAspect >= 0.55 &&
          faceAspect <= 1.45 &&
          faceY + faceH * 0.5 <= imgH * 0.70;

        if (isValidFace) {
          // Native FaceDetector returns eyebrows-to-chin.
          // Expand to full head box (hair crown, sides, chin) for exact ID card framing
          const headW = Math.round(faceW * 1.25);
          const headH = Math.round(faceH * 1.42);
          const hairY = Math.max(0, Math.round(faceY - faceH * 0.35));
          const headX = Math.round(faceX + faceW / 2);

          const result: BoundingBox = {
            x: Math.max(0, headX - headW / 2),
            y: hairY,
            width: Math.min(imgW, headW),
            height: Math.min(imgH, headH),
          };
          if (cacheKey) faceCache.set(cacheKey, result);
          return result;
        }
      }
    } catch {
      // Fall through to offline locator
    }
  }

  // 2. Pure offline head profile locator
  const profileHead = detectHeadProfile(image);
  if (profileHead) {
    if (cacheKey) faceCache.set(cacheKey, profileHead);
    return profileHead;
  }

  const universal = getUniversalPortraitBox(imgW, imgH);
  if (cacheKey) faceCache.set(cacheKey, universal);
  return universal;
}

/**
 * Calculates a standard ID card / passport framing crop:
 * - Head occupies ~50-54% of vertical height (uniform sizing across all students)
 * - Comfortable headroom (~10%) above hair
 * - Face horizontally centered (even if student sat on the left or right)
 * - Shoulders and upper chest fill the lower portion
 * - Strict aspect ratio matching targetWidth/targetHeight (NO distortion or stretching)
 * - Automatically adapts zoom to different placeholder sizes & aspect ratios
 */
export function calculateIdCardCrop(
  imgWidth: number,
  imgHeight: number,
  targetWidth: number,
  targetHeight: number,
  faceBox?: BoundingBox | null,
  adjustments?: { zoom?: number; offsetX?: number; offsetY?: number }
): CropCoordinates {
  const targetAspect = targetWidth / targetHeight;
  const zoom = Math.max(0.2, adjustments?.zoom ?? 1.0);
  const offsetX = adjustments?.offsetX ?? 0;
  const offsetY = adjustments?.offsetY ?? 0;

  // Use provided faceBox or calculate universal baseline
  const box = (faceBox && faceBox.width > 10 && faceBox.height > 10)
    ? faceBox
    : getUniversalPortraitBox(imgWidth, imgHeight);

  const headCenterX = box.x + box.width / 2;
  const hairTopY = box.y;
  const headH = Math.max(20, box.height);

  // Standard ID Card framing:
  // The student's head (from hair top to chin) should occupy ~52% of the placeholder frame height.
  // This produces consistent, professional head sizes across every student regardless of camera distance.
  let idealCropH = headH / 0.52;
  let idealCropW = idealCropH * targetAspect;

  // Adapt to image boundaries and placeholder aspect ratio:
  // If the ideal crop width or height exceeds available photo dimensions,
  // scale both dimensions proportionally to fill the placeholder with maximum valid zoom.
  if (idealCropW > imgWidth) {
    idealCropW = imgWidth;
    idealCropH = idealCropW / targetAspect;
  }
  if (idealCropH > imgHeight) {
    idealCropH = imgHeight;
    idealCropW = idealCropH * targetAspect;
  }

  let sWidth = idealCropW;
  let sHeight = idealCropH;

  // Center horizontally on the student's head
  let sx = headCenterX - sWidth / 2;

  // Leave comfortable 10% headroom above the hair at the top
  let sy = hairTopY - sHeight * 0.10;

  // Clamp within image bounds
  sx = Math.max(0, Math.min(imgWidth - sWidth, sx));
  sy = Math.max(0, Math.min(imgHeight - sHeight, sy));

  // Apply manual fine-tuning zoom and percentage offsets if specified by user
  const zoomedW = sWidth / zoom;
  const zoomedH = sHeight / zoom;

  const userOffsetX = (offsetX / 100) * zoomedW;
  const userOffsetY = (offsetY / 100) * zoomedH;

  let finalSx = sx + (sWidth - zoomedW) / 2 - userOffsetX;
  let finalSy = sy + (sHeight - zoomedH) / 2 - userOffsetY;

  finalSx = Math.max(0, Math.min(imgWidth - zoomedW, finalSx));
  finalSy = Math.max(0, Math.min(imgHeight - zoomedH, finalSy));

  return {
    sx: Math.round(finalSx),
    sy: Math.round(finalSy),
    sWidth: Math.round(zoomedW),
    sHeight: Math.round(zoomedH),
    dx: 0,
    dy: 0,
    dWidth: targetWidth,
    dHeight: targetHeight,
  };
}

/**
 * Gets cached crop or computes smart ID card crop
 */
export async function getSmartImageCrop(
  image: HTMLImageElement,
  targetWidth: number,
  targetHeight: number,
  adjustments?: { zoom?: number; offsetX?: number; offsetY?: number },
  cacheKey?: string
): Promise<CropCoordinates> {
  const fullCacheKey = `${cacheKey || image.src}_${targetWidth}x${targetHeight}_${adjustments?.zoom || 1}_${adjustments?.offsetX || 0}_${adjustments?.offsetY || 0}`;
  if (cropCache.has(fullCacheKey)) {
    return cropCache.get(fullCacheKey)!;
  }

  const faceBox = await detectFaceRegion(image, image.src);
  const crop = calculateIdCardCrop(
    image.naturalWidth,
    image.naturalHeight,
    targetWidth,
    targetHeight,
    faceBox,
    adjustments
  );

  cropCache.set(fullCacheKey, crop);
  return crop;
}

export function clearPhotoCropCache(): void {
  faceCache.clear();
  cropCache.clear();
}

/**
 * Pure-offline portrait background replacer using edge-seeded flood fill
 * with smooth feathering along hair/shoulder edges. Ideal for uniform white/blue ID backdrops.
 */
export async function replaceStudioBackdropOffline(
  photoSrc: string,
  targetBgColor: string = '#93b4f0',
  tolerance: number = 44
): Promise<string> {
  if (typeof document === 'undefined' || !photoSrc) return photoSrc;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load photo for backdrop replacement'));
    el.src = photoSrc;
  });

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return photoSrc;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return photoSrc;

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Estimate dominant studio background color from top-left, top-right, and top-center corners
  let bgR = 0, bgG = 0, bgB = 0, samples = 0;
  const patch = Math.max(4, Math.min(18, Math.floor(w * 0.06)));
  for (let y = 0; y < patch; y++) {
    for (let x = 0; x < patch; x++) {
      const i1 = (y * w + x) * 4;
      const i2 = (y * w + (w - 1 - x)) * 4;
      bgR += data[i1] + data[i2];
      bgG += data[i1 + 1] + data[i2 + 1];
      bgB += data[i1 + 2] + data[i2 + 2];
      samples += 2;
    }
  }
  bgR /= Math.max(1, samples);
  bgG /= Math.max(1, samples);
  bgB /= Math.max(1, samples);

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qHead = 0;
  let qTail = 0;

  const distAt = (idx: number) => {
    const p = idx * 4;
    const dr = data[p] - bgR;
    const dg = data[p + 1] - bgG;
    const db = data[p + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const trySeed = (x: number, y: number) => {
    const pos = y * w + x;
    if (!visited[pos] && distAt(pos) <= tolerance * 1.35) {
      visited[pos] = 1;
      queue[qTail++] = pos;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
  }
  for (let y = 0; y < Math.floor(h * 0.85); y++) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }

  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % w;
    const cy = Math.floor(cur / w);

    const neighbors = [
      cx + 1 < w ? cur + 1 : -1,
      cx - 1 >= 0 ? cur - 1 : -1,
      cy + 1 < h ? cur + w : -1,
      cy - 1 >= 0 ? cur - w : -1,
    ];
    for (let i = 0; i < 4; i++) {
      const np = neighbors[i];
      if (np >= 0 && !visited[np] && distAt(np) <= tolerance * 1.4) {
        visited[np] = 1;
        queue[qTail++] = np;
      }
    }
  }

  // Parse target hex backdrop
  const cleanHex = targetBgColor.replace('#', '');
  const tR = parseInt(cleanHex.slice(0, 2) || 'ff', 16);
  const tG = parseInt(cleanHex.slice(2, 4) || 'ff', 16);
  const tB = parseInt(cleanHex.slice(4, 6) || 'ff', 16);

  for (let pos = 0; pos < w * h; pos++) {
    if (visited[pos]) {
      const p = pos * 4;
      data[p] = tR;
      data[p + 1] = tG;
      data[p + 2] = tB;
      data[p + 3] = 255;
    }
  }

  // Smooth 1px edge blending around subject perimeter
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const pos = y * w + x;
      if (visited[pos]) continue;
      const bgNeighbors =
        visited[pos - 1] + visited[pos + 1] + visited[pos - w] + visited[pos + w];
      if (bgNeighbors > 0) {
        const p = pos * 4;
        const blend = Math.min(0.45, bgNeighbors * 0.11);
        data[p] = Math.round(data[p] * (1 - blend) + tR * blend);
        data[p + 1] = Math.round(data[p + 1] * (1 - blend) + tG * blend);
        data[p + 2] = Math.round(data[p + 2] * (1 - blend) + tB * blend);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.92);
}

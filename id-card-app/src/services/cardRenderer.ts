import type { DesignNode, TextNode, ImageNode, ShapeNode, LineNode, IconNode } from '@/store/useDesignStore';
import {
  detectFaceRegion,
  calculateIdCardCrop,
  type BoundingBox,
  type CropCoordinates,
} from './smartPhotoService';

export interface StudentRecord {
  id: string;
  name?: string;
  admNo?: string;
  photoSrc?: string | null;
  photoAdjustments?: {
    zoom: number;    // e.g. 1.0 = 100%, 0.5 to 3.0
    offsetX: number; // in pixels
    offsetY: number; // in pixels
  };
  status?: 'pending' | 'valid' | 'failed';
  failureReason?: string;
  [key: string]: any;
}

export interface RenderCardOptions {
  widthPx?: number;      // default 2032 (CR80 86mm at 600 DPI Ultra-HD)
  heightPx?: number;     // default 1276 (CR80 54mm at 600 DPI Ultra-HD)
  hideGuides?: boolean;  // default true
  highlightUnmatched?: boolean; // default true
  stretchToFit?: boolean; // default true
}

export const CR80_WIDTH_MM = 86;
export const CR80_HEIGHT_MM = 54;
export const CR80_WIDTH_300DPI = 1016;
export const CR80_HEIGHT_300DPI = 638;
export const CR80_WIDTH_400DPI = 1354;
export const CR80_HEIGHT_400DPI = 850;
export const CR80_WIDTH_600DPI = 2032;
export const CR80_HEIGHT_600DPI = 1276;
export const CANVAS_PIXELS_PER_MM = 4; // DesignCanvas base scale (344 x 216)

/**
 * Normalizes placeholder key for case-insensitive and trimmed lookup
 */
export function normalizeKey(key: string): string {
  return key.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

/**
 * Searches student data record for matching key (case-insensitive, ignoring surrounding whitespace & underscores)
 */
export function findRecordValue(record: StudentRecord | Record<string, any> | undefined, placeholderKey: string): { found: boolean; value: string } {
  if (!record) return { found: false, value: '' };

  const targetKey = normalizeKey(placeholderKey);

  for (const [k, v] of Object.entries(record)) {
    if (k === 'id' || k === 'photoAdjustments' || k === 'photoSrc' || k === 'status' || k === 'failureReason') {
      continue;
    }
    if (normalizeKey(k) === targetKey) {
      return { found: true, value: v != null ? String(v) : '' };
    }
  }

  // Also check common aliases like NAME, ADM NO, ADM_NO, ADMISSION NUMBER, PHOTO_ID, PHOTOID
  if (targetKey === 'name' && record.name) return { found: true, value: String(record.name) };
  if ((targetKey === 'admno' || targetKey === 'adm' || targetKey === 'admissionno' || targetKey === 'admissionnumber') && record.admNo) {
    return { found: true, value: String(record.admNo) };
  }
  if ((targetKey === 'photoid' || targetKey === 'photo' || targetKey === 'photoidno') && (record.photo_id || record.photoId || record.photoid || record.admNo)) {
    return { found: true, value: String(record.photo_id || record.photoId || record.photoid || record.admNo) };
  }

  return { found: false, value: '' };
}

/**
 * Interpolates text replacing {{KEY}} placeholders with student data.
 * Returns the interpolated string and a list of unmatched keys.
 */
export function interpolateText(text: string, record?: StudentRecord | Record<string, any>): { interpolated: string; hasUnmatched: boolean } {
  if (!text) return { interpolated: '', hasUnmatched: false };
  let hasUnmatched = false;

  const interpolated = text.replace(/\{\{\s*([a-zA-Z0-9_\s]+)\s*\}\}/g, (_match, key) => {
    const { found, value } = findRecordValue(record, key);
    if (!found) {
      hasUnmatched = true;
      return `{{${key.trim()}}}`;
    }
    return value;
  });

  return { interpolated, hasUnmatched };
}

// In-memory image cache for fast re-use across batch card rendering
const staticImageCache = new Map<string, HTMLImageElement>();

export function clearStaticImageCache(): void {
  staticImageCache.clear();
}

/**
 * Loads an image from a URL or Data URI into an HTMLImageElement with caching
 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = staticImageCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      staticImageCache.set(src, img);
      resolve(img);
    };
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Calculates smart ID card crop coordinates framing face and shoulders proportionally
 */
export function calculateImageCrop(
  imgWidth: number,
  imgHeight: number,
  targetWidth: number,
  targetHeight: number,
  fit: 'fill' | 'contain' | 'cover' = 'cover',
  adjustments?: { zoom?: number; offsetX?: number; offsetY?: number },
  faceBox?: BoundingBox | null
): CropCoordinates {
  if (fit === 'fill') {
    return {
      sx: 0,
      sy: 0,
      sWidth: imgWidth,
      sHeight: imgHeight,
      dx: 0,
      dy: 0,
      dWidth: targetWidth,
      dHeight: targetHeight,
    };
  }

  if (fit === 'contain') {
    const scale = Math.min(targetWidth / imgWidth, targetHeight / imgHeight);
    const dWidth = imgWidth * scale;
    const dHeight = imgHeight * scale;
    const dx = (targetWidth - dWidth) / 2;
    const dy = (targetHeight - dHeight) / 2;
    return {
      sx: 0,
      sy: 0,
      sWidth: imgWidth,
      sHeight: imgHeight,
      dx,
      dy,
      dWidth,
      dHeight,
    };
  }

  // Cover: smart passport / ID card framing head and shoulders proportionally
  return calculateIdCardCrop(imgWidth, imgHeight, targetWidth, targetHeight, faceBox, adjustments);
}

/**
 * Calculates bounding box of all visible design elements
 */
export function calculateBoundingBox(nodes: DesignNode[]): { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number } {
  if (nodes.length === 0) {
    return { minX: 0, minY: 0, maxX: CR80_WIDTH_MM * CANVAS_PIXELS_PER_MM, maxY: CR80_HEIGHT_MM * CANVAS_PIXELS_PER_MM, width: CR80_WIDTH_MM * CANVAS_PIXELS_PER_MM, height: CR80_HEIGHT_MM * CANVAS_PIXELS_PER_MM };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    const x = node.x;
    const y = node.y;
    const w = node.width || 0;
    const h = node.height || 0;

    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

/**
 * Renders an ID card to an HTMLCanvasElement at high resolution (CR80 standard 86x54mm at 300 DPI = 1016x638px)
 * Applies:
 * - Data binding replacement
 * - Missing placeholder highlight in red
 * - Photo placement with smart crop & manual zoom/offset
 * - Guide elements hiding ("PHOTO" guide text)
 * - Stretch-to-fit scaling
 */
export async function renderCardToCanvas(
  nodes: DesignNode[],
  record?: StudentRecord | Record<string, any>,
  options: RenderCardOptions = {}
): Promise<HTMLCanvasElement> {
  const targetWidth = options.widthPx ?? CR80_WIDTH_600DPI;
  const targetHeight = options.heightPx ?? CR80_HEIGHT_600DPI;
  const hideGuides = options.hideGuides ?? true;
  const highlightUnmatched = options.highlightUnmatched ?? true;

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D canvas context');

  // Ultra-high quality bicubic filtering for crisp downsampling of high-res photos
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if ('textRendering' in ctx) {
    (ctx as any).textRendering = 'optimizeLegibility';
  }

  // Ensure all custom fonts are completely ready before drawing text glyphs
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Non-blocking fallback
    }
  }

  // Background base
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);

  // Design Canvas base coordinate system: CR80 is 86mm x 54mm * 4 px/mm = 344 x 216 px
  const baseCardWidthPx = CR80_WIDTH_MM * CANVAS_PIXELS_PER_MM; // 344
  const baseCardHeightPx = CR80_HEIGHT_MM * CANVAS_PIXELS_PER_MM; // 216

  // Exact 1:1 scale mapping from card canvas to output target resolution (never squish or compress)
  const scaleX = targetWidth / baseCardWidthPx;
  const scaleY = targetHeight / baseCardHeightPx;
  const originX = 0;
  const originY = 0;

  // Preload any required images & detect faces for smart cropping
  const loadedImages: Map<string, HTMLImageElement> = new Map();
  const faceBoxes: Map<string, BoundingBox | null> = new Map();
  for (const node of nodes) {
    if (node.type === 'image') {
      const imgNode = node as ImageNode;
      const isPhotoPlaceholder = imgNode.isPhotoPlaceholder || imgNode.isDynamic;
      const photoSrc = isPhotoPlaceholder ? (record?.photoSrc || imgNode.src) : imgNode.src;
      if (photoSrc && !loadedImages.has(photoSrc)) {
        try {
          const img = await loadImage(photoSrc);
          loadedImages.set(photoSrc, img);
          if (isPhotoPlaceholder) {
            const face = await detectFaceRegion(img, photoSrc);
            faceBoxes.set(photoSrc, face);
          }
        } catch (e) {
          console.warn(`Failed to preload image: ${photoSrc}`, e);
        }
      }
    }
  }

  ctx.save();
  // Clip strictly to the exact CR80 card borders, trimming any overflow elements
  ctx.beginPath();
  const cornerRadius = 10 * Math.min(scaleX, scaleY);
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(0, 0, targetWidth, targetHeight, cornerRadius);
  } else {
    ctx.rect(0, 0, targetWidth, targetHeight);
  }
  ctx.clip();

  ctx.translate(originX, originY);

  // Render each node in layer order
  for (const node of nodes) {
    const x = node.x * scaleX;
    const y = node.y * scaleY;
    const w = node.width * scaleX;
    const h = node.height * scaleY;
    const rotation = (node.rotation || 0) * (Math.PI / 180);

    ctx.save();
    ctx.translate(x, y);
    if (rotation !== 0) {
      ctx.rotate(rotation);
    }
    if (node.opacity != null && node.opacity < 1) {
      ctx.globalAlpha = node.opacity;
    }

    if (node.type === 'shape') {
      const shape = node as ShapeNode;
      ctx.fillStyle = shape.fill || '#3b82f6';
      ctx.strokeStyle = shape.stroke || '#1e293b';
      ctx.lineWidth = (shape.strokeWidth || 1) * Math.min(scaleX, scaleY);

      ctx.beginPath();
      if (shape.shapeType === 'circle' || shape.shapeType === 'ellipse') {
        const radiusX = w / 2;
        const radiusY = h / 2;
        if (typeof ctx.ellipse === 'function') {
          ctx.ellipse(w / 2, h / 2, radiusX, radiusY, 0, 0, Math.PI * 2);
        } else {
          ctx.arc(w / 2, h / 2, Math.min(radiusX, radiusY), 0, Math.PI * 2);
        }
      } else {
        const r = (shape.cornerRadius || 0) * Math.min(scaleX, scaleY);
        if (r > 0 && typeof ctx.roundRect === 'function') {
          ctx.roundRect(0, 0, w, h, r);
        } else {
          ctx.rect(0, 0, w, h);
        }
      }
      ctx.fill();
      if (shape.strokeWidth && shape.strokeWidth > 0 && shape.stroke !== 'transparent') {
        ctx.stroke();
      }
    } else if (node.type === 'line') {
      const line = node as LineNode;
      const points = line.points || [0, 0, line.width, 0];
      ctx.strokeStyle = line.stroke || '#0f172a';
      ctx.lineWidth = (line.strokeWidth || 2) * Math.min(scaleX, scaleY);
      ctx.lineCap = line.lineCap || 'butt';
      ctx.lineJoin = line.lineJoin || 'miter';

      if (line.dash && line.dash.length > 0) {
        ctx.setLineDash(line.dash.map((d) => d * Math.min(scaleX, scaleY)));
      }

      ctx.beginPath();
      if (points.length >= 2) {
        ctx.moveTo(points[0] * scaleX, points[1] * scaleY);
        for (let i = 2; i < points.length; i += 2) {
          ctx.lineTo(points[i] * scaleX, points[i + 1] * scaleY);
        }
      }
      ctx.stroke();
    } else if (node.type === 'image') {
      const imgNode = node as ImageNode;
      const isPhotoPlaceholder = imgNode.isPhotoPlaceholder || imgNode.isDynamic;
      const photoSrc = isPhotoPlaceholder ? (record?.photoSrc || imgNode.src) : imgNode.src;
      const loadedImg = photoSrc ? loadedImages.get(photoSrc) : null;
      const imgRadius = (imgNode.cornerRadius || 0) * Math.min(scaleX, scaleY);

      ctx.save();
      if (imgRadius > 0) {
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(0, 0, w, h, imgRadius);
        } else {
          ctx.rect(0, 0, w, h);
        }
        ctx.clip();
      }

      // 1. Fill placeholder background first (crucial for transparent PNGs)
      const placeholderBg = imgNode.placeholderBg || (isPhotoPlaceholder ? '#f8fafc' : undefined);
      if (placeholderBg && placeholderBg !== 'transparent') {
        ctx.fillStyle = placeholderBg;
        ctx.fillRect(0, 0, w, h);
      }

      if (loadedImg) {
        // Render photo with smart head & shoulder crop + manual adjustments
        const adjustments = isPhotoPlaceholder ? record?.photoAdjustments : undefined;
        const faceBox = photoSrc ? faceBoxes.get(photoSrc) : null;
        const crop = calculateImageCrop(
          loadedImg.width,
          loadedImg.height,
          w,
          h,
          isPhotoPlaceholder ? 'cover' : (imgNode.fit || 'cover'),
          adjustments,
          faceBox
        );

        ctx.drawImage(
          loadedImg,
          crop.sx,
          crop.sy,
          crop.sWidth,
          crop.sHeight,
          crop.dx,
          crop.dy,
          crop.dWidth,
          crop.dHeight
        );
      } else {
        // Fallback placeholder rendering
        if (!placeholderBg || placeholderBg === 'transparent') {
          ctx.fillStyle = hideGuides ? '#F1F5F9' : '#E2E8F0';
          ctx.fillRect(0, 0, w, h);
        }

        if (!hideGuides) {
          ctx.fillStyle = imgNode.placeholderTextColor || '#94A3B8';
          ctx.font = `bold ${Math.round(14 * Math.min(scaleX, scaleY))}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(imgNode.placeholderText || 'PHOTO', w / 2, h / 2);
        }
      }
      ctx.restore();

      // Border stroke on photo or placeholder
      if (imgNode.borderWidth && imgNode.borderWidth > 0 && imgNode.borderColor && imgNode.borderColor !== 'transparent') {
        ctx.save();
        ctx.strokeStyle = imgNode.borderColor;
        ctx.lineWidth = imgNode.borderWidth * Math.min(scaleX, scaleY);
        ctx.beginPath();
        if (imgRadius > 0 && typeof ctx.roundRect === 'function') {
          ctx.roundRect(0, 0, w, h, imgRadius);
        } else {
          ctx.rect(0, 0, w, h);
        }
        ctx.stroke();
        ctx.restore();
      }
    } else if (node.type === 'text') {
      const textNode = node as TextNode;
      const rawText = textNode.text || '';
      const { interpolated, hasUnmatched } = interpolateText(rawText, record);

      // Render text box background and border if configured
      const hasBg = Boolean(textNode.backgroundColor && textNode.backgroundColor !== 'transparent');
      const hasBorder = Boolean(textNode.borderWidth && textNode.borderWidth > 0 && textNode.borderColor && textNode.borderColor !== 'transparent');
      const textRadius = (textNode.cornerRadius || 0) * Math.min(scaleX, scaleY);

      if (hasBg || hasBorder) {
        ctx.save();
        ctx.beginPath();
        if (textRadius > 0 && typeof ctx.roundRect === 'function') {
          ctx.roundRect(0, 0, w, h, textRadius);
        } else {
          ctx.rect(0, 0, w, h);
        }
        if (hasBg) {
          ctx.fillStyle = textNode.backgroundColor!;
          ctx.fill();
        }
        if (hasBorder) {
          ctx.strokeStyle = textNode.borderColor!;
          ctx.lineWidth = textNode.borderWidth! * Math.min(scaleX, scaleY);
          ctx.stroke();
        }
        ctx.restore();
      }

      const fontSize = Math.max(8, (textNode.fontSize || 16) * Math.min(scaleX, scaleY));
      const rawFontFamily = textNode.fontFamily || 'Inter, sans-serif';
      const fontFamily = rawFontFamily.includes(',')
        ? rawFontFamily
        : `"${rawFontFamily}", Inter, sans-serif`;
      const fontStyle = (textNode.bold && textNode.italic ? 'bold italic' : textNode.bold ? 'bold' : textNode.italic ? 'italic' : '').trim();
      ctx.font = `${fontStyle ? fontStyle + ' ' : ''}${fontSize}px ${fontFamily}`;

      // FSD §3.1: If placeholder match is not found, placeholder remains visible,
      // but its text color is changed to red to indicate an error.
      if (hasUnmatched && highlightUnmatched) {
        ctx.fillStyle = '#EF4444'; // Red error indicator
      } else {
        ctx.fillStyle = textNode.fill || '#0F172A';
      }

      ctx.textBaseline = 'middle';
      const align = textNode.align || 'left';
      const pad = (textNode.padding ?? 4) * Math.min(scaleX, scaleY);
      let drawX = pad;
      if (align === 'center') {
        ctx.textAlign = 'center';
        drawX = w / 2;
      } else if (align === 'right') {
        ctx.textAlign = 'right';
        drawX = w - pad;
      } else {
        ctx.textAlign = 'left';
        drawX = pad;
      }

      const drawY = h / 2;

      if (textNode.stroke && textNode.strokeWidth && textNode.stroke !== 'transparent') {
        ctx.strokeStyle = textNode.stroke;
        ctx.lineWidth = textNode.strokeWidth * Math.min(scaleX, scaleY);
        ctx.strokeText(interpolated, drawX, drawY);
      }

      ctx.fillText(interpolated, drawX, drawY);

      if (textNode.underline) {
        const textMetrics = ctx.measureText(interpolated);
        const textWidth = textMetrics.width;
        let lineX = drawX;
        if (align === 'center') lineX = drawX - textWidth / 2;
        else if (align === 'right') lineX = drawX - textWidth;
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = Math.max(1, fontSize / 12);
        ctx.beginPath();
        ctx.moveTo(lineX, drawY + fontSize * 0.55);
        ctx.lineTo(lineX + textWidth, drawY + fontSize * 0.55);
        ctx.stroke();
      }
    } else if (node.type === 'icon') {
      const iconNode = node as IconNode;
      if (iconNode.svgPath) {
        try {
          const path2d = new Path2D(iconNode.svgPath);
          ctx.save();
          const vbW = iconNode.viewBoxWidth || 24;
          const vbH = iconNode.viewBoxHeight || 24;
          const iconScaleX = w / vbW;
          const iconScaleY = h / vbH;
          ctx.scale(iconScaleX, iconScaleY);

          ctx.fillStyle = iconNode.fill || '#000000';
          ctx.fill(path2d);

          if (iconNode.stroke && iconNode.strokeWidth && iconNode.stroke !== 'transparent' && iconNode.strokeWidth > 0) {
            ctx.strokeStyle = iconNode.stroke;
            ctx.lineWidth = (iconNode.strokeWidth * Math.min(scaleX, scaleY)) / Math.min(iconScaleX, iconScaleY);
            ctx.stroke(path2d);
          }
          ctx.restore();
        } catch (err) {
          console.warn('Failed to render icon Path2D in cardRenderer:', err);
        }
      }
    }

    ctx.restore();
  }

  ctx.restore();
  return canvas;
}

/**
 * Helper to download an HTMLCanvasElement as a PNG image file
 */
export function downloadCanvasAsPng(canvas: HTMLCanvasElement, filename: string): void {
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
